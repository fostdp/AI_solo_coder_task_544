export interface PerformanceMetrics {
  fps: number;
  avgStepTime: number;
  maxStepTime: number;
  minStepTime: number;
  totalSteps: number;
  totalTime: number;
}

export interface SandMetrics {
  totalSand: number;
  averageHeight: number;
  maxHeight: number;
  boundaryRatio: number;
  boundaryBuffer: { left: number; right: number; top: number; bottom: number; total: number };
}

export interface SimulationStats {
  performance: PerformanceMetrics;
  sand: SandMetrics;
  timestamp: number;
}

export interface MonitorConfig {
  enabled: boolean;
  historySize: number;
  sampleInterval: number;
  logToConsole: boolean;
  trackFPS: boolean;
}

export const DEFAULT_MONITOR_CONFIG: MonitorConfig = {
  enabled: true,
  historySize: 100,
  sampleInterval: 10,
  logToConsole: false,
  trackFPS: true
};

export class SimulationMonitor {
  private config: MonitorConfig;
  private stepTimes: number[] = [];
  private fpsHistory: number[] = [];
  private statsHistory: SimulationStats[] = [];
  private lastFrameTime: number = 0;
  private frameCount: number = 0;
  private stepCount: number = 0;
  private totalStepTime: number = 0;
  private startTime: number = 0;
  private currentFPS: number = 0;

  constructor(config?: Partial<MonitorConfig>) {
    this.config = { ...DEFAULT_MONITOR_CONFIG, ...config };
    this.startTime = performance.now();
  }

  startStep(): number {
    return performance.now();
  }

  endStep(startTime: number): void {
    if (!this.config.enabled) return;

    const stepTime = performance.now() - startTime;
    this.stepTimes.push(stepTime);
    this.stepCount++;
    this.totalStepTime += stepTime;

    if (this.stepTimes.length > this.config.historySize) {
      this.stepTimes.shift();
    }

    if (this.config.trackFPS) {
      this.frameCount++;
      const now = performance.now();
      if (now - this.lastFrameTime >= 1000) {
        this.currentFPS = this.frameCount;
        this.fpsHistory.push(this.currentFPS);
        if (this.fpsHistory.length > this.config.historySize) {
          this.fpsHistory.shift();
        }
        this.frameCount = 0;
        this.lastFrameTime = now;
      }
    }
  }

  recordSandMetrics(metrics: SandMetrics): void {
    if (!this.config.enabled) return;

    const stats: SimulationStats = {
      performance: this.getPerformanceMetrics(),
      sand: metrics,
      timestamp: Date.now()
    };

    this.statsHistory.push(stats);
    if (this.statsHistory.length > this.config.historySize) {
      this.statsHistory.shift();
    }

    if (this.config.logToConsole && this.stepCount % this.config.sampleInterval === 0) {
      console.log('[Simulation Monitor]', {
        step: this.stepCount,
        fps: stats.performance.fps.toFixed(1),
        avgStepTime: stats.performance.avgStepTime.toFixed(2) + 'ms',
        totalSand: metrics.totalSand.toFixed(2),
        boundaryRatio: (metrics.boundaryRatio * 100).toFixed(1) + '%'
      });
    }
  }

  getPerformanceMetrics(): PerformanceMetrics {
    const recentTimes = this.stepTimes.slice(-30);
    return {
      fps: this.currentFPS,
      avgStepTime: recentTimes.length > 0 ? recentTimes.reduce((a, b) => a + b, 0) / recentTimes.length : 0,
      maxStepTime: recentTimes.length > 0 ? Math.max(...recentTimes) : 0,
      minStepTime: recentTimes.length > 0 ? Math.min(...recentTimes) : 0,
      totalSteps: this.stepCount,
      totalTime: this.totalStepTime
    };
  }

  getSandMetricsHistory(): SandMetrics[] {
    return this.statsHistory.map(s => s.sand);
  }

