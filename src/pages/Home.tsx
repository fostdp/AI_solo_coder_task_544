import React, { useEffect, useRef, useState } from 'react';
import { ControlPanel } from '../components/ControlPanel';
import { SnapshotDialog } from '../components/SnapshotDialog';
import { DuneSimulatorCore, TerrainMatrix, BoundaryConfig, DEFAULT_BOUNDARY_CONFIG } from '../core';
import { TerrainRenderer } from '../renderer/TerrainRenderer';
import { SimulationMonitor, SandMetrics } from '../utils/SimulationMonitor';
import { useSimulationStore } from '../store/useSimulationStore';
import { TerrainSnapshot } from '../types';

const GRID_WIDTH = 100;
const GRID_HEIGHT = 80;
const CELL_SIZE = 6;

export const Home: React.FC = () => {
  const {
    isRunning,
    simulationTime,
    params,
    terrainData,
    snapshots,
    setIsRunning,
    setSimulationTime,
    updateSimulationTime,
    setParams,
    setTerrainData,
    addSnapshot,
    setSnapshots,
    resetSimulation
  } = useSimulationStore();

  const [showSnapshotDialog, setShowSnapshotDialog] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [show3DView, setShow3DView] = useState(false);
  const [showMonitor, setShowMonitor] = useState(false);
  const [boundaryMode, setBoundaryMode] = useState<'periodic' | 'reflective' | 'conservative'>('conservative');
  const [monitorData, setMonitorData] = useState<{
    fps: number;
    avgStepTime: number;
    totalSand: number;
    boundaryRatio: number;
    isStable: boolean;
  }>({
    fps: 0,
    avgStepTime: 0,
    totalSand: 0,
    boundaryRatio: 0,
    isStable: true
  });
  
  const simulatorRef = useRef<DuneSimulatorCore | null>(null);
  const rendererRef = useRef<TerrainRenderer | null>(null);
  const monitorRef = useRef<SimulationMonitor | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (canvasRef.current) {
      rendererRef.current = new TerrainRenderer(canvasRef.current, {
        cellSize: CELL_SIZE,
        colorScheme: 'desert',
        showGrid: false,
        noiseLevel: 0.3
      });
    }
  }, []);

  useEffect(() => {
    monitorRef.current = new SimulationMonitor({
      enabled: true,
      historySize: 100,
      sampleInterval: 10,
      logToConsole: false,
      trackFPS: true
    });
  }, []);

  useEffect(() => {
    simulatorRef.current = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, params, {
      mode: boundaryMode
    });
    setTerrainData(simulatorRef.current.getTerrainArray());
  }, []);

  useEffect(() => {
    if (simulatorRef.current) {
      simulatorRef.current.setBoundaryConfig({ mode: boundaryMode });
    }
  }, [boundaryMode]);

  useEffect(() => {
    if (simulatorRef.current) {
      simulatorRef.current.setParams(params);
    }
  }, [params]);

  useEffect(() => {
    fetchSnapshots();
  }, []);

  const fetchSnapshots = async () => {
    try {
      const response = await fetch('/api/snapshots?pageSize=50');
      const data = await response.json();
      if (data.success) {
        setSnapshots(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch snapshots:', error);
    }
  };

  useEffect(() => {
    if (isRunning) {
      const simulate = () => {
        if (simulatorRef.current && rendererRef.current && monitorRef.current) {
          const stepStartTime = monitorRef.current.startStep();
          
          simulatorRef.current.step();
          const terrainMatrix = simulatorRef.current.getTerrain();
          rendererRef.current.render(terrainMatrix);
          setTerrainData(simulatorRef.current.getTerrainArray());
          updateSimulationTime(prev => prev + 0.1);
          
          monitorRef.current.endStep(stepStartTime);
          
          const sandMetrics: SandMetrics = {
            totalSand: simulatorRef.current.getTotalSand(),
            averageHeight: simulatorRef.current.getAverageHeight(),
            maxHeight: simulatorRef.current.getMaxHeight(),
            boundaryRatio: simulatorRef.current.getBoundarySandRatio(),
            boundaryBuffer: simulatorRef.current.getBoundaryBufferStats()
          };
          monitorRef.current.recordSandMetrics(sandMetrics);
          
          const perfMetrics = monitorRef.current.getPerformanceMetrics();
          const stability = monitorRef.current.checkStability();
          setMonitorData({
            fps: perfMetrics.fps,
            avgStepTime: perfMetrics.avgStepTime,
            totalSand: sandMetrics.totalSand,
            boundaryRatio: sandMetrics.boundaryRatio,
            isStable: stability.isStable
          });
        }
        animationFrameRef.current = requestAnimationFrame(simulate);
      };

      animationFrameRef.current = requestAnimationFrame(simulate);
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isRunning, setTerrainData, updateSimulationTime]);

  useEffect(() => {
    if (rendererRef.current && terrainData.length > 0) {
      const matrix = TerrainMatrix.fromArray(terrainData);
      if (show3DView) {
        rendererRef.current.render3D(matrix, 15);
      } else {
        rendererRef.current.render(matrix);
      }
    }
  }, [terrainData, show3DView]);

  const handleTogglePlay = () => {
    setIsRunning(!isRunning);
  };

  const handleReset = () => {
    resetSimulation();
    simulatorRef.current = new DuneSimulatorCore(GRID_WIDTH, GRID_HEIGHT, params);
    if (simulatorRef.current) {
      setTerrainData(simulatorRef.current.getTerrainArray());
    }
  };

  const handleSaveSnapshot = async (name: string) => {
    setSaveStatus('正在保存...');
    const startTime = Date.now();
    
    const snapshot: TerrainSnapshot = {
      name,
      params,
      terrainData,
      simulationTime
    };

    try {
      const response = await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot)
      });
      const data = await response.json();
      if (data.success) {
        const elapsed = Date.now() - startTime;
        const compression = data.data.compression;
        setSaveStatus(`保存成功 (${elapsed}ms, 压缩 ${compression.ratio})`);
        addSnapshot(snapshot);
        setTimeout(() => setSaveStatus(''), 3000);
      }
    } catch (error) {
      console.error('Failed to save snapshot:', error);
      setSaveStatus('保存失败，请重试');
      setTimeout(() => setSaveStatus(''), 3000);
    }
  };

  const handleLoadSnapshot = async (snapshot: any) => {
    setSaveStatus('正在加载...');
    
    try {
      const response = await fetch(`/api/snapshots/${snapshot.id}`);
      const data = await response.json();
      
      if (data.success) {
        const fullSnapshot = data.data;
        setParams(fullSnapshot.params);
        setTerrainData(fullSnapshot.terrainData);
        setSimulationTime(fullSnapshot.simulationTime);
        
        if (simulatorRef.current) {
          simulatorRef.current.setTerrain(fullSnapshot.terrainData);
          simulatorRef.current.setParams(fullSnapshot.params);
        }
        
        if (rendererRef.current) {
          const matrix = TerrainMatrix.fromArray(fullSnapshot.terrainData);
          rendererRef.current.render(matrix);
        }
        
        setSaveStatus(`加载成功 ${fullSnapshot.isCompressed ? '(已解压)' : ''}`);
        setTimeout(() => setSaveStatus(''), 3000);
      }
    } catch (error) {
      console.error('Failed to load snapshot:', error);
      setSaveStatus('加载失败，请重试');
      setTimeout(() => setSaveStatus(''), 3000);
    }
  };

  const toggleGrid = () => {
    if (rendererRef.current) {
      const currentOptions = rendererRef.current.getOptions();
      rendererRef.current.setOptions({ showGrid: !currentOptions.showGrid });
    }
  };

  const changeColorScheme = () => {
    if (rendererRef.current) {
      const schemes = ['desert', 'heatmap', 'grayscale', 'ocean'] as const;
      const currentOptions = rendererRef.current.getOptions();
      const currentIndex = schemes.indexOf(currentOptions.colorScheme);
      const nextScheme = schemes[(currentIndex + 1) % schemes.length];
      rendererRef.current.setOptions({ colorScheme: nextScheme });
    }
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-sky-200 via-amber-100 to-amber-200">
      <ControlPanel
        params={params}
        isRunning={isRunning}
        simulationTime={simulationTime}
        onParamsChange={setParams}
        onTogglePlay={handleTogglePlay}
        onReset={handleReset}
        onSaveSnapshot={() => setShowSnapshotDialog(true)}
        onLoadSnapshot={() => setShowSnapshotDialog(true)}
      />

      <div className="flex-1 flex flex-col items-center justify-center p-8">
        {saveStatus && (
          <div className="mb-4 px-4 py-2 bg-amber-500 text-white rounded-lg shadow-lg animate-pulse">
            {saveStatus}
          </div>
        )}
        
        <div className="bg-white/50 backdrop-blur-sm p-6 rounded-2xl shadow-2xl">
          <canvas
            ref={canvasRef}
            className="border border-amber-300 rounded-lg"
          />
          <div className="mt-4 text-center space-y-2">
            <p className="text-amber-800 text-sm">
              观察沙丘随时间演化的过程 - 调整风向和风速来形成不同的沙丘形态
            </p>
            <p className="text-amber-600 text-xs">
              数据架构: 计算引擎 → 地形矩阵 → 渲染器 (单向数据流)
            </p>
            <div className="flex justify-center gap-2 mt-2 flex-wrap">
              <button
                onClick={() => setShow3DView(!show3DView)}
                className={`px-3 py-1 text-xs rounded-lg transition-all ${
                  show3DView 
                    ? 'bg-amber-600 text-white' 
                    : 'bg-amber-200 text-amber-800 hover:bg-amber-300'
                }`}
              >
                {show3DView ? '🔲 2D视图' : '🎲 3D视图'}
              </button>
              <button
                onClick={toggleGrid}
                className="px-3 py-1 text-xs bg-amber-200 text-amber-800 rounded-lg hover:bg-amber-300 transition-all"
              >
                切换网格
              </button>
              <button
                onClick={changeColorScheme}
                className="px-3 py-1 text-xs bg-amber-200 text-amber-800 rounded-lg hover:bg-amber-300 transition-all"
              >
                切换配色
              </button>
              <select
                value={boundaryMode}
                onChange={(e) => setBoundaryMode(e.target.value as any)}
                className="px-3 py-1 text-xs bg-amber-200 text-amber-800 rounded-lg hover:bg-amber-300 transition-all border-none outline-none"
              >
                <option value="periodic">周期边界</option>
                <option value="reflective">反射边界</option>
                <option value="conservative">保守边界</option>
              </select>
              <button
                onClick={() => setShowMonitor(!showMonitor)}
                className={`px-3 py-1 text-xs rounded-lg transition-all ${
                  showMonitor 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-blue-200 text-blue-800 hover:bg-blue-300'
                }`}
              >
                {showMonitor ? '📊 隐藏监控' : '📊 显示监控'}
              </button>
            </div>
            
            {showMonitor && (
              <div className="mt-4 p-3 bg-white/80 rounded-lg text-left text-xs">
                <h4 className="font-bold text-amber-800 mb-2">📊 实时监控面板</h4>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-gray-600">帧率: </span>
                    <span className="font-mono font-bold">{monitorData.fps.toFixed(0)} FPS</span>
                  </div>
                  <div>
                    <span className="text-gray-600">单步时间: </span>
                    <span className="font-mono font-bold">{monitorData.avgStepTime.toFixed(2)}ms</span>
                  </div>
                  <div>
                    <span className="text-gray-600">总沙量: </span>
                    <span className="font-mono font-bold">{monitorData.totalSand.toFixed(1)}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">边界沙占比: </span>
                    <span className="font-mono font-bold">{(monitorData.boundaryRatio * 100).toFixed(1)}%</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-600">系统稳定性: </span>
                    <span className={`font-mono font-bold ${monitorData.isStable ? 'text-green-600' : 'text-red-600'}`}>
                      {monitorData.isStable ? '✓ 稳定' : '⚠ 波动中'}
                    </span>
                  </div>
                </div>
                <div className="mt-2 text-gray-500 text-xs">
                  边界模式: <span className="font-semibold">{
                    boundaryMode === 'periodic' ? '周期环绕' : 
                    boundaryMode === 'reflective' ? '反射回流' : '保守分配'
                  }</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <SnapshotDialog
        isOpen={showSnapshotDialog}
        onClose={() => setShowSnapshotDialog(false)}
        snapshots={snapshots}
        onLoadSnapshot={handleLoadSnapshot}
        onSaveSnapshot={handleSaveSnapshot}
      />
    </div>
  );
};
