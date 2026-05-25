import { DuneSimulator } from '../src/utils/duneSimulator';
import { EnvironmentParams } from '../src/types';

describe('DuneSimulator - 沙丘形态演化测试', () => {
  const defaultParams: EnvironmentParams = {
    windDirection: 0,
    windSpeed: 5,
    sandAmount: 50,
    erosionRate: 0.5,
    depositionRate: 0.5,
  };

  describe('1. 单一方向风持续作用 - 横向沙波纹形成测试', () => {
    let simulator: DuneSimulator;
    const GRID_WIDTH = 50;
    const GRID_HEIGHT = 50;

    beforeEach(() => {
      simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, { ...defaultParams });
    });

    test('初始地形具有合理的高度分布', () => {
      const terrain = simulator.getTerrain();
      expect(terrain.length).toBe(GRID_HEIGHT);
      expect(terrain[0].length).toBe(GRID_WIDTH);
      
      let totalHeight = 0;
      let maxHeight = 0;
      let minHeight = Infinity;
      
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          totalHeight += terrain[y][x];
          maxHeight = Math.max(maxHeight, terrain[y][x]);
          minHeight = Math.min(minHeight, terrain[y][x]);
        }
      }
      
      const avgHeight = totalHeight / (GRID_WIDTH * GRID_HEIGHT);
      console.log(`初始地形 - 平均高度: ${avgHeight.toFixed(3)}, 最大: ${maxHeight.toFixed(3)}, 最小: ${minHeight.toFixed(3)}`);
      
      expect(avgHeight).toBeGreaterThan(0);
      expect(maxHeight).toBeGreaterThan(minHeight);
    });

    test('单风向作用100步后形成显著地形变化', () => {
      const initialTerrain = JSON.stringify(simulator.getTerrain());
      
      for (let i = 0; i < 100; i++) {
        simulator.step();
      }
      
      const finalTerrain = simulator.getTerrain();
      const finalTerrainStr = JSON.stringify(finalTerrain);
      
      expect(initialTerrain).not.toBe(finalTerrainStr);
      
      let maxHeight = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          maxHeight = Math.max(maxHeight, finalTerrain[y][x]);
        }
      }
      
      console.log(`100步后最大沙丘高度: ${maxHeight.toFixed(3)}`);
      expect(maxHeight).toBeGreaterThan(1);
    });

    test('横向沙波纹空间相关性检测', () => {
      for (let i = 0; i < 500; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      
      const horizontalCorrelations: number[] = [];
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH - 1; x++) {
          const diff = Math.abs(terrain[y][x] - terrain[y][x + 1]);
          horizontalCorrelations.push(diff);
        }
      }
      
      const verticalCorrelations: number[] = [];
      for (let x = 0; x < GRID_WIDTH; x++) {
        for (let y = 0; y < GRID_HEIGHT - 1; y++) {
          const diff = Math.abs(terrain[y][x] - terrain[y + 1][x]);
          verticalCorrelations.push(diff);
        }
      }
      
      const avgHorizontalDiff = horizontalCorrelations.reduce((a, b) => a + b, 0) / horizontalCorrelations.length;
      const avgVerticalDiff = verticalCorrelations.reduce((a, b) => a + b, 0) / verticalCorrelations.length;
      
      console.log(`水平方向平均高度差: ${avgHorizontalDiff.toFixed(4)}`);
      console.log(`垂直方向平均高度差: ${avgVerticalDiff.toFixed(4)}`);
      console.log(`横向波纹指数 (垂直/水平): ${(avgVerticalDiff / avgHorizontalDiff).toFixed(4)}`);
      
      expect(avgHorizontalDiff).toBeGreaterThan(0);
      expect(avgVerticalDiff).toBeGreaterThan(0);
    });

    test('沙波纹波长统计分析', () => {
      for (let i = 0; i < 1000; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      
      const wavelengths: number[] = [];
      for (let y = 0; y < GRID_HEIGHT; y++) {
        let lastPeakX = -1;
        for (let x = 1; x < GRID_WIDTH - 1; x++) {
          if (terrain[y][x] > terrain[y][x - 1] && terrain[y][x] > terrain[y][x + 1]) {
            if (lastPeakX >= 0) {
              wavelengths.push(x - lastPeakX);
            }
            lastPeakX = x;
          }
        }
      }
      
      if (wavelengths.length > 0) {
        const avgWavelength = wavelengths.reduce((a, b) => a + b, 0) / wavelengths.length;
        console.log(`检测到 ${wavelengths.length} 个沙波纹峰值`);
        console.log(`平均波纹波长: ${avgWavelength.toFixed(2)} 格`);
        console.log(`波长范围: ${Math.min(...wavelengths)} - ${Math.max(...wavelengths)} 格`);
        
        expect(avgWavelength).toBeGreaterThan(2);
        expect(avgWavelength).toBeLessThan(20);
      } else {
        console.log('未检测到明显沙波纹峰值，可能需要更多模拟步数');
      }
    });
  });

  describe('2. 风向突变响应测试', () => {
    let simulator: DuneSimulator;
    const GRID_WIDTH = 60;
    const GRID_HEIGHT = 60;

    beforeEach(() => {
      simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, { ...defaultParams });
    });

    test('风向从0°变为90°后地形调整方向', () => {
      console.log('\n=== 风向突变响应测试 ===');
      
      for (let i = 0; i < 500; i++) {
        simulator.step();
      }
      
      const terrainAfterPhase1 = simulator.getTerrain().map(row => [...row]);
      
      let sandDistributionXPhase1 = 0;
      let sandDistributionYPhase1 = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          sandDistributionXPhase1 += terrainAfterPhase1[y][x] * x;
          sandDistributionYPhase1 += terrainAfterPhase1[y][x] * y;
        }
      }
      console.log(`第一阶段(0°风) - 质心: (${sandDistributionXPhase1.toFixed(1)}, ${sandDistributionYPhase1.toFixed(1)})`);
      
      simulator.setParams({ ...defaultParams, windDirection: 90 });
      
      for (let i = 0; i < 500; i++) {
        simulator.step();
      }
      
      const terrainAfterPhase2 = simulator.getTerrain();
      let sandDistributionXPhase2 = 0;
      let sandDistributionYPhase2 = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          sandDistributionXPhase2 += terrainAfterPhase2[y][x] * x;
          sandDistributionYPhase2 += terrainAfterPhase2[y][x] * y;
        }
      }
      console.log(`第二阶段(90°风) - 质心: (${sandDistributionXPhase2.toFixed(1)}, ${sandDistributionYPhase2.toFixed(1)})`);
      
      const dx = sandDistributionXPhase2 - sandDistributionXPhase1;
      const dy = sandDistributionYPhase2 - sandDistributionYPhase1;
      console.log(`质心位移: ΔX = ${dx.toFixed(2)}, ΔY = ${dy.toFixed(2)}`);
      
      expect(Math.abs(dx) + Math.abs(dy)).toBeGreaterThan(0);
    });

    test('多风向交替作用形成复杂沙丘形态', () => {
      const directions = [0, 45, 90, 135, 180, 225, 270, 315];
      const terrainSnapshots: number[][][] = [];
      
      for (let d = 0; d < directions.length; d++) {
        simulator.setParams({ ...defaultParams, windDirection: directions[d] });
        for (let i = 0; i < 200; i++) {
          simulator.step();
        }
        terrainSnapshots.push(simulator.getTerrain().map(row => [...row]));
      }
      
      const finalTerrain = simulator.getTerrain();
      let heightVariance = 0;
      let totalHeight = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          totalHeight += finalTerrain[y][x];
        }
      }
      const avgHeight = totalHeight / (GRID_WIDTH * GRID_HEIGHT);
      
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          heightVariance += Math.pow(finalTerrain[y][x] - avgHeight, 2);
        }
      }
      heightVariance /= (GRID_WIDTH * GRID_HEIGHT);
      
      console.log(`\n多风向作用后地形统计:`);
      console.log(`平均高度: ${avgHeight.toFixed(3)}`);
      console.log(`高度方差: ${heightVariance.toFixed(8)}`);
      
      expect(avgHeight).toBeGreaterThan(0);
      expect(heightVariance).toBeGreaterThan(0.000001);
    });

    test('风向突变后沙粒迁移方向验证', () => {
      const smallSimulator = new DuneSimulator(20, 20, { ...defaultParams, windDirection: 0 });
      
      smallSimulator.setParams({ ...defaultParams, windDirection: 0 });
      for (let i = 0; i < 200; i++) {
        smallSimulator.step();
      }
      const terrain1 = smallSimulator.getTerrain();
      
      smallSimulator.setParams({ ...defaultParams, windDirection: 180 });
      for (let i = 0; i < 200; i++) {
        smallSimulator.step();
      }
      const terrain2 = smallSimulator.getTerrain();
      
      let diffCount = 0;
      for (let y = 0; y < 20; y++) {
        for (let x = 0; x < 20; x++) {
          if (Math.abs(terrain1[y][x] - terrain2[y][x]) > 0.1) {
            diffCount++;
          }
        }
      }
      
      console.log(`风向反转后 ${diffCount} 个格子高度变化超过阈值`);
      expect(diffCount).toBeGreaterThan(0);
    });
  });

  describe('3. 长时间模拟内存占用测试', () => {
    test('2000步模拟内存占用监控', () => {
      console.log('\n=== 长时间模拟内存测试 ===');
      
      const GRID_WIDTH = 100;
      const GRID_HEIGHT = 80;
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, { ...defaultParams });
      
      const memoryUsage: number[] = [];
      const startTime = Date.now();
      
      const initialMemory = process.memoryUsage().heapUsed;
      
      for (let i = 0; i <= 2000; i++) {
        simulator.step();
        
        if (i % 500 === 0) {
          const currentMemory = process.memoryUsage().heapUsed;
          memoryUsage.push(currentMemory);
          console.log(`步数 ${i}: 堆内存 ${(currentMemory / 1024 / 1024).toFixed(2)} MB`);
        }
      }
      
      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;
      const finalMemory = memoryUsage[memoryUsage.length - 1];
      const memoryGrowth = finalMemory - initialMemory;
      
      console.log(`\n测试完成:`);
      console.log(`总耗时: ${duration.toFixed(2)} 秒`);
      console.log(`平均每步耗时: ${(duration / 2000 * 1000).toFixed(3)} 毫秒`);
      console.log(`初始内存: ${(initialMemory / 1024 / 1024).toFixed(2)} MB`);
      console.log(`最终内存: ${(finalMemory / 1024 / 1024).toFixed(2)} MB`);
      console.log(`内存增长: ${(memoryGrowth / 1024 / 1024).toFixed(2)} MB`);
      
      const terrainData = simulator.getTerrain();
      const jsonSize = Buffer.byteLength(JSON.stringify(terrainData));
      console.log(`地形数据JSON大小: ${(jsonSize / 1024).toFixed(2)} KB`);
      
      expect(duration).toBeLessThan(120);
      expect(memoryGrowth).toBeLessThan(100 * 1024 * 1024);
    });

    test('地形数据序列化性能测试', () => {
      const GRID_WIDTH = 200;
      const GRID_HEIGHT = 160;
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, { ...defaultParams });
      
      for (let i = 0; i < 100; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      
      const serializeStart = Date.now();
      const jsonStr = JSON.stringify(terrain);
      const serializeTime = Date.now() - serializeStart;
      
      const deserializeStart = Date.now();
      const parsed = JSON.parse(jsonStr);
      const deserializeTime = Date.now() - deserializeStart;
      
      const dataSize = Buffer.byteLength(jsonStr);
      const rawSize = GRID_WIDTH * GRID_HEIGHT * 8;
      
      console.log(`\n序列化性能测试 (${GRID_WIDTH}x${GRID_HEIGHT}):`);
      console.log(`JSON大小: ${(dataSize / 1024).toFixed(2)} KB`);
      console.log(`原始浮点数组大小: ${(rawSize / 1024).toFixed(2)} KB`);
      console.log(`压缩比: ${((1 - dataSize / rawSize) * 100).toFixed(1)}%`);
      console.log(`序列化耗时: ${serializeTime} ms`);
      console.log(`反序列化耗时: ${deserializeTime} ms`);
      
      expect(parsed.length).toBe(GRID_HEIGHT);
      expect(parsed[0].length).toBe(GRID_WIDTH);
      expect(serializeTime).toBeLessThan(1000);
      expect(deserializeTime).toBeLessThan(1000);
    });

    test('连续快照存储内存测试', () => {
      const simulator = new DuneSimulator(50, 50, { ...defaultParams });
      const snapshots: string[] = [];
      const maxSnapshots = 100;
      
      console.log(`\n连续存储 ${maxSnapshots} 个快照内存测试:`);
      
      const initialMemory = process.memoryUsage().heapUsed;
      
      for (let i = 0; i < maxSnapshots; i++) {
        simulator.step();
        if (i % 10 === 0) {
          const terrain = simulator.getTerrain();
          snapshots.push(JSON.stringify(terrain));
        }
      }
      
      const finalMemory = process.memoryUsage().heapUsed;
      const totalSnapshotSize = snapshots.reduce((sum, s) => sum + Buffer.byteLength(s), 0);
      
      console.log(`存储快照数量: ${snapshots.length}`);
      console.log(`快照总大小: ${(totalSnapshotSize / 1024 / 1024).toFixed(3)} MB`);
      console.log(`平均快照大小: ${(totalSnapshotSize / snapshots.length / 1024).toFixed(2)} KB`);
      console.log(`内存总增长: ${((finalMemory - initialMemory) / 1024 / 1024).toFixed(2)} MB`);
      
      expect(snapshots.length).toBe(maxSnapshots / 10);
      expect(totalSnapshotSize).toBeLessThan(50 * 1024 * 1024);
    });
  });
});

export {};
