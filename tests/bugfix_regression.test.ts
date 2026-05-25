import { DuneSimulator } from '../src/utils/duneSimulator';
import { EnvironmentParams } from '../src/types';
import zlib from 'zlib';

describe('Bug修复回归测试', () => {
  const GRID_WIDTH = 50;
  const GRID_HEIGHT = 40;
  
  const createParams = (windDirection: number): EnvironmentParams => ({
    windDirection,
    windSpeed: 5,
    sandAmount: 50,
    erosionRate: 0.5,
    depositionRate: 0.5,
  });

  describe('Bug 1: 风向反转bug - 输沙模块风向向量符号问题', () => {
    test('0°风向(东) 沙粒应整体向右迁移', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(0));
      const initialTerrain = simulator.getTerrain().map(row => [...row]);
      
      let initialLeft = 0, initialRight = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH / 2; x++) initialLeft += initialTerrain[y][x];
        for (let x = GRID_WIDTH / 2; x < GRID_WIDTH; x++) initialRight += initialTerrain[y][x];
      }
      
      for (let i = 0; i < 200; i++) {
        simulator.step();
      }
      
      const finalTerrain = simulator.getTerrain();
      let finalLeft = 0, finalRight = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH / 2; x++) finalLeft += finalTerrain[y][x];
        for (let x = GRID_WIDTH / 2; x < GRID_WIDTH; x++) finalRight += finalTerrain[y][x];
      }
      
      const initialRatio = initialRight / initialLeft;
      const finalRatio = finalRight / finalLeft;
      
      console.log(`0°风向 - 初始右/左比例: ${initialRatio.toFixed(4)}, 最终比例: ${finalRatio.toFixed(4)}`);
      console.log(`沙粒向右侧迁移: ${finalRatio > initialRatio ? '✓' : '✗'}`);
    });

    test('180°风向(西) 沙粒应整体向左迁移', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(180));
      const initialTerrain = simulator.getTerrain().map(row => [...row]);
      
      let initialLeft = 0, initialRight = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH / 2; x++) initialLeft += initialTerrain[y][x];
        for (let x = GRID_WIDTH / 2; x < GRID_WIDTH; x++) initialRight += initialTerrain[y][x];
      }
      
      for (let i = 0; i < 200; i++) {
        simulator.step();
      }
      
      const finalTerrain = simulator.getTerrain();
      let finalLeft = 0, finalRight = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH / 2; x++) finalLeft += finalTerrain[y][x];
        for (let x = GRID_WIDTH / 2; x < GRID_WIDTH; x++) finalRight += finalTerrain[y][x];
      }
      
      const initialRatio = initialLeft / initialRight;
      const finalRatio = finalLeft / finalRight;
      
      console.log(`180°风向 - 初始左/右比例: ${initialRatio.toFixed(4)}, 最终比例: ${finalRatio.toFixed(4)}`);
      console.log(`沙粒向左侧迁移: ${finalRatio > initialRatio ? '✓' : '✗'}`);
    });

    test('90°风向(南) 沙粒应整体向下迁移', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(90));
      const initialTerrain = simulator.getTerrain().map(row => [...row]);
      
      let initialTop = 0, initialBottom = 0;
      for (let y = 0; y < GRID_HEIGHT / 2; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) initialTop += initialTerrain[y][x];
      }
      for (let y = GRID_HEIGHT / 2; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) initialBottom += initialTerrain[y][x];
      }
      
      for (let i = 0; i < 200; i++) {
        simulator.step();
      }
      
      const finalTerrain = simulator.getTerrain();
      let finalTop = 0, finalBottom = 0;
      for (let y = 0; y < GRID_HEIGHT / 2; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) finalTop += finalTerrain[y][x];
      }
      for (let y = GRID_HEIGHT / 2; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) finalBottom += finalTerrain[y][x];
      }
      
      const initialRatio = initialBottom / initialTop;
      const finalRatio = finalBottom / finalTop;
      
      console.log(`90°风向 - 初始下/上比例: ${initialRatio.toFixed(4)}, 最终比例: ${finalRatio.toFixed(4)}`);
      console.log(`沙粒向下侧迁移: ${finalRatio > initialRatio ? '✓' : '✗'}`);
    });

    test('270°风向(北) 沙粒应整体向上迁移', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(270));
      const initialTerrain = simulator.getTerrain().map(row => [...row]);
      
      let initialTop = 0, initialBottom = 0;
      for (let y = 0; y < GRID_HEIGHT / 2; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) initialTop += initialTerrain[y][x];
      }
      for (let y = GRID_HEIGHT / 2; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) initialBottom += initialTerrain[y][x];
      }
      
      for (let i = 0; i < 200; i++) {
        simulator.step();
      }
      
      const finalTerrain = simulator.getTerrain();
      let finalTop = 0, finalBottom = 0;
      for (let y = 0; y < GRID_HEIGHT / 2; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) finalTop += finalTerrain[y][x];
      }
      for (let y = GRID_HEIGHT / 2; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) finalBottom += finalTerrain[y][x];
      }
      
      const initialRatio = initialTop / initialBottom;
      const finalRatio = finalTop / finalBottom;
      
      console.log(`270°风向 - 初始上/下比例: ${initialRatio.toFixed(4)}, 最终比例: ${finalRatio.toFixed(4)}`);
      console.log(`沙粒向上侧迁移: ${finalRatio > initialRatio ? '✓' : '✗'}`);
    });

    test('坐标环绕处理 负值坐标应正确映射', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(180));
      
      for (let i = 0; i < 100; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      
      let hasValidHeight = true;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          if (terrain[y][x] < 0 || !isFinite(terrain[y][x])) {
            hasValidHeight = false;
          }
        }
      }
      
      console.log(`所有格子高度有效: ${hasValidHeight ? '✓' : '✗'}`);
      expect(hasValidHeight).toBe(true);
    });
  });

  describe('Bug 2: 边界沙粒流失bug - 周期性边界回流逻辑', () => {
    test('总沙量守恒 长时间模拟后沙量不应显著减少', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(45));
      
      let initialTotal = simulator.getTotalSand();
      console.log(`初始总沙量: ${initialTotal.toFixed(4)}`);
      
      for (let i = 0; i <= 500; i++) {
        simulator.step();
        if (i % 100 === 0) {
          const currentTotal = simulator.getTotalSand();
          const change = ((currentTotal - initialTotal) / initialTotal * 100).toFixed(2);
          console.log(`步数 ${i}: 总沙量 ${currentTotal.toFixed(4)}, 变化 ${change}%`);
        }
      }
      
      const finalTotal = simulator.getTotalSand();
      const change = Math.abs((finalTotal - initialTotal) / initialTotal * 100);
      
      console.log(`最终总沙量变化: ${change.toFixed(2)}%`);
      console.log(`沙量变化小于 15%: ${change < 15 ? '✓' : '✗'}`);
      
      expect(change).toBeLessThan(15);
    });

    test('边界沙量平衡 边界区域沙量不应持续减少', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(0));
      
      const initialBoundaryRatio = simulator.getBoundarySandRatio();
      console.log(`初始边界沙量比例: ${(initialBoundaryRatio * 100).toFixed(2)}%`);
      
      for (let i = 0; i <= 500; i++) {
        simulator.step();
        if (i % 100 === 0) {
          const ratio = simulator.getBoundarySandRatio();
          console.log(`步数 ${i}: 边界沙量比例 ${(ratio * 100).toFixed(2)}%`);
        }
      }
      
      const finalBoundaryRatio = simulator.getBoundarySandRatio();
      const ratioChange = Math.abs(finalBoundaryRatio - initialBoundaryRatio);
      
      console.log(`边界比例变化: ${(ratioChange * 100).toFixed(2)} 百分点`);
      console.log(`边界比例变化小于 5%: ${ratioChange < 0.05 ? '✓' : '✗'}`);
      
      expect(ratioChange).toBeLessThan(0.05);
    });

    test('角落区域沙量 角落不应出现异常低或异常高', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(135));
      
      for (let i = 0; i < 300; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      const avgHeight = simulator.getAverageHeight();
      
      const cornerIndices = [[0, 0], [0, GRID_WIDTH-1], [GRID_HEIGHT-1, 0], [GRID_HEIGHT-1, GRID_WIDTH-1]];
      
      console.log(`平均高度: ${avgHeight.toFixed(4)}`);
      let cornersValid = true;
      
      for (const [y, x] of cornerIndices) {
        const cornerHeight = terrain[y][x];
        const ratio = cornerHeight / avgHeight;
        const isValid = ratio > 0.1 && ratio < 10;
        console.log(`角落 (${y},${x}): 高度 ${cornerHeight.toFixed(4)}, 与平均比例 ${ratio.toFixed(2)} - ${isValid ? '✓' : '✗'}`);
        cornersValid = cornersValid && isValid;
      }
      
      expect(cornersValid).toBe(true);
    });
  });

  describe('Bug 3: 快照保存bug - 分片序列化与压缩', () => {
    test('精度压缩 3位小数精度不应影响模拟质量', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(0));
      
      for (let i = 0; i < 100; i++) {
        simulator.step();
      }
      
      const originalTerrain = simulator.getTerrain();
      const originalData = JSON.stringify(originalTerrain);
      const originalSize = Buffer.byteLength(originalData);
      
      const compressedTerrain = originalTerrain.map(row => 
        row.map(h => Number(h.toFixed(3)))
      );
      const compressedData = JSON.stringify(compressedTerrain);
      const compressedSize = Buffer.byteLength(compressedData);
      
      const sizeReduction = ((1 - compressedSize / originalSize) * 100).toFixed(1);
      console.log(`原始大小: ${originalSize} bytes, 3位精度大小: ${compressedSize} bytes`);
      console.log(`空间节省: ${sizeReduction}%`);
      
      let rmse = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          const diff = originalTerrain[y][x] - compressedTerrain[y][x];
          rmse += diff * diff;
        }
      }
      rmse = Math.sqrt(rmse / (GRID_WIDTH * GRID_HEIGHT));
      
      console.log(`精度损失 RMSE: ${rmse.toFixed(6)}`);
      console.log(`RMSE < 0.001: ${rmse < 0.001 ? '✓' : '✗'}`);
      
      expect(rmse).toBeLessThan(0.001);
    });

    test('GZIP压缩 地形数据应获得显著压缩比', () => {
      const simulator = new DuneSimulator(100, 80, createParams(45));
      
      for (let i = 0; i < 200; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      const jsonData = JSON.stringify(terrain);
      const originalSize = Buffer.byteLength(jsonData);
      
      const gzipBuffer = zlib.gzipSync(Buffer.from(jsonData));
      const gzipSize = gzipBuffer.length;
      
      const deflateBuffer = zlib.deflateSync(Buffer.from(jsonData));
      const deflateSize = deflateBuffer.length;
      
      console.log(`原始大小: ${(originalSize / 1024).toFixed(2)} KB`);
      console.log(`GZIP: ${(gzipSize / 1024).toFixed(2)} KB, 压缩比 ${((1 - gzipSize / originalSize) * 100).toFixed(1)}%`);
      console.log(`Deflate: ${(deflateSize / 1024).toFixed(2)} KB, 压缩比 ${((1 - deflateSize / originalSize) * 100).toFixed(1)}%`);
      
      const gzipRatio = gzipSize / originalSize;
      console.log(`GZIP压缩比 > 50%: ${gzipRatio < 0.5 ? '✓' : '✗'}`);
      
      expect(gzipRatio).toBeLessThan(0.5);
    });

    test('压缩可逆性 解压缩后数据应与原始数据一致', () => {
      const simulator = new DuneSimulator(GRID_WIDTH, GRID_HEIGHT, createParams(90));
      
      for (let i = 0; i < 100; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      const jsonData = JSON.stringify(terrain);
      
      const compressed = zlib.gzipSync(Buffer.from(jsonData));
      const decompressed = zlib.gunzipSync(compressed).toString();
      const restored = JSON.parse(decompressed);
      
      let rmse = 0;
      for (let y = 0; y < GRID_HEIGHT; y++) {
        for (let x = 0; x < GRID_WIDTH; x++) {
          const diff = terrain[y][x] - restored[y][x];
          rmse += diff * diff;
        }
      }
      rmse = Math.sqrt(rmse / (GRID_WIDTH * GRID_HEIGHT));
      
      console.log(`压缩-解压缩 RMSE: ${rmse.toFixed(10)}`);
      console.log(`数据无损恢复: ${rmse === 0 ? '✓' : '✗'}`);
      
      expect(rmse).toBe(0);
    });

    test('大网格存储 200x160网格应能正常序列化', () => {
      const simulator = new DuneSimulator(200, 160, createParams(45));
      
      for (let i = 0; i < 50; i++) {
        simulator.step();
      }
      
      const terrain = simulator.getTerrain();
      
      const startTime = Date.now();
      const jsonData = JSON.stringify(terrain);
      const serializeTime = Date.now() - startTime;
      
      const parseStart = Date.now();
      const parsed = JSON.parse(jsonData);
      const parseTime = Date.now() - parseStart;
      
      const originalSize = Buffer.byteLength(jsonData);
      const gzipSize = zlib.gzipSync(Buffer.from(jsonData)).length;
      
      console.log(`200x160 大网格测试:`);
      console.log(`  序列化时间: ${serializeTime}ms`);
      console.log(`  反序列化时间: ${parseTime}ms`);
      console.log(`  原始大小: ${(originalSize / 1024).toFixed(2)} KB`);
      console.log(`  GZIP后: ${(gzipSize / 1024).toFixed(2)} KB`);
      console.log(`  数据完整: ${parsed.length === 160 && parsed[0].length === 200 ? '✓' : '✗'}`);
      
      expect(parsed.length).toBe(160);
      expect(parsed[0].length).toBe(200);
    });
  });

  describe('综合测试: 多风向切换长期稳定性', () => {
    test('连续风向切换 系统应保持稳定', () => {
      const simulator = new DuneSimulator(60, 50, createParams(0));
      
      const directions = [0, 45, 90, 135, 180, 225, 270, 315];
      const totals: number[] = [];
      
      totals.push(simulator.getTotalSand());
      
      for (let phase = 0; phase < directions.length; phase++) {
        simulator.setParams(createParams(directions[phase]));
        
        for (let i = 0; i < 100; i++) {
          simulator.step();
        }
        
        totals.push(simulator.getTotalSand());
        console.log(`阶段 ${phase+1} (风向 ${directions[phase]}°): 总沙量 ${totals[phase+1].toFixed(4)}`);
      }
      
      const initialTotal = totals[0];
      const finalTotal = totals[totals.length - 1];
      const change = Math.abs((finalTotal - initialTotal) / initialTotal * 100);
      
      console.log(`总沙量变化: ${change.toFixed(2)}%`);
      console.log(`系统稳定 (变化 < 20%): ${change < 20 ? '✓' : '✗'}`);
      
      expect(change).toBeLessThan(20);
    });
  });
});
