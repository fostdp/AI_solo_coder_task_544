import { TerrainMatrix, DuneSimulatorCore, BoundaryConfig } from '../src/core';
import { SimulationMonitor } from '../src/utils/SimulationMonitor';
import { EnvironmentParams } from '../src/types';

describe('工程化落地测试', () => {
  const GRID_WIDTH = 50;
  const GRID_HEIGHT = 40;
  const defaultParams: EnvironmentParams = {
    windDirection: 0,
    windSpeed: 5,
    sandAmount: 1000,
    erosionRate: 0.3,
    depositionRate: 0.8
  };

  describe('边界回流逻辑测试', () => {
    it('周期边界模式应正确实现沙量环绕', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams, {
        mode: 'periodic'
      });
      
      const initialSand = simulator.getTotalSand();
      
      for (let i = 0; i < 50; i++) {
        simulator.step();
      }
      
      const finalSand = simulator.getTotalSand();
      const diff = Math.abs(finalSand - initialSand) / initialSand;
      
      expect(diff).toBeLessThan(0.05);
    });

    it('反射边界模式应正确将沙量回流', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams, {
        mode: 'reflective'
      });
      
      const initialSand = simulator.getTotalSand();
      
      for (let i = 0; i < 50; i++) {
        simulator.step();
      }
      
      const finalSand = simulator.getTotalSand();
      const diff = Math.abs(finalSand - initialSand) / initialSand;
      
      expect(diff).toBeLessThan(0.05);
    });

    it('保守边界模式应在内部分配沙量', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams, {
        mode: 'conservative'
      });
      
      const initialSand = simulator.getTotalSand();
      
      for (let i = 0; i < 50; i++) {
        simulator.step();
      }
      
      const finalSand = simulator.getTotalSand();
      const diff = Math.abs(finalSand - initialSand) / initialSand;
      
      expect(diff).toBeLessThan(0.05);
    });

    it('边界模式切换应正常工作', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      simulator.step();
      const sand1 = simulator.getTotalSand();
      
      simulator.setBoundaryConfig({ mode: 'periodic' });
      for (let i = 0; i < 10; i++) simulator.step();
      const sand2 = simulator.getTotalSand();
      
      simulator.setBoundaryConfig({ mode: 'reflective' });
      for (let i = 0; i < 10; i++) simulator.step();
      const sand3 = simulator.getTotalSand();
      
      simulator.setBoundaryConfig({ mode: 'conservative' });
      for (let i = 0; i < 10; i++) simulator.step();
      const sand4 = simulator.getTotalSand();
      
      const avg = (sand1 + sand2 + sand3 + sand4) / 4;
      const maxDiff = Math.max(
        Math.abs(sand1 - avg),
        Math.abs(sand2 - avg),
        Math.abs(sand3 - avg),
        Math.abs(sand4 - avg)
      );
      
      expect(maxDiff / avg).toBeLessThan(0.1);
    });

    it('边界缓冲区统计应正确工作', () => {
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams, {
        mode: 'reflective'
      });
      
      for (let i = 0; i < 20; i++) {
        simulator.step();
        const bufferStats = simulator.getBoundaryBufferStats();
        
        expect(bufferStats.left).toBeGreaterThanOrEqual(0);
        expect(bufferStats.right).toBeGreaterThanOrEqual(0);
        expect(bufferStats.top).toBeGreaterThanOrEqual(0);
        expect(bufferStats.bottom).toBeGreaterThanOrEqual(0);
        expect(bufferStats.total).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('监控系统测试', () => {
    it('应正确初始化监控器', () => {
      const monitor = new SimulationMonitor({
        enabled: true,
        historySize: 50,
        sampleInterval: 5,
        logToConsole: false
      });
      
      expect(monitor).toBeDefined();
      expect(monitor.getConfig().enabled).toBe(true);
      expect(monitor.getConfig().historySize).toBe(50);
    });

    it('应正确记录步骤执行时间', () => {
      const monitor = new SimulationMonitor({ enabled: true });
      
      for (let i = 0; i < 10; i++) {
        const start = monitor.startStep();
        const workTime = Math.random() * 10;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.floor(workTime));
        monitor.endStep(start);
      }
      
      const metrics = monitor.getPerformanceMetrics();
      expect(metrics.totalSteps).toBe(10);
      expect(metrics.avgStepTime).toBeGreaterThan(0);
    });

    it('应正确记录沙量指标', () => {
      const monitor = new SimulationMonitor({ enabled: true });
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      for (let i = 0; i < 15; i++) {
        const start = monitor.startStep();
        simulator.step();
        monitor.endStep(start);
        
        monitor.recordSandMetrics({
          totalSand: simulator.getTotalSand(),
          averageHeight: simulator.getAverageHeight(),
          maxHeight: simulator.getMaxHeight(),
          boundaryRatio: simulator.getBoundarySandRatio(),
          boundaryBuffer: simulator.getBoundaryBufferStats()
        });
      }
      
      const history = monitor.getSandMetricsHistory();
      expect(history.length).toBe(15);
      expect(history[0].totalSand).toBeGreaterThan(0);
    });

    it('应正确评估系统稳定性', () => {
      const monitor = new SimulationMonitor({ enabled: true });
      
      expect(monitor.checkStability().isStable).toBe(true);
      
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      for (let i = 0; i < 25; i++) {
        const start = monitor.startStep();
        simulator.step();
        monitor.endStep(start);
        
        monitor.recordSandMetrics({
          totalSand: simulator.getTotalSand(),
          averageHeight: simulator.getAverageHeight(),
          maxHeight: simulator.getMaxHeight(),
          boundaryRatio: simulator.getBoundarySandRatio(),
          boundaryBuffer: simulator.getBoundaryBufferStats()
        });
      }
      
      const stability = monitor.checkStability();
      expect(stability.variance).toBeLessThan(0.05);
    });

    it('应正确输出监控报告', () => {
      const monitor = new SimulationMonitor({ enabled: true });
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      for (let i = 0; i < 30; i++) {
        const start = monitor.startStep();
        simulator.step();
        monitor.endStep(start);
        
        monitor.recordSandMetrics({
          totalSand: simulator.getTotalSand(),
          averageHeight: simulator.getAverageHeight(),
          maxHeight: simulator.getMaxHeight(),
          boundaryRatio: simulator.getBoundarySandRatio(),
          boundaryBuffer: simulator.getBoundaryBufferStats()
        });
      }
      
      const report = monitor.exportReport();
      expect(typeof report).toBe('string');
      
      const parsed = JSON.parse(report);
      expect(parsed).toHaveProperty('generatedAt');
      expect(parsed).toHaveProperty('runtime');
      expect(parsed).toHaveProperty('totalSteps');
      expect(parsed).toHaveProperty('performance');
      expect(parsed).toHaveProperty('sandMetrics');
      expect(parsed).toHaveProperty('stability');
    });

    it('应正确重置监控器', () => {
      const monitor = new SimulationMonitor({ enabled: true });
      
      for (let i = 0; i < 10; i++) {
        const start = monitor.startStep();
        monitor.endStep(start);
      }
      
      expect(monitor.getPerformanceMetrics().totalSteps).toBe(10);
      
      monitor.reset();
      
      expect(monitor.getPerformanceMetrics().totalSteps).toBe(0);
    });
  });

  describe('配置管理测试', () => {
    it('边界配置应正确应用', () => {
      const config: BoundaryConfig = {
        enabled: true,
        mode: 'conservative',
        transferRate: 0.1,
        boundaryWidth: 5,
        windAdaptive: true
      };
      
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams, config);
      const retrievedConfig = simulator.getBoundaryConfig();
      
      expect(retrievedConfig.mode).toBe(config.mode);
      expect(retrievedConfig.enabled).toBe(config.enabled);
    });

    it('监控配置应正确更新', () => {
      const monitor = new SimulationMonitor({ enabled: true, logToConsole: false });
      
      expect(monitor.getConfig().logToConsole).toBe(false);
      
      monitor.setConfig({ logToConsole: true });
      expect(monitor.getConfig().logToConsole).toBe(true);
    });
  });

  describe('集成测试', () => {
    it('完整模拟流程应正常工作', () => {
      const monitor = new SimulationMonitor({ enabled: true });
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams, {
        mode: 'conservative'
      });
      
      const initialSand = simulator.getTotalSand();
      
      for (let i = 0; i < 100; i++) {
        const start = monitor.startStep();
        simulator.step();
        monitor.endStep(start);
        
        monitor.recordSandMetrics({
          totalSand: simulator.getTotalSand(),
          averageHeight: simulator.getAverageHeight(),
          maxHeight: simulator.getMaxHeight(),
          boundaryRatio: simulator.getBoundarySandRatio(),
          boundaryBuffer: simulator.getBoundaryBufferStats()
        });
      }
      
      const finalSand = simulator.getTotalSand();
      const diff = Math.abs(finalSand - initialSand) / initialSand;
      
      expect(diff).toBeLessThan(0.05);
      expect(monitor.getPerformanceMetrics().totalSteps).toBe(100);
      expect(monitor.checkStability().isStable).toBe(true);
    });

    it('多边界模式切换后系统应保持稳定', () => {
      const monitor = new SimulationMonitor({ enabled: true });
      const simulator = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, defaultParams);
      
      const modes: Array<'periodic' | 'reflective' | 'conservative'> = ['periodic', 'reflective', 'conservative'];
      
      let lastSand = simulator.getTotalSand();
      
      for (const mode of modes) {
        simulator.setBoundaryConfig({ mode });
        
        for (let i = 0; i < 20; i++) {
          const start = monitor.startStep();
          simulator.step();
          monitor.endStep(start);
        }
        
        const currentSand = simulator.getTotalSand();
        const diff = Math.abs(currentSand - lastSand) / lastSand;
        expect(diff).toBeLessThan(0.03);
        lastSand = currentSand;
      }
      
      expect(monitor.getPerformanceMetrics().totalSteps).toBe(60);
    });
  });
});
