import React from 'react';
import { Wind, Mountain, Zap, RefreshCw, Play, Pause, Save, FolderOpen } from 'lucide-react';
import { EnvironmentParams } from '../types';

interface ControlPanelProps {
  params: EnvironmentParams;
  isRunning: boolean;
  simulationTime: number;
  onParamsChange: (params: EnvironmentParams) => void;
  onTogglePlay: () => void;
  onReset: () => void;
  onSaveSnapshot: () => void;
  onLoadSnapshot: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  params,
  isRunning,
  simulationTime,
  onParamsChange,
  onTogglePlay,
  onReset,
  onSaveSnapshot,
  onLoadSnapshot
}) => {
  const handleParamChange = (key: keyof EnvironmentParams, value: number) => {
    onParamsChange({ ...params, [key]: value });
  };

  return (
    <div className="w-80 bg-gradient-to-b from-amber-50 to-amber-100 p-6 border-r-2 border-amber-200 h-full overflow-y-auto">
      <h2 className="text-2xl font-bold text-amber-900 mb-6 flex items-center gap-2">
        <Mountain className="w-8 h-8" />
        沙丘演化模拟
      </h2>

      <div className="bg-white rounded-xl p-4 mb-6 shadow-md">
        <h3 className="text-sm font-semibold text-amber-800 mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4" />
          模拟状态
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center p-2 bg-amber-50 rounded-lg">
            <div className="text-2xl font-bold text-amber-700">
              {simulationTime.toFixed(1)}
            </div>
            <div className="text-xs text-amber-600">模拟时间</div>
          </div>
          <div className="text-center p-2 bg-amber-50 rounded-lg">
            <div className={`text-2xl font-bold ${isRunning ? 'text-green-600' : 'text-gray-500'}`}>
              {isRunning ? '运行中' : '已暂停'}
            </div>
            <div className="text-xs text-amber-600">状态</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 mb-6 shadow-md">
        <h3 className="text-sm font-semibold text-amber-800 mb-4 flex items-center gap-2">
          <Wind className="w-4 h-4" />
          风向控制
        </h3>
        <div className="flex justify-center mb-4">
          <div className="relative w-32 h-32">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <circle cx="50" cy="50" r="45" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
              
              <text x="50" y="15" textAnchor="middle" className="text-xs fill-amber-700 font-bold">北</text>
              <text x="88" y="53" textAnchor="middle" className="text-xs fill-amber-700 font-bold">东</text>
              <text x="50" y="95" textAnchor="middle" className="text-xs fill-amber-700 font-bold">南</text>
              <text x="12" y="53" textAnchor="middle" className="text-xs fill-amber-700 font-bold">西</text>
              
              <g transform={`rotate(${params.windDirection}, 50, 50)`}>
                <line x1="50" y1="70" x2="50" y2="30" stroke="#dc2626" strokeWidth="3" />
                <polygon points="50,20 43,35 57,35" fill="#dc2626" />
              </g>
              
              <circle cx="50" cy="50" r="6" fill="#92400e" />
            </svg>
          </div>
        </div>
        <div className="text-center text-lg font-semibold text-amber-800 mb-2">
          {params.windDirection.toFixed(0)}°
        </div>
        <input
          type="range"
          min="0"
          max="360"
          value={params.windDirection}
          onChange={(e) => handleParamChange('windDirection', Number(e.target.value))}
          className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
        />
        <div className="flex justify-between text-xs text-amber-600 mt-1">
          <span>0°</span>
          <span>360°</span>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 mb-6 shadow-md space-y-5">
        <h3 className="text-sm font-semibold text-amber-800 mb-4">环境参数</h3>
        
        <div>
          <div className="flex justify-between mb-1">
            <label className="text-sm text-amber-700">风速</label>
            <span className="text-sm font-semibold text-amber-900">{params.windSpeed.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            step="0.1"
            value={params.windSpeed}
            onChange={(e) => handleParamChange('windSpeed', Number(e.target.value))}
            className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
          />
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <label className="text-sm text-amber-700">沙量</label>
            <span className="text-sm font-semibold text-amber-900">{params.sandAmount.toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="10"
            max="100"
            value={params.sandAmount}
            onChange={(e) => handleParamChange('sandAmount', Number(e.target.value))}
            className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
          />
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <label className="text-sm text-amber-700">侵蚀率</label>
            <span className="text-sm font-semibold text-amber-900">{params.erosionRate.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.01"
            value={params.erosionRate}
            onChange={(e) => handleParamChange('erosionRate', Number(e.target.value))}
            className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
          />
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <label className="text-sm text-amber-700">沉积率</label>
            <span className="text-sm font-semibold text-amber-900">{params.depositionRate.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.01"
            value={params.depositionRate}
            onChange={(e) => handleParamChange('depositionRate', Number(e.target.value))}
            className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
          />
        </div>
      </div>

      <div className="space-y-3">
        <button
          onClick={onTogglePlay}
          className={`w-full py-3 px-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all transform hover:scale-105 ${
            isRunning
              ? 'bg-red-500 hover:bg-red-600 text-white'
              : 'bg-green-500 hover:bg-green-600 text-white'
          }`}
        >
          {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          {isRunning ? '暂停模拟' : '开始模拟'}
        </button>

        <button
          onClick={onReset}
          className="w-full py-3 px-4 rounded-xl font-semibold bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center gap-2 transition-all transform hover:scale-105"
        >
          <RefreshCw className="w-5 h-5" />
          重置模拟
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onSaveSnapshot}
            className="py-3 px-4 rounded-xl font-semibold bg-blue-500 hover:bg-blue-600 text-white flex items-center justify-center gap-1 transition-all transform hover:scale-105"
          >
            <Save className="w-4 h-4" />
            保存
          </button>
          <button
            onClick={onLoadSnapshot}
            className="py-3 px-4 rounded-xl font-semibold bg-purple-500 hover:bg-purple-600 text-white flex items-center justify-center gap-1 transition-all transform hover:scale-105"
          >
            <FolderOpen className="w-4 h-4" />
            加载
          </button>
        </div>
      </div>

      <div className="mt-6 p-3 bg-amber-50 rounded-lg border border-amber-200">
        <h4 className="text-xs font-semibold text-amber-800 mb-2">沙丘形态提示</h4>
        <ul className="text-xs text-amber-700 space-y-1">
          <li>• 单向风 + 高风速: 新月形沙丘</li>
          <li>• 双向风 + 中等风速: 线形沙丘</li>
          <li>• 多向风 + 低风速: 星形沙丘</li>
        </ul>
      </div>
    </div>
  );
};
