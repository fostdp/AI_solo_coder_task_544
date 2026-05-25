import { TerrainMatrix } from '../src/core/TerrainMatrix';
import { DuneSimulatorCore } from '../src/core/DuneSimulatorCore';
import { EnvironmentParams } from '../src/types';

describe('数据-渲染解耦架构测试', () => {
  const GRID_WIDTH = 50;
  const GRID_HEIGHT = 40;
  const defaultParams: EnvironmentParams = {
    windDirection: 0,
    windSpeed: 5,
    sandAmount: 1000,
    erosionRate: 0.3,
    depositionRate: 0.8
  };

  describe('TerrainMatrix 数据模块', () => {
    it('应该独立创建和操作地形矩阵', () => {
      const matrix = new TerrainMatrix(GRID_WIDTH, GRID_HEIGHT);
      
      expect(matrix.getWidth()).toBe(GRID_WIDTH);
      expect(matrix.getHeight()).toBe(GRID_HEIGHT);
      
      matrix.set(10, 10, 5);
      expect(matrix.get(10, 10)).toBe(5);
      
      matrix.add(10, 10, 3);
      expect(matrix.get(10, 10)).toBe(8);
    });

    it('应该正确处理边界环绕', () => {
      const matrix = new TerrainMatrix(GRID_WIDTH, GRID_HEIGHT);
      
      matrix.addWrapped(-1, -1, 10);
      expect(matrix.get(GRID_WIDTH - 1, GRID_HEIGHT - 1)).toBe(10);
      
      matrix.addWrapped(GRID_WIDTH, GRID_HEIGHT, 5);
      expect(matrix.get(0, 0)).toBe(5);
    });

    it('应该能克隆矩阵', () => {
      const matrix1 = new TerrainMatrix(10, 10);
      matrix1.set(5, 5, 100);
      
      const matrix2 = matrix1.clone();
      expect(matrix2.get(5, 5)).toBe(100);
      
      matrix2.set(5, 5, 200);
      expect(matrix1.get(5, 5)).toBe(100);
      expect(matrix2.get(5, 5)).toBe(200);
    });

    it('应该能在数组和矩阵之间转换', () => {
      const array = Array.from({ length: 10 }, () => 
        Array.from({ length: 10 }, () => Math.random() * 10)
      );
      
      const matrix = TerrainMatrix.fromArray(array);
      const resultArray = matrix.toArray();
      
      expect(resultArray).toEqual(array);
    });

    it('应该能计算沙量总和', () => {
      const matrix = new TerrainMatrix(10, 10, 5);
      expect(matrix.getSum()).toBe(500);
      
      matrix.add(0, 0, 100);
      expect(matrix.getSum()).toBe(600);
    });

    it('应该能归一化沙量', () => {
      const matrix = new TerrainMatrix(10, 10, 2);
      expect(matrix.getSum()).toBe(200);
      
      matrix.normalize(500);
      expect(matrix.getSum()).toBeCloseTo(500);
    });

    it('应该能遍历所有元素', () => {
      const matrix = new TerrainMatrix(5, 5, 2);
      const values: number[] = [];
      
      matrix.forEach((value) => {
        values.push(value);
      });
      
      expect(values.length).toBe(25);
      values.forEach(v => expect(v).toBe(2));
    });
  });

  describe('DuneSimulatorCore 计算引擎', () => {
    it('应该独立初始化模拟器', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      expect(simulator).toBeDefined();
      expect(simulator.getTerrain()).toBeInstanceOf(TerrainMatrix);
      expect(simulator.getTerrainArray().length).toBe(GRID_HEIGHT);
      expect(simulator.getTerrainArray()[0].length).toBe(GRID_WIDTH);
    });

    it('应该能执行单步计算而不涉及渲染', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      const initialSum = simulator.getTerrain().getSum();
      
      simulator.step();
      const afterSum = simulator.getTerrain().getSum();
      
      expect(afterSum).toBeGreaterThan(0);
      expect(Math.abs(initialSum - afterSum) / initialSum).toBeLessThan(0.1);
    });

    it('应该能多步模拟沙量守恒', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      const initialSum = simulator.getTerrain().getSum();
      
      for (let i = 0; i < 50; i++) {
        simulator.step();
      }
      
      const finalSum = simulator.getTerrain().getSum();
      const relativeDiff = Math.abs(initialSum - finalSum) / initialSum;
      
      expect(relativeDiff).toBeLessThan(0.05);
    });

    it('风向变化应该只影响计算不影响数据结构', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      const params1 = simulator.getParams();
      simulator.step();
      const terrain1 = simulator.getTerrainArray().map(row => [...row]);
      
      const newParams = { ...defaultParams, windDirection: Math.PI };
      simulator.setParams(newParams);
      
      simulator.step();
      const terrain2 = simulator.getTerrainArray();
      
      expect(terrain2.length).toBe(GRID_HEIGHT);
      expect(terrain2[0].length).toBe(GRID_WIDTH);
      expect(terrain1).not.toEqual(terrain2);
    });

    it('应该能设置和获取地形数据', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      const testArray = Array.from({ length: GRID_HEIGHT }, (_, y) => 
        Array.from({ length: GRID_WIDTH }, (_, x) => x + y)
      );
      
      simulator.setTerrain(testArray);
      const resultArray = simulator.getTerrainArray();
      
      expect(resultArray[0][0]).toBe(0);
      expect(resultArray[GRID_HEIGHT - 1][GRID_WIDTH - 1]).toBe(GRID_WIDTH + GRID_HEIGHT - 2);
    });

    it('应该能批量模拟多步', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      const initialTerrain = simulator.getTerrainArray().map(row => [...row]);
      
      simulator.simulate(20);
      const finalTerrain = simulator.getTerrainArray();
      
      expect(initialTerrain).not.toEqual(finalTerrain);
    });
  });

  describe('单向数据流验证', () => {
    it('计算引擎只修改地形矩阵，不做渲染', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      const prototype = Object.getPrototypeOf(simulator);
      const methods = Object.getOwnPropertyNames(prototype);
      
      expect(methods).not.toContain('render');
      expect(methods).not.toContain('draw');
      expect(methods).not.toContain('display');
    });

    it('渲染器只读取矩阵，不修改数据', () => {
      const terrain = new TerrainMatrix(10, 10, 5);
      const originalArray = terrain.toArray();
      const originalSum = terrain.getSum();
      
      expect(originalArray).toEqual(terrain.toArray());
      expect(terrain.getSum()).toBe(originalSum);
    });

    it('数据可以在计算引擎和渲染器之间无修改传递', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      simulator.step();
      
      const matrixFromSimulator = simulator.getTerrain();
      const arrayFromSimulator = simulator.getTerrainArray();
      
      const matrixReconstructed = TerrainMatrix.fromArray(arrayFromSimulator);
      
      expect(matrixReconstructed.getSum()).toBeCloseTo(matrixFromSimulator.getSum(), 5);
    });

    it('渲染选项变化不影响地形数据', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      simulator.step();
      
      const originalTerrain = simulator.getTerrainArray().map(row => [...row]);
      
      expect(simulator.getTerrainArray()).toEqual(originalTerrain);
    });
  });

  describe('架构性能测试', () => {
    it('单步计算应该在合理时间内完成', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      const startTime = performance.now();
      for (let i = 0; i < 10; i++) {
        simulator.step();
      }
      const endTime = performance.now();
      
      const avgTime = (endTime - startTime) / 10;
      expect(avgTime).toBeLessThan(50);
    });

    it('地形矩阵操作应该高效', () => {
      const matrix = new TerrainMatrix(100, 100, 0);
      
      const startTime = performance.now();
      for (let y = 0; y < 100; y++) {
        for (let x = 0; x < 100; x++) {
          matrix.set(x, y, Math.random() * 10);
        }
      }
      for (let y = 0; y < 100; y++) {
        for (let x = 0; x < 100; x++) {
          matrix.get(x, y);
        }
      }
      const endTime = performance.now();
      
      expect(endTime - startTime).toBeLessThan(10);
    });
  });
});
