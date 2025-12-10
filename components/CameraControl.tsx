
import React from 'react';
import { Camera, Sun, Focus, Aperture, Video, Thermometer, Eye, Zap, Copy, Save } from 'lucide-react';
import { PayloadData } from '../types';

interface CameraControlProps {
  payload: PayloadData;
  droneId?: string;
  onUpdate: (update: Partial<PayloadData>) => void;
  onSyncSwarm?: () => void;
  className?: string;
  onClose?: () => void;
}

export const CameraControl: React.FC<CameraControlProps> = ({ payload, droneId, onUpdate, onSyncSwarm, className = '', onClose }) => {
  
  // Histogram simulation
  const renderHistogram = () => {
      return (
          <div className="flex items-end gap-[2px] h-12 w-full mt-2 opacity-50">
              {Array.from({ length: 30 }).map((_, i) => (
                  <div 
                    key={i} 
                    className="flex-1 bg-white rounded-t-sm" 
                    style={{ height: `${Math.random() * 100}%` }}
                  ></div>
              ))}
          </div>
      );
  };

  return (
    <div className={`w-72 bg-slate-900/95 backdrop-blur border border-slate-700 rounded-xl p-4 shadow-2xl animate-in slide-in-from-right-4 ${className}`}>
        
        <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
            <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Camera className="w-4 h-4 text-cyan-400" />
                    相机控制 (CAMERA)
                </h3>
                {droneId && <div className="text-[10px] text-cyan-500 font-mono mt-0.5">TARGET: UAV-{droneId}</div>}
            </div>
            {onClose && (
                <button onClick={onClose} className="text-slate-500 hover:text-white text-xs">Close</button>
            )}
        </div>

        {/* Input Source Selection */}
        <div className="mb-6">
            <div className="text-[10px] font-bold text-slate-500 uppercase mb-2">输入源 (INPUT SOURCE)</div>
            <div className="grid grid-cols-3 gap-2">
                <button 
                    onClick={() => onUpdate({ cameraInput: 'RGB', sensorMode: 'STD' })}
                    className={`flex flex-col items-center justify-center p-2 rounded border transition-all ${payload.cameraInput === 'RGB' ? 'bg-cyan-900/40 border-cyan-500 text-cyan-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                >
                    <Eye className="w-4 h-4 mb-1" />
                    <span className="text-[9px] font-mono">RGB</span>
                </button>
                <button 
                    onClick={() => onUpdate({ cameraInput: 'THERMAL', sensorMode: 'THERMAL' })}
                    className={`flex flex-col items-center justify-center p-2 rounded border transition-all ${payload.cameraInput === 'THERMAL' ? 'bg-orange-900/40 border-orange-500 text-orange-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                >
                    <Thermometer className="w-4 h-4 mb-1" />
                    <span className="text-[9px] font-mono">THERMAL</span>
                </button>
                <button 
                    onClick={() => onUpdate({ cameraInput: 'IR', sensorMode: 'NVG' })}
                    className={`flex flex-col items-center justify-center p-2 rounded border transition-all ${payload.cameraInput === 'IR' ? 'bg-emerald-900/40 border-emerald-500 text-emerald-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
                >
                    <Zap className="w-4 h-4 mb-1" />
                    <span className="text-[9px] font-mono">IR/NVG</span>
                </button>
            </div>
        </div>

        {/* Exposure Control */}
        <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
                <div className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                    <Sun className="w-3 h-3" /> 曝光 (EXPOSURE)
                </div>
                <div className="flex items-center gap-2">
                    <div className={`text-xs font-mono px-2 py-0.5 rounded transition-colors ${payload.exposureMode === 'MANUAL' ? 'text-yellow-400 bg-yellow-900/20 border border-yellow-500/30' : 'text-slate-400 bg-slate-800'}`}>
                        {payload.exposure > 0 ? '+' : ''}{payload.exposure.toFixed(1)} EV
                    </div>
                    <button 
                        onClick={() => onUpdate({ exposureMode: payload.exposureMode === 'AUTO' ? 'MANUAL' : 'AUTO' })}
                        className={`text-[9px] font-bold px-2 py-0.5 rounded border transition-all ${
                            payload.exposureMode === 'AUTO' 
                            ? 'bg-emerald-900/30 text-emerald-400 border-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.2)]' 
                            : 'bg-yellow-900/30 text-yellow-400 border-yellow-500/30 shadow-[0_0_10px_rgba(234,179,8,0.2)]'
                        }`}
                    >
                        {payload.exposureMode}
                    </button>
                </div>
            </div>
            
            <div className="relative">
                <input 
                    type="range" min="-3" max="3" step="0.1"
                    value={payload.exposure}
                    disabled={payload.exposureMode === 'AUTO'}
                    onChange={(e) => onUpdate({ exposure: parseFloat(e.target.value) })}
                    className={`w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer transition-all duration-300 ${
                        payload.exposureMode === 'AUTO' 
                        ? 'opacity-30 cursor-not-allowed' 
                        : 'opacity-100 accent-yellow-500 hover:accent-yellow-400'
                    }`}
                />
                
                {/* Overlay Feedback Text for AUTO mode */}
                {payload.exposureMode === 'AUTO' && (
                    <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center pointer-events-none">
                        <span className="text-[10px] text-emerald-500 font-bold bg-slate-900/80 px-2 rounded animate-pulse">
                            AUTO ADJUSTING
                        </span>
                    </div>
                )}
            </div>
            
            <div className="flex justify-between text-[9px] text-slate-500 mt-1 font-mono">
                <span>-3.0</span>
                <span>{payload.exposureMode === 'AUTO' ? 'AE ENABLED' : 'MANUAL COMP'}</span>
                <span>+3.0</span>
            </div>

            {renderHistogram()}
        </div>

        {/* Focus Control */}
        <div className="mb-6">
            <div className="flex justify-between items-center mb-2">
                <div className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                    <Focus className="w-3 h-3" /> 对焦 (FOCUS)
                </div>
                <button 
                    onClick={() => onUpdate({ focusMode: payload.focusMode === 'AUTO' ? 'MANUAL' : 'AUTO' })}
                    className={`text-[9px] font-bold px-2 py-0.5 rounded border transition-colors ${payload.focusMode === 'AUTO' ? 'bg-emerald-900/30 text-emerald-400 border-emerald-500/30' : 'bg-slate-800 text-slate-400 border-slate-600'}`}
                >
                    {payload.focusMode}
                </button>
            </div>
            
            <div className="flex items-center gap-3">
                <span className="text-[9px] text-slate-500">MACRO</span>
                <input 
                    type="range" min="0" max="1" step="0.01"
                    value={payload.focus}
                    disabled={payload.focusMode === 'AUTO'}
                    onChange={(e) => onUpdate({ focus: parseFloat(e.target.value) })}
                    className={`flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer ${payload.focusMode === 'AUTO' ? 'opacity-50' : 'accent-cyan-500'}`}
                />
                <span className="text-[9px] text-slate-500">INF</span>
            </div>
        </div>

        <div className="flex gap-2 border-t border-slate-800 pt-4">
            <button 
                onClick={() => alert("Preset Saved!")}
                className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 hover:text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all"
            >
                <Save className="w-3 h-3" /> 保存预设 (SAVE)
            </button>
            {onSyncSwarm && (
                <button 
                    onClick={onSyncSwarm}
                    className="flex-1 py-2 bg-indigo-900/30 hover:bg-indigo-900/50 border border-indigo-500/50 text-indigo-300 hover:text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all"
                >
                    <Copy className="w-3 h-3" /> 全员同步 (SYNC)
                </button>
            )}
        </div>

    </div>
  );
};
