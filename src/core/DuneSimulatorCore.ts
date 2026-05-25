import { TerrainMatrix } from './TerrainMatrix';
import { EnvironmentParams } from '../types';

export interface BoundaryConfig {
  enabled: boolean;
  mode: 'periodic' | 'reflective' | 'conservative';
  transferRate: number;
  boundaryWidth: number;
  windAdaptive: boolean;
}

export const DEFAULT_BOUNDARY_CONFIG: BoundaryConfig = {
  enabled: true,
  mode: 'conservative',
  transferRate: 0.08,
  boundaryWidth: 4,
  windAdaptive: true
};

export class DuneSimulatorCore {
  private terrain: TerrainMatrix;
  private params: EnvironmentParams;
  private ANGLE_OF_REPOSE = 0.6;
  private boundaryConfig: BoundaryConfig;
  private initialTotalSand: number;
  private boundarySandBuffer: { left: number; right: number; top: number; bottom: number };

  constructor(
    width: number, 
    height: number, 
    params: EnvironmentParams,
    boundaryConfig?: Partial<BoundaryConfig>
  ) {
    this.params = params;
    this.boundaryConfig = { ...DEFAULT_BOUNDARY_CONFIG, ...boundaryConfig };
    this.terrain = TerrainMatrix.createWithCenterDune(
      width, height,
      params.sandAmount / 50,
      params.sandAmount / 20
    );
    this.initialTotalSand = this.terrain.getSum();
    this.boundarySandBuffer = { left: 0, right: 0, top: 0, bottom: 0 };
  }

  getTerrain(): TerrainMatrix {
    return this.terrain;
  }

  getTerrainArray(): number[][] {
    return this.terrain.toArray();
  }

  setTerrain(terrain: number[][]): void {
    this.terrain = TerrainMatrix.fromArray(terrain);
    this.initialTotalSand = this.terrain.getSum();
    this.resetBoundaryBuffer();
  }

  setParams(params: EnvironmentParams): void {
    this.params = params;
  }

  getParams(): EnvironmentParams {
    return { ...this.params };
  }

  setBoundaryConfig(config: Partial<BoundaryConfig>): void {
    this.boundaryConfig = { ...this.boundaryConfig, ...config };
  }

  getBoundaryConfig(): BoundaryConfig {
    return { ...this.boundaryConfig };
  }

  resetBoundaryBuffer(): void {
    this.boundarySandBuffer = { left: 0, right: 0, top: 0, bottom: 0 };
  }

  step(): void {
    this.erosionAndTransport();
    this.avalanche();
    
    if (this.boundaryConfig.enabled) {
      this.enhancedBoundarySandFlow();
    }
    
    this.normalizeSandAmount();
  }

