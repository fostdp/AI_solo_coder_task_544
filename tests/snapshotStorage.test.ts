import { DuneSimulator } from '../src/utils/duneSimulator';
import { EnvironmentParams, TerrainSnapshot } from '../src/types';
import * as zlib from 'zlib';
import { promisify } from 'util';

const gzip = promisify(zlib.gzip);
const deflate = promisify(zlib.deflate);

describe('Snapshot Storage - 地形快照存储测试', () => {
  const defaultParams: EnvironmentParams = {
    windDirection: 0,
    windSpeed: 5,
    sandAmount: 50,
    erosionRate: 0.5,
    depositionRate: 0.5,
  };

  describe('4. 地形快照存储格式压缩效率测试', () => {
    let simulator: DuneSimulator;
    const testGridSizes = [
      { width: 50, height: 40, name: '小网格' },
      { width: 100, height: 80, name: '标准网格' },
      { width: 200, height: 160, name: '大网格' },
    ];

    beforeEach(() => {
      simulator = new DuneSimulator(100, 80, { ...defaultParams });
    });

    test('JSON格式存储效率测试', async () => {
      console.log('\n=== JSON存储效率测试 ===');
      
      const results: any[] = [];
      
      for (const size of testGridSizes) {
        const sim = new DuneSimulator(size.width, size.height, { ...defaultParams });
        
        for (let i = 0; i < 100; i++) {
          sim.step();
        }
        
        const terrain = sim.getTerrain();
        const snapshot: TerrainSnapshot = {
          name: `测试快照_${size.name}`,
          params: defaultParams,
          terrainData: terrain,
          simulationTime: 100,
        };
        
        const jsonStart = Date.now();
        const jsonStr = JSON.stringify(snapshot);
        const jsonTime = Date.now() - jsonStart;
        
        const parseStart = Date.now();
        const parsed = JSON.parse(jsonStr);
        const parseTime = Date.now() - parseStart;
        
        const rawSize = size.width * size.height * 8;
        const jsonSize = Buffer.byteLength(jsonStr);
        const paramsSize = Buffer.byteLength(JSON.stringify(defaultParams));
        
        const terrainOnlySize = Buffer.byteLength(JSON.stringify(terrain));
        
        results.push({
          size: size.name,
          dimensions: `${size.width}x${size.height}`,
          jsonSize,
          terrainOnlySize,
          paramsSize,
          jsonTime,
          parseTime,
          rawSize,
          compressionRatio: (1 - jsonSize / rawSize) * 100,
        });
        
        console.log(`\n${size.name} (${size.width}x${size.height}):`);
        console.log(`  JSON总大小: ${(jsonSize / 1024).toFixed(2)} KB`);
        console.log(`  地形数据大小: ${(terrainOnlySize / 1024).toFixed(2)} KB`);
        console.log(`  参数配置大小: ${paramsSize} bytes`);
        console.log(`  原始浮点数组大小: ${(rawSize / 1024).toFixed(2)} KB`);
        console.log(`  压缩率: ${((1 - jsonSize / rawSize) * 100).toFixed(1)}%`);
        console.log(`  序列化耗时: ${jsonTime} ms`);
        console.log(`  反序列化耗时: ${parseTime} ms`);
        
        expect(parsed.terrainData.length).toBe(size.height);
        expect(parsed.terrainData[0].length).toBe(size.width);
      }
      
      expect(results.length).toBe(testGridSizes.length);
    });

    test('不同压缩算法效率对比测试', async () => {
      console.log('\n=== 压缩算法效率对比 ===');
      
      const sim = new DuneSimulator(100, 80, { ...defaultParams });
      for (let i = 0; i < 200; i++) {
        sim.step();
      }
      
      const terrain = sim.getTerrain();
      const snapshot: TerrainSnapshot = {
        name: '压缩测试快照',
        params: defaultParams,
        terrainData: terrain,
        simulationTime: 200,
      };
      
      const jsonStr = JSON.stringify(snapshot);
      const jsonBuffer = Buffer.from(jsonStr);
      
      const jsonSize = jsonBuffer.length;
      console.log(`原始JSON大小: ${(jsonSize / 1024).toFixed(2)} KB`);
      
      const gzipStart = Date.now();
      const gzipped = await gzip(jsonBuffer);
      const gzipTime = Date.now() - gzipStart;
      console.log(`Gzip压缩: ${(gzipped.length / 1024).toFixed(2)} KB (${((1 - gzipped.length / jsonSize) * 100).toFixed(1)}%), 耗时: ${gzipTime} ms`);
      
      const deflateStart = Date.now();
      const deflated = await deflate(jsonBuffer);
      const deflateTime = Date.now() - deflateStart;
      console.log(`Deflate压缩: ${(deflated.length / 1024).toFixed(2)} KB (${((1 - deflated.length / jsonSize) * 100).toFixed(1)}%), 耗时: ${deflateTime} ms`);
      
      const float32Start = Date.now();
      const float32Array = new Float32Array(terrain.length * terrain[0].length);
      for (let y = 0; y < terrain.length; y++) {
        for (let x = 0; x < terrain[0].length; x++) {
          float32Array[y * terrain[0].length + x] = terrain[y][x];
        }
      }
      const float32Size = float32Array.byteLength;
      const float32Time = Date.now() - float32Start;
      console.log(`Float32二进制: ${(float32Size / 1024).toFixed(2)} KB, 转换耗时: ${float32Time} ms`);
      
      const compressedFloat32 = await gzip(Buffer.from(float32Array.buffer));
      console.log(`Float32+Gzip: ${(compressedFloat32.length / 1024).toFixed(2)} KB (${((1 - compressedFloat32.length / jsonSize) * 100).toFixed(1)}%)`);
      
      expect(gzipped.length).toBeLessThan(jsonSize);
      expect(deflated.length).toBeLessThan(jsonSize);
    });

    test('批量快照存储开销分析', async () => {
      console.log('\n=== 批量快照存储开销分析 ===');
      
      const GRID_WIDTH = 100;
      const GRID_HEIGHT = 80;
      const sim = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, { ...defaultParams });
      
      const snapshotCount = 50;
      const snapshots: TerrainSnapshot[] = [];
      const sizes: number[] = [];
      
      for (let i = 0; i < snapshotCount; i++) {
        for (let j = 0; j < 10; j++) {
          sim.step();
        }
        
        const snapshot: TerrainSnapshot = {
          name: `快照_${i}`,
          params: { ...defaultParams, windDirection: (i * 7.2) % 360 },
          terrainData: sim.getTerrain().map(row => [...row]),
          simulationTime: i * 10,
        };
        
        snapshots.push(snapshot);
        sizes.push(Buffer.byteLength(JSON.stringify(snapshot)));
      }
      
      const totalSize = sizes.reduce((a, b) => a + b, 0);
      const avgSize = totalSize / sizes.length;
      const minSize = Math.min(...sizes);
      const maxSize = Math.max(...sizes);
      const sizeVariance = sizes.reduce((sum, s) => sum + Math.pow(s - avgSize, 2), 0) / sizes.length;
      
      console.log(`快照数量: ${snapshotCount}`);
      console.log(`总存储大小: ${(totalSize / 1024 / 1024).toFixed(3)} MB`);
      console.log(`平均快照大小: ${(avgSize / 1024).toFixed(2)} KB`);
      console.log(`最小快照大小: ${(minSize / 1024).toFixed(2)} KB`);
      console.log(`最大快照大小: ${(maxSize / 1024).toFixed(2)} KB`);
      console.log(`大小标准差: ${(Math.sqrt(sizeVariance) / 1024).toFixed(2)} KB`);
      
      const terrainOnlySizes = snapshots.map(s => Buffer.byteLength(JSON.stringify(s.terrainData)));
      const paramsSizes = snapshots.map(s => Buffer.byteLength(JSON.stringify(s.params)));
      const avgTerrainSize = terrainOnlySizes.reduce((a, b) => a + b, 0) / terrainOnlySizes.length;
      const avgParamsSize = paramsSizes.reduce((a, b) => a + b, 0) / paramsSizes.length;
      
      console.log(`\n存储结构分析:`);
      console.log(`  地形数据平均大小: ${(avgTerrainSize / 1024).toFixed(2)} KB (${((avgTerrainSize / avgSize) * 100).toFixed(1)}%)`);
      console.log(`  参数配置平均大小: ${avgParamsSize.toFixed(1)} bytes (${((avgParamsSize / avgSize) * 100).toFixed(1)}%)`);
      console.log(`  其他元数据: ${((avgSize - avgTerrainSize - avgParamsSize) / 1024).toFixed(2)} KB`);
      
      const allSnapshotsJson = JSON.stringify(snapshots);
      const allSnapshotsSize = Buffer.byteLength(allSnapshotsJson);
      const combinedGzipped = await gzip(Buffer.from(allSnapshotsJson));
      
      console.log(`\n批量存储优化:`);
      console.log(`  单独存储总和: ${(totalSize / 1024 / 1024).toFixed(3)} MB`);
      console.log(`  批量JSON存储: ${(allSnapshotsSize / 1024 / 1024).toFixed(3)} MB`);
      console.log(`  批量Gzip存储: ${(combinedGzipped.length / 1024 / 1024).toFixed(3)} MB`);
      console.log(`  批量压缩率: ${((1 - combinedGzipped.length / allSnapshotsSize) * 100).toFixed(1)}%`);
      
      expect(snapshots.length).toBe(snapshotCount);
      expect(avgTerrainSize).toBeGreaterThan(avgParamsSize * 10);
    });

    test('精度损失测试 - 不同数值精度存储对比', async () => {
      console.log('\n=== 数值精度存储对比测试 ===');
      
      const sim = new DuneSimulator(100, 80, { ...defaultParams });
      for (let i = 0; i < 500; i++) {
        sim.step();
      }
      
      const terrain = sim.getTerrain();
      
      const fullPrecision = JSON.stringify(terrain);
      const fullSize = Buffer.byteLength(fullPrecision);
      const fullParsed = JSON.parse(fullPrecision);
      
      const roundedTerrain = terrain.map(row => row.map(h => Math.round(h * 1000) / 1000));
      const roundedJson = JSON.stringify(roundedTerrain);
      const roundedSize = Buffer.byteLength(roundedJson);
      
      const mediumTerrain = terrain.map(row => row.map(h => Math.round(h * 100) / 100));
      const mediumJson = JSON.stringify(mediumTerrain);
      const mediumSize = Buffer.byteLength(mediumJson);
      
      const lowTerrain = terrain.map(row => row.map(h => Math.round(h * 10) / 10));
      const lowJson = JSON.stringify(lowTerrain);
      const lowSize = Buffer.byteLength(lowJson);
      
      let fullVsRoundedError = 0;
      let fullVsMediumError = 0;
      let fullVsLowError = 0;
      let maxRoundedError = 0;
      let maxMediumError = 0;
      let maxLowError = 0;
      
      for (let y = 0; y < terrain.length; y++) {
        for (let x = 0; x < terrain[0].length; x++) {
          const original = terrain[y][x];
          const rounded = roundedTerrain[y][x];
          const medium = mediumTerrain[y][x];
          const low = lowTerrain[y][x];
          
          fullVsRoundedError += Math.abs(original - rounded);
          fullVsMediumError += Math.abs(original - medium);
          fullVsLowError += Math.abs(original - low);
          
          maxRoundedError = Math.max(maxRoundedError, Math.abs(original - rounded));
          maxMediumError = Math.max(maxMediumError, Math.abs(original - medium));
          maxLowError = Math.max(maxLowError, Math.abs(original - low));
        }
      }
      
      const totalPoints = terrain.length * terrain[0].length;
      const avgRoundedError = fullVsRoundedError / totalPoints;
      const avgMediumError = fullVsMediumError / totalPoints;
      const avgLowError = fullVsLowError / totalPoints;
      
      console.log(`完整精度 (全浮点):`);
      console.log(`  大小: ${(fullSize / 1024).toFixed(2)} KB`);
      console.log(`\n3位小数精度:`);
      console.log(`  大小: ${(roundedSize / 1024).toFixed(2)} KB (节省 ${((1 - roundedSize / fullSize) * 100).toFixed(1)}%)`);
      console.log(`  平均误差: ${avgRoundedError.toFixed(6)}, 最大误差: ${maxRoundedError.toFixed(6)}`);
      console.log(`\n2位小数精度:`);
      console.log(`  大小: ${(mediumSize / 1024).toFixed(2)} KB (节省 ${((1 - mediumSize / fullSize) * 100).toFixed(1)}%)`);
      console.log(`  平均误差: ${avgMediumError.toFixed(6)}, 最大误差: ${maxMediumError.toFixed(6)}`);
      console.log(`\n1位小数精度:`);
      console.log(`  大小: ${(lowSize / 1024).toFixed(2)} KB (节省 ${((1 - lowSize / fullSize) * 100).toFixed(1)}%)`);
      console.log(`  平均误差: ${avgLowError.toFixed(6)}, 最大误差: ${maxLowError.toFixed(6)}`);
      
      expect(maxRoundedError).toBeLessThan(0.001);
      expect(maxMediumError).toBeLessThan(0.01);
      expect(maxLowError).toBeLessThan(0.1);
      expect(roundedSize).toBeLessThan(fullSize);
    });
  });

  describe('数据库存储性能测试', () => {
    test('快照数据写入/读取性能估算', async () => {
      console.log('\n=== 数据库存储性能估算 ===');
      
      const sim = new DuneSimulator(100, 80, { ...defaultParams });
      for (let i = 0; i < 100; i++) {
        sim.step();
      }
      
      const terrain = sim.getTerrain();
      const snapshot: TerrainSnapshot = {
        name: '性能测试快照',
        params: defaultParams,
        terrainData: terrain,
        simulationTime: 100,
      };
      
      const snapshotData = JSON.stringify(snapshot);
      const dataSize = Buffer.byteLength(snapshotData);
      
      const insertTimes: number[] = [];
      const queryTimes: number[] = [];
      
      for (let i = 0; i < 10; i++) {
        const insertStart = Date.now();
        const stored = snapshotData;
        const insertTime = Date.now() - insertStart;
        insertTimes.push(insertTime);
        
        const queryStart = Date.now();
        const retrieved = stored;
        const parsed = JSON.parse(retrieved);
        const queryTime = Date.now() - queryStart;
        queryTimes.push(queryTime);
      }
      
      const avgInsertTime = insertTimes.reduce((a, b) => a + b, 0) / insertTimes.length;
      const avgQueryTime = queryTimes.reduce((a, b) => a + b, 0) / queryTimes.length;
      
      console.log(`单快照数据大小: ${(dataSize / 1024).toFixed(2)} KB`);
      console.log(`平均序列化+写入时间: ${avgInsertTime.toFixed(2)} ms`);
      console.log(`平均读取+反序列化时间: ${avgQueryTime.toFixed(2)} ms`);
      console.log(`预估1000快照总存储: ${((dataSize * 1000) / 1024 / 1024).toFixed(2)} MB`);
      console.log(`预估1000快照总写入时间: ${((avgInsertTime * 1000) / 1000).toFixed(2)} 秒`);
      
      const insertsPerSecond = 1000 / avgInsertTime;
      console.log(`写入吞吐量: ${insertsPerSecond.toFixed(1)} 快照/秒`);
      console.log(`数据吞吐量: ${((insertsPerSecond * dataSize) / 1024 / 1024).toFixed(2)} MB/秒`);
      
      expect(avgInsertTime).toBeLessThan(100);
      expect(avgQueryTime).toBeLessThan(100);
    });
  });
});

export {};
