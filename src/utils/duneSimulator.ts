import { EnvironmentParams } from '../types';

export class DuneSimulator {
  private width: number;
  private height: number;
  private terrain: number[][];
  private params: EnvironmentParams;
  private ANGLE_OF_REPOSE = 0.6;
  private usePeriodicBoundary = true;
  private initialTotalSand: number;

  constructor(width: number, height: number, params: EnvironmentParams) {
    this.width = width;
    this.height = height;
    this.params = params;
    this.terrain = this.createInitialTerrain();
    this.initialTotalSand = this.calculateTotalSand();
  }

  private createInitialTerrain(): number[][] {
    const terrain: number[][] = [];
    for (let y = 0; y < this.height; y++) {
      terrain[y] = [];
      for (let x = 0; x < this.width; x++) {
        const noise = Math.random() * 0.5;
        terrain[y][x] = this.params.sandAmount / 50 + noise;
      }
    }
    
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    const radius = Math.min(this.width, this.height) / 4;
    
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
        if (dist < radius) {
          const factor = 1 - dist / radius;
          terrain[y][x] += factor * this.params.sandAmount / 20;
        }
      }
    }
    
    return terrain;
  }

  setParams(params: EnvironmentParams) {
    this.params = params;
  }

  setPeriodicBoundary(enabled: boolean) {
    this.usePeriodicBoundary = enabled;
  }

  private calculateTotalSand(): number {
    let total = 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        total += this.terrain[y][x];
      }
    }
    return total;
  }

  private normalizeSandAmount() {
    const currentTotal = this.calculateTotalSand();
    const ratio = this.initialTotalSand / currentTotal;
    
    if (Math.abs(ratio - 1) > 0.001) {
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          this.terrain[y][x] *= ratio;
        }
      }
    }
  }

  getTerrain(): number[][] {
    return this.terrain;
  }

  setTerrain(terrain: number[][]) {
    this.terrain = terrain.map(row => [...row]);
    this.width = terrain[0].length;
    this.height = terrain.length;
    this.initialTotalSand = this.calculateTotalSand();
  }

  step() {
    this.erosionAndTransport();
    this.avalanche();
    if (this.usePeriodicBoundary) {
      this.boundarySandFlow();
    }
    this.normalizeSandAmount();
  }

  private wrapCoordinate(value: number, max: number): number {
    let wrapped = value % max;
    if (wrapped < 0) wrapped += max;
    return wrapped;
  }

  private wrapFloor(value: number, max: number): number {
    const intVal = Math.floor(value);
    let wrapped = intVal % max;
    if (wrapped < 0) wrapped += max;
    return wrapped;
  }

  private erosionAndTransport() {
    const windRad = (this.params.windDirection * Math.PI) / 180;
    const dx = Math.cos(windRad);
    const dy = Math.sin(windRad);
    const hopDistance = this.params.windSpeed * 2;
    
    const newTerrain = this.terrain.map(row => [...row]);
    
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const currentHeight = this.terrain[y][x];
        const erosion = currentHeight * this.params.erosionRate * 0.01;
        
        if (erosion > 0) {
          newTerrain[y][x] -= erosion;
          
          const destX = x + dx * hopDistance;
          const destY = y + dy * hopDistance;
          
          const ix = this.wrapFloor(destX, this.width);
          const iy = this.wrapFloor(destY, this.height);
          
          const shadowFactor = this.calculateShadowFactor(ix, iy, dx, dy);
          const deposition = erosion * this.params.depositionRate * shadowFactor;
          
          newTerrain[iy][ix] += deposition;
        }
      }
    }
    
    this.terrain = newTerrain;
  }

  private calculateShadowFactor(x: number, y: number, dx: number, dy: number): number {
    const checkDist = 3;
    let maxHeight = 0;
    
    for (let i = 1; i <= checkDist; i++) {
      const cx = this.wrapFloor(x - dx * i, this.width);
      const cy = this.wrapFloor(y - dy * i, this.height);
      maxHeight = Math.max(maxHeight, this.terrain[cy][cx]);
    }
    
    const currentHeight = this.terrain[
      this.wrapFloor(y, this.height)
    ][this.wrapFloor(x, this.width)];
    
    if (maxHeight > currentHeight + 0.5) {
      return 1.5;
    }
    return 1.0;
  }

  private boundarySandFlow() {
    const boundaryWidth = 3;
    const transferRate = 0.05;
    
    for (let y = 0; y < this.height; y++) {
      for (let bx = 0; bx < boundaryWidth; bx++) {
        const transfer = this.terrain[y][bx] * transferRate;
        this.terrain[y][bx] -= transfer;
        this.terrain[y][this.width - 1 - bx] += transfer;
      }
      
      for (let bx = this.width - boundaryWidth; bx < this.width; bx++) {
        const transfer = this.terrain[y][bx] * transferRate;
        this.terrain[y][bx] -= transfer;
        this.terrain[y][this.width - 1 - bx] += transfer;
      }
    }
    
    for (let x = 0; x < this.width; x++) {
      for (let by = 0; by < boundaryWidth; by++) {
        const transfer = this.terrain[by][x] * transferRate;
        this.terrain[by][x] -= transfer;
        this.terrain[this.height - 1 - by][x] += transfer;
      }
      
      for (let by = this.height - boundaryWidth; by < this.height; by++) {
        const transfer = this.terrain[by][x] * transferRate;
        this.terrain[by][x] -= transfer;
        this.terrain[this.height - 1 - by][x] += transfer;
      }
    }
    
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.terrain[y][x] < 0) {
          this.terrain[y][x] = 0;
        }
      }
    }
  }

  private avalanche() {
    const newTerrain = this.terrain.map(row => [...row]);
    
    for (let iteration = 0; iteration < 3; iteration++) {
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const neighbors = this.getNeighbors(x, y);
          
          for (const [nx, ny] of neighbors) {
            const heightDiff = newTerrain[y][x] - newTerrain[ny][nx];
            
            if (heightDiff > this.ANGLE_OF_REPOSE) {
              const transfer = (heightDiff - this.ANGLE_OF_REPOSE) * 0.25;
              newTerrain[y][x] -= transfer;
              newTerrain[ny][nx] += transfer;
            }
          }
        }
      }
    }
    
    this.terrain = newTerrain;
  }

  private getNeighbors(x: number, y: number): [number, number][] {
    const neighbors: [number, number][] = [];
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    
    for (const [dx, dy] of directions) {
      let nx = x + dx;
      let ny = y + dy;
      
      if (this.usePeriodicBoundary) {
        nx = this.wrapFloor(nx, this.width);
        ny = this.wrapFloor(ny, this.height);
      } else {
        if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) {
          continue;
        }
      }
      
      neighbors.push([nx, ny]);
    }
    
    return neighbors;
  }

  getAverageHeight(): number {
    let sum = 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        sum += this.terrain[y][x];
      }
    }
    return sum / (this.width * this.height);
  }

  getMaxHeight(): number {
    let max = 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        max = Math.max(max, this.terrain[y][x]);
      }
    }
    return max;
  }

  getTotalSand(): number {
    return this.calculateTotalSand();
  }

  getBoundarySandRatio(): number {
    const boundaryWidth = Math.floor(this.width * 0.1);
    let boundarySand = 0;
    let totalSand = 0;
    
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const sand = this.terrain[y][x];
        totalSand += sand;
        if (x < boundaryWidth || x >= this.width - boundaryWidth ||
            y < boundaryWidth || y >= this.height - boundaryWidth) {
          boundarySand += sand;
        }
      }
    }
    
    return boundarySand / totalSand;
  }
}
