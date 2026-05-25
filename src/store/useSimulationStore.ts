import { create } from 'zustand';
import { EnvironmentParams, TerrainSnapshot } from '../types';

interface SimulationStore {
  isRunning: boolean;
  simulationTime: number;
  params: EnvironmentParams;
  terrainData: number[][];
  snapshots: TerrainSnapshot[];
  
  setIsRunning: (running: boolean) => void;
  setSimulationTime: (time: number) => void;
  updateSimulationTime: (updater: (prev: number) => number) => void;
  setParams: (params: EnvironmentParams) => void;
  setTerrainData: (data: number[][]) => void;
  addSnapshot: (snapshot: TerrainSnapshot) => void;
  setSnapshots: (snapshots: TerrainSnapshot[]) => void;
  resetSimulation: () => void;
}

const defaultParams: EnvironmentParams = {
  windDirection: 0,
  windSpeed: 5,
  sandAmount: 50,
  erosionRate: 0.5,
  depositionRate: 0.5,
};

const createInitialTerrain = (width: number, height: number): number[][] => {
  const terrain: number[][] = [];
  for (let y = 0; y < height; y++) {
    terrain[y] = [];
    for (let x = 0; x < width; x++) {
      const noise = Math.random() * 0.5;
      terrain[y][x] = defaultParams.sandAmount / 50 + noise;
    }
  }
  
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) / 4;
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
      if (dist < radius) {
        const factor = 1 - dist / radius;
        terrain[y][x] += factor * defaultParams.sandAmount / 20;
      }
    }
  }
  
  return terrain;
};

export const useSimulationStore = create<SimulationStore>((set) => ({
  isRunning: false,
  simulationTime: 0,
  params: defaultParams,
  terrainData: createInitialTerrain(100, 80),
  snapshots: [],
  
  setIsRunning: (running) => set({ isRunning: running }),
  setSimulationTime: (time) => set({ simulationTime: time }),
  updateSimulationTime: (updater) => set((state) => ({ simulationTime: updater(state.simulationTime) })),
  setParams: (params) => set({ params }),
  setTerrainData: (data) => set({ terrainData: data }),
  addSnapshot: (snapshot) => set((state) => ({
    snapshots: [...state.snapshots, snapshot]
  })),
  setSnapshots: (snapshots) => set({ snapshots }),
  resetSimulation: () => set({
    isRunning: false,
    simulationTime: 0,
    terrainData: createInitialTerrain(100, 80)
  })
}));
