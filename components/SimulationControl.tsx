
import React from 'react';
import { Wind, Clock, FastForward, Zap, AlertTriangle, Play, Pause, Thermometer, CloudRain, RadioReceiver, BatteryCharging } from 'lucide-react';
import { SimEnvironment } from '../types';

interface SimulationControlProps {
  isOpen: boolean;
  onClose: () => void;
  config: SimEnvironment;
  onUpdate: (cfg: SimEnvironment) => void;
}

export const SimulationControl: React.FC<SimulationControlProps> = ({ isOpen, onClose, config, onUpdate }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed top-16 right-4 lg:right-20 z-[80] w-72 bg-slate-950/95 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl p-4 animate-in slide-in-from-right-10 fade-in duration-300">
        <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-2">
            <h3 className="text-sm font-black text-white flex items-center gap-2 uppercase">
                <CloudRain className="w-4 h-4 text-cyan-400" /> 环境仿真 (Environment)
            </h3>
            <button onClick={onClose} className="text-slate-500 hover:text-white text-xs">隐藏</button>
        </div>

        <div className="space-y-4">
            {/* Real Sensors Toggle */}
            <div className="bg-emerald-900/20 border border-emerald-500/30 p-3 rounded-lg flex items-center justify-between transition-colors hover:bg-emerald-900/30">
                <div className="flex items-center gap-2">
                    <RadioReceiver className={`w-4 h-4 ${config.useRealSensors ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
                    <div>
                        <div className={`text-xs font-bold ${config.useRealSensors ? 'text-emerald-400' : 'text-slate-400'}`}>
                            真实气象站接入
                        </div>
                        <div className="text-[9px] text-slate-500 font-mono">Ultrasonic Anemometer</div>
                    </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                        type="checkbox" 
                        checked={config.useRealSensors} 
                        onChange={(e) => onUpdate({ ...config, useRealSensors: e.target.checked })} 
                        className="sr-only peer" 
                    />
                    <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
            </div>

            {/* Physics Speed */}
            <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase mb-2 flex items-center justify-between">
                    <span>物理时钟倍率 (Sim Speed)</span>
                    <span className="text-cyan-400 font-mono">{config.physicsSpeed}x</span>
                </div>
                <div className="flex gap-1 bg-slate-800 rounded p-1">
                    {[1, 2, 5, 10].map(speed => (
                        <button
                            key={speed}
                            onClick={() => onUpdate({ ...config, physicsSpeed: speed })}
                            className={`flex-1 text-xs py-1 rounded transition-colors ${config.physicsSpeed === speed ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'}`}
                        >
                            {speed}x
                        </button>
                    ))}
                </div>
            </div>

            {/* Battery Control */}
            <div className={`bg-slate-800/50 p-3 rounded border border-slate-700/50 transition-all duration-300`}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <BatteryCharging className={`w-4 h-4 ${config.infiniteBattery ? 'text-emerald-400' : 'text-slate-500'}`} />
                        <div>
                            <div className="text-[10px] font-bold text-slate-300">无限电量 (Infinite Power)</div>
                            <div className="text-[9px] text-slate-500">自动回充至 100%</div>
                        </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                            type="checkbox" 
                            checked={config.infiniteBattery} 
                            onChange={(e) => onUpdate({ ...config, infiniteBattery: e.target.checked })} 
                            className="sr-only peer" 
                        />
                        <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                </div>
            </div>

            {/* Wind Control */}
            <div className={`bg-slate-800/50 p-3 rounded border border-slate-700/50 transition-all duration-300 ${config.useRealSensors ? 'opacity-50 pointer-events-none grayscale' : 'opacity-100'}`}>
                <div className="text-[10px] text-slate-400 font-bold uppercase mb-2 flex items-center gap-2">
                    <Wind className="w-3 h-3" /> 手动风场设定 (Manual)
                </div>
                
                <div className="mb-2">
                    <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span>风速 (Speed)</span>
                        <span className="text-white font-mono">{config.windSpeed} m/s</span>
                    </div>
                    <input 
                        type="range" min="0" max="20" step="0.5"
                        value={config.windSpeed}
                        onChange={(e) => onUpdate({...config, windSpeed: parseFloat(e.target.value)})}
                        className="w-full h-1 bg-slate-700 rounded appearance-none cursor-pointer accent-cyan-500"
                    />
                </div>
                
                <div>
                    <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                        <span>风向 (Direction)</span>
                        <span className="text-white font-mono">{config.windDirection}°</span>
                    </div>
                    <input 
                        type="range" min="0" max="359"
                        value={config.windDirection}
                        onChange={(e) => onUpdate({...config, windDirection: parseInt(e.target.value)})}
                        className="w-full h-1 bg-slate-700 rounded appearance-none cursor-pointer accent-cyan-500"
                    />
                </div>
            </div>

            {/* Time of Day */}
            <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2"><Clock className="w-3 h-3" /> 时间 (Time of Day)</span>
                    <span className="text-amber-400 font-mono">{Math.floor(config.timeOfDay)}:{Math.floor((config.timeOfDay % 1) * 60).toString().padStart(2,'0')}</span>
                </div>
                <input 
                    type="range" min="0" max="24" step="0.1"
                    value={config.timeOfDay}
                    onChange={(e) => onUpdate({...config, timeOfDay: parseFloat(e.target.value)})}
                    className="w-full h-1 bg-slate-700 rounded appearance-none cursor-pointer accent-amber-500"
                />
            </div>

            {/* Fault Injection */}
            <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-3 h-3 text-red-500" /> 故障注入 (Fault Injection)
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <button 
                        onClick={() => onUpdate({...config, gpsGlitch: !config.gpsGlitch})}
                        className={`px-2 py-2 rounded text-[10px] font-bold border transition-all ${config.gpsGlitch ? 'bg-red-900/40 border-red-500 text-red-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-red-500/50'}`}
                    >
                        GPS 漂移
                    </button>
                    <button 
                        onClick={() => onUpdate({...config, magInterference: !config.magInterference})}
                        className={`px-2 py-2 rounded text-[10px] font-bold border transition-all ${config.magInterference ? 'bg-yellow-900/40 border-yellow-500 text-yellow-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-yellow-500/50'}`}
                    >
                        磁罗盘干扰
                    </button>
                    <button 
                        onClick={() => onUpdate({...config, lidarFailure: !config.lidarFailure})}
                        className={`px-2 py-2 rounded text-[10px] font-bold border transition-all ${config.lidarFailure ? 'bg-red-900/40 border-red-500 text-red-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-red-500/50'}`}
                    >
                        LIDAR 失效
                    </button>
                </div>
            </div>

        </div>
    </div>
  );
};
