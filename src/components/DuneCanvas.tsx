import React, { useRef, useEffect } from 'react';

interface DuneCanvasProps {
  terrainData: number[][];
  width: number;
  height: number;
  cellSize: number;
}

export const DuneCanvas: React.FC<DuneCanvasProps> = ({
  terrainData,
  width,
  height,
  cellSize
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = width * cellSize;
    canvas.height = height * cellSize;

    renderTerrain(ctx, terrainData);
  }, [terrainData, width, height, cellSize]);

  const renderTerrain = (ctx: CanvasRenderingContext2D, data: number[][]) => {
    let maxHeight = 0;
    let minHeight = Infinity;
    
    for (let y = 0; y < data.length; y++) {
      for (let x = 0; x < data[y].length; x++) {
        maxHeight = Math.max(maxHeight, data[y][x]);
        minHeight = Math.min(minHeight, data[y][x]);
      }
    }
    
    const heightRange = maxHeight - minHeight || 1;

    for (let y = 0; y < data.length; y++) {
      for (let x = 0; x < data[y].length; x++) {
        const height = data[y][x];
        const normalizedHeight = (height - minHeight) / heightRange;
        
        const color = getTerrainColor(normalizedHeight, x, y);
        
        ctx.fillStyle = color;
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      }
    }
    
    addNoise(ctx, data, cellSize);
  };

  const getTerrainColor = (normalizedHeight: number, x: number, y: number): string => {
    const colors = [
      { h: 0.0, r: 245, g: 230, b: 200 },
      { h: 0.3, r: 232, g: 192, b: 125 },
      { h: 0.6, r: 200, g: 160, b: 100 },
      { h: 1.0, r: 139, g: 105, b: 20 },
    ];
    
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < colors.length - 1; i++) {
      if (normalizedHeight >= colors[i].h && normalizedHeight <= colors[i + 1].h) {
        const t = (normalizedHeight - colors[i].h) / (colors[i + 1].h - colors[i].h);
        r = Math.floor(colors[i].r + t * (colors[i + 1].r - colors[i].r));
        g = Math.floor(colors[i].g + t * (colors[i + 1].g - colors[i].g));
        b = Math.floor(colors[i].b + t * (colors[i + 1].b - colors[i].b));
        break;
      }
    }
    
    if (r === 0 && g === 0 && b === 0) {
      r = colors[colors.length - 1].r;
      g = colors[colors.length - 1].g;
      b = colors[colors.length - 1].b;
    }
    
    const noise = (Math.sin(x * 0.5) * Math.cos(y * 0.3) + 1) * 5;
    r = Math.min(255, Math.max(0, Math.floor(r + noise)));
    g = Math.min(255, Math.max(0, Math.floor(g + noise)));
    b = Math.min(255, Math.max(0, Math.floor(b + noise)));
    
    return `rgb(${r}, ${g}, ${b})`;
  };

  const addNoise = (ctx: CanvasRenderingContext2D, data: number[][], cellSize: number) => {
    const imageData = ctx.getImageData(0, 0, width * cellSize, height * cellSize);
    const pixels = imageData.data;
    
    for (let i = 0; i < pixels.length; i += 4) {
      const noise = (Math.random() - 0.5) * 15;
      pixels[i] = Math.min(255, Math.max(0, pixels[i] + noise));
      pixels[i + 1] = Math.min(255, Math.max(0, pixels[i + 1] + noise));
      pixels[i + 2] = Math.min(255, Math.max(0, pixels[i + 2] + noise));
    }
    
    ctx.putImageData(imageData, 0, 0);
  };

  return (
    <canvas
      ref={canvasRef}
      className="border-2 border-amber-900 rounded-lg shadow-2xl"
      style={{ background: 'linear-gradient(to bottom, #87CEEB 0%, #E8C07D 100%)' }}
    />
  );
};