  getRecentStats(n: number = 10): SimulationStats[] {
    return this.statsHistory.slice(-n);
  }

  getAverageMetrics(): { performance: PerformanceMetrics; sand: SandMetrics } {
    if (this.statsHistory.length === 0) {
      return {
        performance: this.getPerformanceMetrics(),
        sand: {
          totalSand: 0,
          averageHeight: 0,
          maxHeight: 0,
          boundaryRatio: 0,
          boundaryBuffer: { left: 0, right: 0, top: 0, bottom: 0, total: 0 }
        }
      };
    }

    const sandMetrics = this.statsHistory.map(s => s.sand);
    return {
      performance: this.getPerformanceMetrics(),
      sand: {
        totalSand: sandMetrics.reduce((a, b) => a + b.totalSand, 0) / sandMetrics.length,
        averageHeight: sandMetrics.reduce((a, b) => a + b.averageHeight, 0) / sandMetrics.length,
        maxHeight: sandMetrics.reduce((a, b) => a + b.maxHeight, 0) / sandMetrics.length,
        boundaryRatio: sandMetrics.reduce((a, b) => a + b.boundaryRatio, 0) / sandMetrics.length,
        boundaryBuffer: {
          left: sandMetrics.reduce((a, b) => a + b.boundaryBuffer.left, 0) / sandMetrics.length,
          right: sandMetrics.reduce((a, b) => a + b.boundaryBuffer.right, 0) / sandMetrics.length,
          top: sandMetrics.reduce((a, b) => a + b.boundaryBuffer.top, 0) / sandMetrics.length,
          bottom: sandMetrics.reduce((a, b) => a + b.boundaryBuffer.bottom, 0) / sandMetrics.length,
          total: sandMetrics.reduce((a, b) => a + b.boundaryBuffer.total, 0) / sandMetrics.length
        }
      }
    };
  }

  checkStability(): { isStable: boolean; variance: number; trend: string } {
    if (this.statsHistory.length < 20) {
      return { isStable: true, variance: 0, trend: 'insufficient_data' };
    }

    const recentTotalSand = this.statsHistory.slice(-20).map(s => s.sand.totalSand);
    const mean = recentTotalSand.reduce((a, b) => a + b, 0) / recentTotalSand.length;
    const variance = recentTotalSand.reduce((a, b) => a + (b - mean) ** 2, 0) / recentTotalSand.length;
    const coefficientOfVariation = Math.sqrt(variance) / mean;

    const firstHalf = recentTotalSand.slice(0, 10).reduce((a, b) => a + b, 0) / 10;
    const secondHalf = recentTotalSand.slice(10).reduce((a, b) => a + b, 0) / 10;
    const trend = Math.abs(secondHalf - firstHalf) / mean < 0.01 ? 'stable' : (secondHalf > firstHalf ? 'increasing' : 'decreasing');

    return {
      isStable: coefficientOfVariation < 0.02,
      variance: coefficientOfVariation,
      trend
    };
  }

  reset(): void {
    this.stepTimes = [];
    this.fpsHistory = [];
    this.statsHistory = [];
    this.stepCount = 0;
    this.totalStepTime = 0;
    this.frameCount = 0;
    this.currentFPS = 0;
    this.startTime = performance.now();
  }

  setConfig(config: Partial<MonitorConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): MonitorConfig {
    return { ...this.config };
  }

  getTotalRuntime(): number {
    return performance.now() - this.startTime;
  }

  exportReport(): string {
    const avgMetrics = this.getAverageMetrics();
    const stability = this.checkStability();
    
    const report = {
      generatedAt: new Date().toISOString(),
      runtime: this.getTotalRuntime(),
      totalSteps: this.stepCount,
      performance: avgMetrics.performance,
      sandMetrics: avgMetrics.sand,
      stability: stability
    };

    return JSON.stringify(report, null, 2);
  }
}