  private erosionAndTransport(): void {
    const width = this.terrain.getWidth();
    const height = this.terrain.getHeight();
    const windRad = (this.params.windDirection * Math.PI) / 180;
    const dx = Math.cos(windRad);
    const dy = Math.sin(windRad);
    const hopDistance = this.params.windSpeed * 2;

    const newTerrain = this.terrain.clone();

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const currentHeight = this.terrain.get(x, y);
        const erosion = currentHeight * this.params.erosionRate * 0.01;

        if (erosion > 0) {
          newTerrain.add(x, y, -erosion);

          const destX = x + dx * hopDistance;
          const destY = y + dy * hopDistance;

          const shadowFactor = this.calculateShadowFactor(destX, destY, dx, dy);
          const deposition = erosion * this.params.depositionRate * shadowFactor;

          if (this.boundaryConfig.enabled && this.boundaryConfig.mode !== 'periodic') {
            this.handleBoundaryDeposition(destX, destY, deposition, newTerrain);
          } else {
            newTerrain.addWrapped(destX, destY, deposition);
          }
        }
      }
    }

    this.terrain = newTerrain;
  }

  private handleBoundaryDeposition(x: number, y: number, amount: number, terrain: TerrainMatrix): void {
    const width = terrain.getWidth();
    const height = terrain.getHeight();
    
    if (x < 0 || x >= width || y < 0 || y >= height) {
      if (x < 0) this.boundarySandBuffer.left += amount;
      else if (x >= width) this.boundarySandBuffer.right += amount;
      
      if (y < 0) this.boundarySandBuffer.top += amount;
      else if (y >= height) this.boundarySandBuffer.bottom += amount;
      
      return;
    }
    
    terrain.add(x, y, amount);
  }

  private calculateShadowFactor(x: number, y: number, dx: number, dy: number): number {
    const checkDist = 3;
    let maxHeight = 0;

    for (let i = 1; i <= checkDist; i++) {
      const cx = x - dx * i;
      const cy = y - dy * i;
      maxHeight = Math.max(maxHeight, this.terrain.getWrapped(cx, cy));
    }

    const currentHeight = this.terrain.getWrapped(x, y);

    if (maxHeight > currentHeight + 0.5) {
      return 1.5;
    }
    return 1.0;
  }

  private avalanche(): void {
    const width = this.terrain.getWidth();
    const height = this.terrain.getHeight();
    const newTerrain = this.terrain.clone();

    for (let iteration = 0; iteration < 3; iteration++) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const currentHeight = newTerrain.get(x, y);
          const neighbors = this.getNeighborHeights(x, y, newTerrain);

          for (const neighborHeight of neighbors) {
            const heightDiff = currentHeight - neighborHeight;

            if (heightDiff > this.ANGLE_OF_REPOSE) {
              const transfer = (heightDiff - this.ANGLE_OF_REPOSE) * 0.25;
              newTerrain.add(x, y, -transfer);
            }
          }
        }
      }
    }

    this.terrain = newTerrain;
  }

  private getNeighborHeights(x: number, y: number, terrain: TerrainMatrix): number[] {
    const neighbors: number[] = [];
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (const [dx, dy] of directions) {
      const nx = x + dx;
      const ny = y + dy;

      if (this.boundaryConfig.enabled && this.boundaryConfig.mode === 'periodic') {
        neighbors.push(terrain.getWrapped(nx, ny));
      } else if (nx >= 0 && nx < terrain.getWidth() && ny >= 0 && ny < terrain.getHeight()) {
        neighbors.push(terrain.get(nx, ny));
      }
    }

    return neighbors;
  }

  private enhancedBoundarySandFlow(): void {
    const width = this.terrain.getWidth();
    const height = this.terrain.getHeight();
    const { boundaryWidth, transferRate, mode, windAdaptive } = this.boundaryConfig;
    
    const windRad = (this.params.windDirection * Math.PI) / 180;
    const windX = Math.cos(windRad);
    const windY = Math.sin(windRad);

    if (mode === 'periodic') {
      this.periodicBoundaryFlow(width, height, boundaryWidth, transferRate, windAdaptive, windX, windY);
    } else if (mode === 'reflective') {
      this.reflectiveBoundaryFlow(width, height, boundaryWidth);
    } else {
      this.conservativeBoundaryFlow(width, height, boundaryWidth, transferRate);
    }
    
    this.flushBoundaryBuffer();
    this.ensureNonNegativeTerrain();
  }

  private periodicBoundaryFlow(
    width: number, 
    height: number, 
    boundaryWidth: number, 
    transferRate: number,
    windAdaptive: boolean,
    windX: number,
    windY: number
  ): void {
    const xFactor = windAdaptive ? (1 + Math.abs(windX) * 0.5) : 1;
    const yFactor = windAdaptive ? (1 + Math.abs(windY) * 0.5) : 1;
    
    for (let y = 0; y < height; y++) {
      for (let bx = 0; bx < boundaryWidth; bx++) {
        const transfer = this.terrain.get(bx, y) * transferRate * xFactor;
        this.terrain.add(bx, y, -transfer);
        this.terrain.add(width - 1 - bx, y, transfer);
      }

      for (let bx = width - boundaryWidth; bx < width; bx++) {
        const transfer = this.terrain.get(bx, y) * transferRate * xFactor;
        this.terrain.add(bx, y, -transfer);
        this.terrain.add(width - 1 - bx, y, transfer);
      }
    }

    for (let x = 0; x < width; x++) {
      for (let by = 0; by < boundaryWidth; by++) {
        const transfer = this.terrain.get(x, by) * transferRate * yFactor;
        this.terrain.add(x, by, -transfer);
        this.terrain.add(x, height - 1 - by, transfer);
      }

      for (let by = height - boundaryWidth; by < height; by++) {
        const transfer = this.terrain.get(x, by) * transferRate * yFactor;
        this.terrain.add(x, by, -transfer);
        this.terrain.add(x, height - 1 - by, transfer);
      }
    }
  }

  private reflectiveBoundaryFlow(width: number, height: number, boundaryWidth: number): void {
    const buffer = this.boundarySandBuffer;
    const totalBuffer = buffer.left + buffer.right + buffer.top + buffer.bottom;
    
    if (totalBuffer > 0) {
      const distributionRadius = Math.min(boundaryWidth, Math.floor(width / 4));
      const perCellAmount = totalBuffer / (4 * boundaryWidth * Math.min(width, height));
      
      for (let y = 0; y < height; y++) {
        for (let bx = 0; bx < distributionRadius; bx++) {
          this.terrain.add(bx, y, perCellAmount * 0.5);
          this.terrain.add(width - 1 - bx, y, perCellAmount * 0.5);
        }
      }
      
      for (let x = 0; x < width; x++) {
        for (let by = 0; by < distributionRadius; by++) {
          this.terrain.add(x, by, perCellAmount * 0.5);
          this.terrain.add(x, height - 1 - by, perCellAmount * 0.5);
        }
      }
    }
  }

  private conservativeBoundaryFlow(
    width: number, 
    height: number, 
    boundaryWidth: number, 
    transferRate: number
  ): void {
    const buffer = this.boundarySandBuffer;
    const totalBuffer = buffer.left + buffer.right + buffer.top + buffer.bottom;
    
    if (totalBuffer > 0) {
      const innerDistributionRate = 0.7;
      const innerSand = totalBuffer * innerDistributionRate;
      const boundarySand = totalBuffer * (1 - innerDistributionRate);
      
      const innerWidth = width - 2 * boundaryWidth;
      const innerHeight = height - 2 * boundaryWidth;
      const innerCells = innerWidth * innerHeight;
      
      if (innerCells > 0) {
        const perInnerCell = innerSand / innerCells;
        for (let y = boundaryWidth; y < height - boundaryWidth; y++) {
          for (let x = boundaryWidth; x < width - boundaryWidth; x++) {
            this.terrain.add(x, y, perInnerCell);
          }
        }
      }
      
      const boundaryCells = 2 * boundaryWidth * (width + height - 2 * boundaryWidth);
      if (boundaryCells > 0) {
        const perBoundaryCell = boundarySand / boundaryCells;
        for (let y = 0; y < height; y++) {
          for (let bx = 0; bx < boundaryWidth; bx++) {
            this.terrain.add(bx, y, perBoundaryCell);
            this.terrain.add(width - 1 - bx, y, perBoundaryCell);
          }
        }
        for (let x = 0; x < width; x++) {
          for (let by = 0; by < boundaryWidth; by++) {
            this.terrain.add(x, by, perBoundaryCell);
            this.terrain.add(x, height - 1 - by, perBoundaryCell);
          }
        }
      }
    }
    
    for (let y = 0; y < height; y++) {
      for (let bx = 0; bx < boundaryWidth; bx++) {
        const transfer = this.terrain.get(bx, y) * transferRate * 0.3;
        this.terrain.add(bx, y, -transfer);
        this.terrain.add(boundaryWidth, y, transfer);
      }
      for (let bx = width - boundaryWidth; bx < width; bx++) {
        const transfer = this.terrain.get(bx, y) * transferRate * 0.3;
        this.terrain.add(bx, y, -transfer);
        this.terrain.add(width - 1 - boundaryWidth, y, transfer);
      }
    }
    
    for (let x = 0; x < width; x++) {
      for (let by = 0; by < boundaryWidth; by++) {
        const transfer = this.terrain.get(x, by) * transferRate * 0.3;
        this.terrain.add(x, by, -transfer);
        this.terrain.add(x, boundaryWidth, transfer);
      }
      for (let by = height - boundaryWidth; by < height; by++) {
        const transfer = this.terrain.get(x, by) * transferRate * 0.3;
        this.terrain.add(x, by, -transfer);
        this.terrain.add(x, height - 1 - boundaryWidth, transfer);
      }
    }
  }

  private flushBoundaryBuffer(): void {
    this.boundarySandBuffer = { left: 0, right: 0, top: 0, bottom: 0 };
  }

  private ensureNonNegativeTerrain(): void {
    const width = this.terrain.getWidth();
    const height = this.terrain.getHeight();
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (this.terrain.get(x, y) < 0) {
          this.terrain.set(x, y, 0);
        }
      }
    }
  }

  private normalizeSandAmount(): void {
    const currentTotal = this.terrain.getSum();
    const ratio = this.initialTotalSand / currentTotal;

    if (Math.abs(ratio - 1) > 0.001) {
      this.terrain.scale(ratio);
    }
  }

  getTotalSand(): number {
    return this.terrain.getSum();
  }

  getAverageHeight(): number {
    return this.terrain.getAverage();
  }

  getMaxHeight(): number {
    return this.terrain.getMax();
  }

  getBoundarySandRatio(): number {
    const boundaryWidth = Math.floor(this.terrain.getWidth() * 0.1);
    return this.terrain.getBoundaryRatio(boundaryWidth);
  }

  getBoundaryBufferStats(): { left: number; right: number; top: number; bottom: number; total: number } {
    const buffer = this.boundarySandBuffer;
    return {
      ...buffer,
      total: buffer.left + buffer.right + buffer.top + buffer.bottom
    };
  }

  simulate(steps: number): void {
    for (let i = 0; i < steps; i++) {
      this.step();
    }
  }
}
