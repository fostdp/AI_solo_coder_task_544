export interface EnvironmentParams {
  windDirection: number;
  windSpeed: number;
  sandAmount: number;
  erosionRate: number;
  depositionRate: number;
}

export interface TerrainSnapshot {
  id?: number;
  name: string;
  params: EnvironmentParams;
  terrainData: number[][];
  simulationTime: number;
  createdAt?: string;
}

export interface SimulationState {
  isRunning: boolean;
  simulationTime: number;
  params: EnvironmentParams;
}
