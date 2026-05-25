import { TerrainMatrix } from '../core/TerrainMatrix';

type ColorScheme = 'desert' | 'heatmap' | 'grayscale' | 'ocean';

interface RenderOptions {
  cellSize: number;
  colorScheme: ColorScheme;
  showGrid: boolean;
  smoothing: boolean;
  noiseLevel: number;
}

interface ColorRGB {
  r: number;
  g: number;
  b: number;
}

export class TerrainRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private options: RenderOptions;

  constructor(canvas: HTMLCanvasElement, options?: Partial<RenderOptions>) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D rendering context');
    this.ctx = ctx;

    this.options = {
      cellSize: 6,
      colorScheme: 'desert',
      showGrid: false,
      smoothing: true,
      noiseLevel: 0.3,
      ...options
    };
  }

  setOptions(options: Partial<RenderOptions>): void {
    this.options = { ...this.options, ...options };
  }

  getOptions(): RenderOptions {
    return { ...this.options };
  }

  render(terrain: TerrainMatrix): void {
    const width = terrain.getWidth();
    const height = terrain.getHeight();

    this.canvas.width = width * this.options.cellSize;
    this.canvas.height = height * this.options.cellSize;

    const heightData = this.calculateHeightStats(terrain);
    const imageData = this.ctx.createImageData(this.canvas.width, this.canvas.height);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const value = terrain.get(x, y);
        const color = this.getColorForHeight(value, heightData);
        this.renderCell(imageData, x, y, color);
      }
    }

    this.ctx.putImageData(imageData, 0, 0);

    if (this.options.showGrid) {
      this.renderGrid(width, height);
    }
  }

  private calculateHeightStats(terrain: TerrainMatrix): { min: number; max: number; range: number } {
    let min = Infinity;
    let max = -Infinity;

    terrain.forEach((value) => {
      min = Math.min(min, value);
      max = Math.max(max, value);
    });

    return { min, max, range: max - min || 1 };
  }

  private getColorForHeight(value: number, stats: { min: number; max: number; range: number }): ColorRGB {
    const normalized = (value - stats.min) / stats.range;

    switch (this.options.colorScheme) {
      case 'desert':
        return this.getDesertColor(normalized);
      case 'heatmap':
        return this.getHeatmapColor(normalized);
      case 'grayscale':
        return this.getGrayscaleColor(normalized);
      case 'ocean':
        return this.getOceanColor(normalized);
      default:
        return this.getDesertColor(normalized);
    }
  }

  private getDesertColor(normalized: number): ColorRGB {
    const r = Math.floor(210 + normalized * 45);
    const g = Math.floor(180 + normalized * 20);
    const b = Math.floor(130 - normalized * 50);
    return { r, g, b };
  }

  private getHeatmapColor(normalized: number): ColorRGB {
    if (normalized < 0.25) {
      const t = normalized / 0.25;
      return { r: 0, g: 0, b: Math.floor(128 + t * 127) };
    } else if (normalized < 0.5) {
      const t = (normalized - 0.25) / 0.25;
      return { r: 0, g: Math.floor(t * 255), b: Math.floor(255 - t * 255) };
    } else if (normalized < 0.75) {
      const t = (normalized - 0.5) / 0.25;
      return { r: Math.floor(t * 255), g: 255, b: 0 };
    } else {
      const t = (normalized - 0.75) / 0.25;
      return { r: 255, g: Math.floor(255 - t * 128), b: 0 };
    }
  }

  private getGrayscaleColor(normalized: number): ColorRGB {
    const value = Math.floor(normalized * 255);
    return { r: value, g: value, b: value };
  }

  private getOceanColor(normalized: number): ColorRGB {
    if (normalized < 0.3) {
      const t = normalized / 0.3;
      return { r: Math.floor(t * 30), g: Math.floor(100 + t * 50), b: Math.floor(180 + t * 75) };
    } else if (normalized < 0.5) {
      const t = (normalized - 0.3) / 0.2;
      return { r: Math.floor(30 + t * 150), g: Math.floor(150 + t * 50), b: Math.floor(255 - t * 50) };
    } else {
      const t = (normalized - 0.5) / 0.5;
      return { r: Math.floor(180 + t * 60), g: Math.floor(200 - t * 50), b: Math.floor(100 - t * 50) };
    }
  }

  private renderCell(imageData: ImageData, x: number, y: number, color: ColorRGB): void {
    const { cellSize, noiseLevel } = this.options;
    const startX = x * cellSize;
    const startY = y * cellSize;

    for (let py = 0; py < cellSize; py++) {
      for (let px = 0; px < cellSize; px++) {
        const pixelIndex = ((startY + py) * imageData.width + (startX + px)) * 4;
        const noise = (Math.random() - 0.5) * noiseLevel * 30;

        imageData.data[pixelIndex] = Math.min(255, Math.max(0, Math.floor(color.r + noise)));
        imageData.data[pixelIndex + 1] = Math.min(255, Math.max(0, Math.floor(color.g + noise)));
        imageData.data[pixelIndex + 2] = Math.min(255, Math.max(0, Math.floor(color.b + noise)));
        imageData.data[pixelIndex + 3] = 255;
      }
    }
  }

  private renderGrid(width: number, height: number): void {
    const { cellSize } = this.options;
    this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
    this.ctx.lineWidth = 0.5;

    for (let x = 0; x <= width; x++) {
      this.ctx.beginPath();
      this.ctx.moveTo(x * cellSize, 0);
      this.ctx.lineTo(x * cellSize, height * cellSize);
      this.ctx.stroke();
    }

    for (let y = 0; y <= height; y++) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y * cellSize);
      this.ctx.lineTo(width * cellSize, y * cellSize);
      this.ctx.stroke();
    }
  }

  renderContours(terrain: TerrainMatrix, levels: number = 5): void {
    const width = terrain.getWidth();
    const height = terrain.getHeight();
    const stats = this.calculateHeightStats(terrain);

    this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    this.ctx.lineWidth = 1;

    for (let i = 1; i < levels; i++) {
      const level = stats.min + (stats.range * i) / levels;

      for (let y = 0; y < height - 1; y++) {
        for (let x = 0; x < width - 1; x++) {
          this.drawContourLine(x, y, level, terrain);
        }
      }
    }
  }

  private drawContourLine(x: number, y: number, level: number, terrain: TerrainMatrix): void {
    const { cellSize } = this.options;
    const tl = terrain.get(x, y);
    const tr = terrain.get(x + 1, y);
    const bl = terrain.get(x, y + 1);
    const br = terrain.get(x + 1, y + 1);

    const points: [number, number][] = [];

    if ((tl - level) * (tr - level) < 0) {
      const t = (level - tl) / (tr - tl);
      points.push([x + t, y]);
    }

    if ((tl - level) * (bl - level) < 0) {
      const t = (level - tl) / (bl - tl);
      points.push([x, y + t]);
    }

    if ((tr - level) * (br - level) < 0) {
      const t = (level - tr) / (br - tr);
      points.push([x + 1, y + t]);
    }

    if ((bl - level) * (br - level) < 0) {
      const t = (level - bl) / (br - bl);
      points.push([x + t, y + 1]);
    }

    if (points.length >= 2) {
      this.ctx.beginPath();
      this.ctx.moveTo(points[0][0] * cellSize, points[0][1] * cellSize);
      for (let i = 1; i < points.length; i++) {
        this.ctx.lineTo(points[i][0] * cellSize, points[i][1] * cellSize);
      }
      this.ctx.stroke();
    }
  }

  render3D(terrain: TerrainMatrix, scale: number = 20): void {
    const width = terrain.getWidth();
    const height = terrain.getHeight();
    const stats = this.calculateHeightStats(terrain);

    this.canvas.width = (width + height) * this.options.cellSize;
    this.canvas.height = (height + width / 2 + stats.max * scale) * this.options.cellSize;

    const offsetX = height * this.options.cellSize * 0.5;
    const offsetY = stats.max * scale * this.options.cellSize * 0.5;

    for (let y = height - 1; y >= 0; y--) {
      for (let x = 0; x < width; x++) {
        const value = terrain.get(x, y);
        const normalized = (value - stats.min) / stats.range;
        const color = this.getDesertColor(normalized);

        const screenX = offsetX + (x - y) * this.options.cellSize * 0.5;
        const screenY = offsetY + (x + y) * this.options.cellSize * 0.25 - value * scale * this.options.cellSize * 0.1;

        this.ctx.fillStyle = `rgb(${Math.floor(color.r * 0.9)}, ${Math.floor(color.g * 0.9)}, ${Math.floor(color.b * 0.9)})`;
        this.ctx.fillRect(screenX, screenY, this.options.cellSize * 0.5, this.options.cellSize * 0.25);

        const shade = 1 - normalized * 0.3;
        this.ctx.fillStyle = `rgb(${Math.floor(color.r * shade)}, ${Math.floor(color.g * shade)}, ${Math.floor(color.b * shade)})`;
        this.ctx.fillRect(screenX, screenY + this.options.cellSize * 0.25, this.options.cellSize * 0.5, this.options.cellSize * 0.1);
      }
    }
  }

  static createColorPalette(): Record<ColorScheme, string[]> {
    return {
      desert: ['#C4A35A', '#D4B36A', '#E4C37A', '#F4D38A', '#FFE39A'],
      heatmap: ['#0000FF', '#00FFFF', '#00FF00', '#FFFF00', '#FF0000'],
      grayscale: ['#333333', '#666666', '#999999', '#CCCCCC', '#FFFFFF'],
      ocean: ['#003366', '#0066CC', '#3399FF', '#66CCFF', '#99FFFF']
    };
  }
}
