export class TerrainMatrix {
  private data: number[][];
  private width: number;
  private height: number;

  constructor(width: number, height: number, initialValue: number = 0) {
    this.width = width;
    this.height = height;
    this.data = Array(height).fill(null).map(() => Array(width).fill(initialValue));
  }

  getWidth(): number {
    return this.width;
  }

  getHeight(): number {
    return this.height;
  }

  get(x: number, y: number): number {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
      return 0;
    }
    return this.data[y][x];
  }

  set(x: number, y: number, value: number): void {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
      this.data[y][x] = value;
    }
  }

  add(x: number, y: number, value: number): void {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
      this.data[y][x] += value;
    }
  }

  wrapX(x: number): number {
    let wrapped = x % this.width;
    if (wrapped < 0) wrapped += this.width;
    return Math.floor(wrapped);
  }

  wrapY(y: number): number {
    let wrapped = y % this.height;
    if (wrapped < 0) wrapped += this.height;
    return Math.floor(wrapped);
  }

  getWrapped(x: number, y: number): number {
    const wx = this.wrapX(x);
    const wy = this.wrapY(y);
    return this.data[wy][wx];
  }

  setWrapped(x: number, y: number, value: number): void {
    const wx = this.wrapX(x);
    const wy = this.wrapY(y);
    this.data[wy][wx] = value;
  }

  addWrapped(x: number, y: number, value: number): void {
    const wx = this.wrapX(x);
    const wy = this.wrapY(y);
    this.data[wy][wx] += value;
  }

  clone(): TerrainMatrix {
    const clone = new TerrainMatrix(this.width, this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        clone.data[y][x] = this.data[y][x];
      }
    }
    return clone;
  }

  copyFrom(source: TerrainMatrix): void {
    if (source.width !== this.width || source.height !== this.height) {
      throw new Error('Cannot copy from TerrainMatrix with different dimensions');
    }
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        this.data[y][x] = source.data[y][x];
      }
    }
  }

  toArray(): number[][] {
    return this.data.map(row => [...row]);
  }

  fromArray(array: number[][]): void {
    if (array.length !== this.height || array[0].length !== this.width) {
      throw new Error('Array dimensions do not match TerrainMatrix dimensions');
    }
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        this.data[y][x] = array[y][x];
      }
    }
  }

  getSum(): number {
    let sum = 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        sum += this.data[y][x];
      }
    }
    return sum;
  }

  getMax(): number {
    let max = -Infinity;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        max = Math.max(max, this.data[y][x]);
      }
    }
    return max;
  }

  getMin(): number {
    let min = Infinity;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        min = Math.min(min, this.data[y][x]);
      }
    }
    return min;
  }

  getAverage(): number {
    return this.getSum() / (this.width * this.height);
  }

  map(fn: (value: number, x: number, y: number) => number): TerrainMatrix {
    const result = new TerrainMatrix(this.width, this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        result.data[y][x] = fn(this.data[y][x], x, y);
      }
    }
    return result;
  }

  forEach(fn: (value: number, x: number, y: number) => void): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        fn(this.data[y][x], x, y);
      }
    }
  }

  scale(factor: number): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        this.data[y][x] *= factor;
      }
    }
  }

  normalize(targetSum: number): void {
    const currentSum = this.getSum();
    if (currentSum > 0) {
      const ratio = targetSum / currentSum;
      this.scale(ratio);
    }
  }

  getBoundaryRatio(borderWidth: number): number {
    let boundarySum = 0;
    let totalSum = 0;

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const value = this.data[y][x];
        totalSum += value;
        if (x < borderWidth || x >= this.width - borderWidth ||
            y < borderWidth || y >= this.height - borderWidth) {
          boundarySum += value;
        }
      }
    }

    return totalSum > 0 ? boundarySum / totalSum : 0;
  }

  static fromArray(array: number[][]): TerrainMatrix {
    const height = array.length;
    const width = array[0].length;
    const matrix = new TerrainMatrix(width, height);
    matrix.fromArray(array);
    return matrix;
  }

  static createWithNoise(width: number, height: number, baseValue: number, noiseLevel: number = 0.5): TerrainMatrix {
    const matrix = new TerrainMatrix(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        matrix.data[y][x] = baseValue + Math.random() * noiseLevel;
      }
    }
    return matrix;
  }

  static createWithCenterDune(width: number, height: number, baseValue: number, duneHeight: number): TerrainMatrix {
    const matrix = TerrainMatrix.createWithNoise(width, height, baseValue, 0.5);
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 4;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
        if (dist < radius) {
          const factor = 1 - dist / radius;
          matrix.data[y][x] += factor * duneHeight;
        }
      }
    }

    return matrix;
  }
}
