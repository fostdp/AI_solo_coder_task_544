import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import { TerrainSnapshot } from '../types';

interface SnapshotDialogProps {
  isOpen: boolean;
  onClose: () => void;
  snapshots: TerrainSnapshot[];
  onLoadSnapshot: (snapshot: TerrainSnapshot) => void;
  onSaveSnapshot: (name: string) => void;
}

export const SnapshotDialog: React.FC<SnapshotDialogProps> = ({
  isOpen,
  onClose,
  snapshots,
  onLoadSnapshot,
  onSaveSnapshot
}) => {
  const [newSnapshotName, setNewSnapshotName] = useState('');
  const [mode, setMode] = useState<'save' | 'load'>('save');

  if (!isOpen) return null;

  const handleSave = () => {
    if (newSnapshotName.trim()) {
      onSaveSnapshot(newSnapshotName);
      setNewSnapshotName('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-96 max-h-[80vh] overflow-hidden">
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 p-4 flex justify-between items-center">
          <h3 className="text-xl font-bold text-white">
            {mode === 'save' ? '保存快照' : '加载快照'}
          </h3>
          <button
            onClick={onClose}
            className="text-white hover:text-amber-200 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-4 border-b border-amber-200">
          <div className="flex gap-2">
            <button
              onClick={() => setMode('save')}
              className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-all ${
                mode === 'save'
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
              }`}
            >
              <Save className="w-4 h-4 inline mr-1" />
              保存
            </button>
            <button
              onClick={() => setMode('load')}
              className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-all ${
                mode === 'load'
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
              }`}
            >
              加载
            </button>
          </div>
        </div>

        <div className="p-4">
          {mode === 'save' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-amber-800 mb-2">
                  快照名称
                </label>
                <input
                  type="text"
                  value={newSnapshotName}
                  onChange={(e) => setNewSnapshotName(e.target.value)}
                  placeholder="输入快照名称..."
                  className="w-full px-4 py-2 border-2 border-amber-200 rounded-lg focus:border-amber-500 focus:outline-none transition-colors"
                />
              </div>
              <button
                onClick={handleSave}
                disabled={!newSnapshotName.trim()}
                className="w-full py-3 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-all"
              >
                保存快照
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {snapshots.length === 0 ? (
                <div className="text-center py-8 text-amber-600">
                  暂无保存的快照
                </div>
              ) : (
                snapshots.map((snapshot, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      onLoadSnapshot(snapshot);
                      onClose();
                    }}
                    className="w-full p-3 bg-amber-50 hover:bg-amber-100 rounded-lg text-left transition-all border border-amber-200"
                  >
                    <div className="font-semibold text-amber-900">
                      {snapshot.name}
                    </div>
                    <div className="text-sm text-amber-700">
                      模拟时间: {snapshot.simulationTime.toFixed(1)} | 风向: {snapshot.params.windDirection}°
                    </div>
                    <div className="text-xs text-amber-600">
                      风速: {snapshot.params.windSpeed} | 沙量: {snapshot.params.sandAmount}%
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
