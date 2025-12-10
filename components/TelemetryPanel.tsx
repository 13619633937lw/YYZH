
import React, { useState, useEffect, useRef } from 'react';
import { 
  Battery, Signal, Navigation, Activity, Thermometer, 
  Clock, MapPin, Gauge, Box, Layers, X, ChevronsUp, ChevronsDown, Wind,
  Brain, Cpu, Zap, Server, Maximize2, Camera
} from 'lucide-react';
import { AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ComposedChart, CartesianGrid, Legend } from 'recharts';
import { TelemetryData, FlightMode, Drone, SwarmFormation, ConnectionStatus } from '../types';
import { droneSdk } from '../services/droneSdk';

interface TelemetryPanelProps {
  data: TelemetryData;
  allDrones: Drone[];
  selectedDroneId: string;
  onSelectDrone: (id: string) => void;
  history: TelemetryData[];
  flightMode: FlightMode;
  bdsStatus: 'LOCKED' | 'SEARCHING';
  swarmFormation: SwarmFormation;
  connectionStatus: ConnectionStatus;
  onClose: () => void;
}

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  data, allDrones, selectedDroneId, onSelectDrone, history, 
  flightMode, bdsStatus, swarmFormation, connectionStatus, onClose
}) => {
  const [activeTab, setActiveTab] = useState<'TELEMETRY' | 'COMPUTE'>('TELEMETRY');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  
  // Simulated Edge Metrics
  const [edgeMetrics, setEdgeMetrics] = useState({
      npuLoad: 45,
      cpuLoad: 30,
      ramUsage: 1.2,
      temp: 42,
      fps: 30
  });

  // Keep history of edge metrics for charts
  const [computeHistory, setComputeHistory] = useState<{timestamp: number, npu: number, cpu: number, temp: number}[]>([]);

  const selectedDrone = allDrones.find(d => d.id === selectedDroneId);
  const isAiControl = selectedDrone?.config?.flightAlgorithm === 'AI_ADAPTIVE';

  useEffect(() => {
      if (activeTab === 'COMPUTE') {
          const interval = setInterval(() => {
              const t = Date.now() / 1000;
              const newMetrics = {
                  npuLoad: Math.min(100, Math.max(0, 45 + Math.sin(t) * 20 + Math.random() * 10)),
                  cpuLoad: Math.min(100, Math.max(0, 35 + Math.cos(t * 0.7) * 15)),
                  ramUsage: 1.2 + Math.random() * 0.1,
                  temp: 45 + Math.sin(t * 0.1) * 5,
                  fps: 30 + Math.random() * 2
              };
              setEdgeMetrics(newMetrics);
              setComputeHistory(prev => {
                  const newHist = [...prev, { timestamp: Date.now(), npu: newMetrics.npuLoad, cpu: newMetrics.cpuLoad, temp: newMetrics.temp }];
                  return newHist.slice(-60); // Keep last 60 points
              });
          }, 500);
          return () => clearInterval(interval);
      }
  }, [activeTab]);

  const getBatteryColor = (level: number) => {
    if (level > 60) return 'text-emerald-400';
    if (level > 30) return 'text-yellow-400';
    return 'text-red-500';
  };

  const getModeConfig = (mode: FlightMode) => {
      switch (mode) {
          case FlightMode.MANUAL: return { icon: Navigation, label: '手动控制', color: 'text-slate-300', bg: 'bg-slate-800', border: 'border-slate-600' };
          case FlightMode.STABILIZED: return { icon: Activity, label: '增稳模式', color: 'text-blue-400', bg: 'bg-blue-900/30', border: 'border-blue-500/30' };
          case FlightMode.ALT_HOLD: return { icon: ChevronsUp, label: '定高模式', color: 'text-cyan-400', bg: 'bg-cyan-900/30', border: 'border-cyan-500/30' };
          case FlightMode.POS_HOLD: return { icon: MapPin, label: '定点悬停', color: 'text-emerald-400', bg: 'bg-emerald-900/30', border: 'border-emerald-500/30' };
          case FlightMode.AUTO_MISSION: return { icon: Layers, label: '自动任务', color: 'text-purple-400', bg: 'bg-purple-900/30', border: 'border-purple-500/30' };
          case FlightMode.RTL: return { icon: Navigation, label: '自动返航', color: 'text-red-400', bg: 'bg-red-900/30', border: 'border-red-500/30' };
          case FlightMode.LAND: return { icon: ChevronsDown, label: '自动降落', color: 'text-amber-400', bg: 'bg-amber-900/30', border: 'border-amber-500/30' };
          case FlightMode.TAKEOFF: return { icon: ChevronsUp, label: '自动起飞', color: 'text-emerald-400', bg: 'bg-emerald-900/30', border: 'border-emerald-500/30' };
          default: return { icon: Activity, label: mode, color: 'text-slate-200', bg: 'bg-slate-800', border: 'border-slate-700' };
      }
  };

  const modeConfig = getModeConfig(flightMode);
  const ModeIcon = modeConfig.icon;

  // Calculate C-Rate if capacity is known
  const cRate = selectedDrone?.config ? (data.current / (selectedDrone.config.batteryCapacity / 1000)) : 0;

  return (
    <div className="w-full sm:w-80 h-full bg-slate-900/90 border-r border-slate-800 flex flex-col backdrop-blur-md overflow-hidden shadow-2xl relative z-40">
      
      {/* Header / Drone Selector */}
      <div className="p-4 border-b border-slate-800 shrink-0 bg-slate-900/50">
        <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-500" />
                监测面板 (MONITOR)
            </h2>
            <button onClick={onClose} className="lg:hidden p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
            </button>
        </div>

        {/* Drone Selector */}
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar mb-2">
            {allDrones.map(drone => (
                <button
                    key={drone.id}
                    onClick={() => onSelectDrone(drone.id)}
                    className={`flex flex-col items-center p-2 rounded-lg border transition-all min-w-[60px] relative overflow-hidden group ${
                        selectedDroneId === drone.id 
                        ? 'bg-cyan-900/30 border-cyan-500 text-white shadow-[0_0_15px_rgba(34,211,238,0.2)]' 
                        : 'bg-slate-800/40 border-slate-700 text-slate-400 hover:bg-slate-700'
                    }`}
                >
                    <span className="text-xs font-black font-mono">{drone.id}</span>
                    <div className={`w-1.5 h-1.5 rounded-full mt-1 ${drone.role === 'LEADER' ? 'bg-amber-400' : 'bg-cyan-400'} ${selectedDroneId === drone.id ? 'animate-pulse' : ''}`}></div>
                    {/* Active highlight glow */}
                    {selectedDroneId === drone.id && <div className="absolute inset-0 bg-cyan-400/5 pointer-events-none"></div>}
                </button>
            ))}
        </div>

        {/* View Switcher */}
        <div className="flex gap-1 p-1 bg-slate-800/50 rounded-lg border border-slate-700">
            <button 
                onClick={() => setActiveTab('TELEMETRY')}
                className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-all flex items-center justify-center gap-1 ${activeTab === 'TELEMETRY' ? 'bg-slate-700 text-white shadow-md' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'}`}
            >
                <Activity className="w-3 h-3" /> 飞行遥测
            </button>
            <button 
                onClick={() => setActiveTab('COMPUTE')}
                className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-all flex items-center justify-center gap-1 ${activeTab === 'COMPUTE' ? 'bg-slate-700 text-cyan-400 shadow-md' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'}`}
            >
                <Brain className="w-3 h-3" /> 边缘计算
            </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        
        {activeTab === 'TELEMETRY' ? (
            <>
                {/* Flight Mode Card */}
                <div className={`p-4 rounded-xl border relative overflow-hidden group ${modeConfig.bg} ${modeConfig.border}`}>
                    <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                        <ModeIcon className="w-16 h-16" />
                    </div>
                    <div className="flex flex-col relative z-10">
                        <div className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">Current Mode</div>
                        <div className={`text-xl font-black tracking-wide ${modeConfig.color} flex items-center gap-2`}>
                            {modeConfig.label}
                        </div>
                    </div>
                    
                    <div className="mt-3 flex justify-between items-end relative z-10 border-t border-slate-700/30 pt-2">
                        <div className="flex flex-col">
                            <span className="text-[9px] text-slate-500 font-bold uppercase">Algorithm</span>
                            {isAiControl ? (
                                <span className="text-[10px] font-bold text-purple-400 flex items-center gap-1 mt-0.5">
                                    <Brain className="w-3 h-3" /> NEURAL ADAPTIVE
                                </span>
                            ) : (
                                <span className="text-[10px] font-mono font-bold text-slate-300 mt-0.5">PID CLASSIC</span>
                            )}
                        </div>
                        {isAiControl && <div className="w-2 h-2 rounded-full bg-purple-500 animate-pulse"></div>}
                    </div>
                </div>

                {/* Primary Metrics Grid */}
                <div className="grid grid-cols-3 gap-2">
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50 flex flex-col items-center justify-center hover:bg-slate-800/60 transition-colors group">
                        <Gauge className="w-5 h-5 text-cyan-400 mb-1 opacity-80 group-hover:opacity-100 transition-opacity" />
                        <span className="text-xl font-mono font-bold text-white tracking-tighter">{data.speed.toFixed(1)}</span>
                        <span className="text-[9px] text-slate-500 font-bold uppercase">m/s</span>
                    </div>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50 flex flex-col items-center justify-center hover:bg-slate-800/60 transition-colors group">
                        <ChevronsUp className="w-5 h-5 text-emerald-400 mb-1 opacity-80 group-hover:opacity-100 transition-opacity" />
                        <span className="text-xl font-mono font-bold text-white tracking-tighter">{data.altitude.toFixed(1)}</span>
                        <span className="text-[9px] text-slate-500 font-bold uppercase">Alt (m)</span>
                    </div>
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50 flex flex-col items-center justify-center hover:bg-slate-800/60 transition-colors group">
                        <Navigation className="w-5 h-5 text-amber-400 mb-1 opacity-80 group-hover:opacity-100 transition-opacity" style={{ transform: `rotate(${data.heading}deg)` }} />
                        <span className="text-xl font-mono font-bold text-white tracking-tighter">{data.heading.toFixed(0)}°</span>
                        <span className="text-[9px] text-slate-500 font-bold uppercase">Hdg</span>
                    </div>
                </div>

                {/* Attitude Data */}
                <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50">
                    <div className="text-[10px] text-slate-500 mb-2 uppercase font-bold flex items-center gap-2">
                        <Box className="w-3 h-3" /> 姿态数据 (Attitude)
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="bg-slate-900/50 rounded p-1">
                            <div className="text-[9px] text-slate-600 font-mono">ROLL</div>
                            <div className="text-xs font-mono font-bold text-slate-200">{data.roll.toFixed(1)}°</div>
                        </div>
                        <div className="bg-slate-900/50 rounded p-1">
                            <div className="text-[9px] text-slate-600 font-mono">PITCH</div>
                            <div className="text-xs font-mono font-bold text-slate-200">{data.pitch.toFixed(1)}°</div>
                        </div>
                        <div className="bg-slate-900/50 rounded p-1">
                            <div className="text-[9px] text-slate-600 font-mono">YAW</div>
                            <div className="text-xs font-mono font-bold text-slate-200">{data.yaw.toFixed(1)}°</div>
                        </div>
                    </div>
                </div>

                {/* Power & Signal Cards */}
                <div className="space-y-2">
                    {/* Battery Card */}
                    <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50 relative overflow-hidden">
                        <div className="flex items-center justify-between mb-2 relative z-10">
                            <div className="flex items-center gap-3">
                                <div className={`p-1.5 rounded-lg ${data.battery > 30 ? 'bg-emerald-900/30' : 'bg-red-900/30'}`}>
                                    <Battery className={`w-4 h-4 ${getBatteryColor(data.battery)}`} />
                                </div>
                                <div>
                                    <div className="text-[10px] text-slate-500 uppercase font-bold">Battery</div>
                                    <div className={`text-sm font-black font-mono ${getBatteryColor(data.battery)}`}>
                                        {data.battery.toFixed(0)}% <span className="text-[10px] text-slate-500 font-medium">({data.voltage.toFixed(1)}V)</span>
                                    </div>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-[10px] text-slate-500 font-bold">Load</div>
                                <div className="text-sm font-mono font-bold text-slate-300">{data.current.toFixed(1)}A</div>
                            </div>
                        </div>
                        
                        {/* Progress Bar */}
                        <div className="w-full h-1 bg-slate-700/50 rounded-full overflow-hidden mb-2">
                            <div 
                                className={`h-full transition-all duration-500 ${data.battery > 30 ? 'bg-emerald-500' : 'bg-red-500'}`} 
                                style={{ width: `${data.battery}%` }}
                            ></div>
                        </div>

                        {selectedDrone?.config && (
                            <div className="flex justify-between items-center bg-slate-900/50 px-2 py-1 rounded text-[9px] font-mono border border-slate-700/30 relative z-10">
                                <span className="text-slate-500">LOAD RATE</span>
                                <span className={cRate > 10 ? 'text-red-400 font-bold' : 'text-cyan-400 font-bold'}>{cRate.toFixed(1)}C</span>
                            </div>
                        )}
                        
                        {/* Subtle Background Gradient */}
                        <div className={`absolute -right-4 -bottom-4 w-20 h-20 rounded-full blur-xl opacity-20 ${data.battery > 30 ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
                    </div>

                    {/* Signal & GPS Compact Rows */}
                    <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center justify-between bg-slate-800/40 p-3 rounded-xl border border-slate-700/50">
                            <div className="flex items-center gap-2">
                                <Signal className={`w-4 h-4 ${connectionStatus === 'CONNECTED' ? 'text-emerald-400' : 'text-red-400'}`} />
                                <div>
                                    <div className="text-[9px] text-slate-500 uppercase font-bold">Link</div>
                                    <div className="text-xs font-bold font-mono text-slate-200">
                                        {Math.round(data.linkStats.linkQuality)}% 
                                    </div>
                                </div>
                            </div>
                            <div className="text-[9px] font-mono text-slate-500">-{Math.abs(data.linkStats.rssi).toFixed(0)}dBm</div>
                        </div>

                        <div className="flex items-center justify-between bg-slate-800/40 p-3 rounded-xl border border-slate-700/50">
                            <div className="flex items-center gap-2">
                                <MapPin className={`w-4 h-4 ${bdsStatus === 'LOCKED' ? 'text-emerald-400' : 'text-yellow-400'}`} />
                                <div>
                                    <div className="text-[9px] text-slate-500 uppercase font-bold">GNSS</div>
                                    <div className="text-xs font-bold font-mono text-slate-200">
                                        {bdsStatus === 'LOCKED' ? 'FIX' : 'SRCH'}
                                    </div>
                                </div>
                            </div>
                            <div className="text-[9px] font-mono text-slate-500">{data.beidouCount} Sats</div>
                        </div>
                    </div>
                </div>

                {/* Payload Control Section */}
                <div className="bg-slate-800/40 p-3 rounded-xl border border-slate-700/50 mt-2">
                    <div className="flex justify-between items-center mb-2">
                        <div className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-2">
                            <Camera className="w-3 h-3" /> 载荷俯仰 (GIMBAL)
                        </div>
                        <span className="text-xs font-mono font-bold text-cyan-400">{data.payload.gimbalPitch.toFixed(0)}°</span>
                    </div>
                    <input 
                        type="range" 
                        min="-90" 
                        max="30" 
                        step="1"
                        value={data.payload.gimbalPitch} 
                        onChange={(e) => droneSdk.updatePayload(selectedDroneId, { gimbalPitch: parseFloat(e.target.value) })}
                        className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500 hover:accent-cyan-400 transition-all"
                    />
                    <div className="flex justify-between text-[8px] text-slate-600 mt-1 font-mono">
                        <span>-90°</span>
                        <span>0°</span>
                        <span>+30°</span>
                    </div>
                </div>

                {/* Charts: Optimized LineChart with 60s Window */}
                <div className="h-40 shrink-0 bg-slate-800/30 border border-slate-700/50 rounded-xl p-2 flex flex-col relative overflow-hidden">
                    <div className="flex justify-between items-center px-2 mb-2 relative z-10">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-500 uppercase font-bold">Flight Telemetry</span>
                            <button 
                                onClick={() => setShowHistoryModal(true)}
                                className="p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-cyan-400 transition-colors"
                                title="Expand History"
                            >
                                <Maximize2 className="w-3 h-3" />
                            </button>
                        </div>
                        <div className="flex gap-3">
                             <div className="flex items-center gap-1">
                                 <div className="w-2 h-0.5 bg-cyan-400"></div>
                                 <span className="text-[9px] text-cyan-400 font-bold font-mono">ALT</span>
                             </div>
                             <div className="flex items-center gap-1">
                                 <div className="w-2 h-0.5 bg-amber-400"></div>
                                 <span className="text-[9px] text-amber-400 font-bold font-mono">SPD</span>
                             </div>
                        </div>
                    </div>
                    <div className="flex-1 w-full relative z-10">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={history.slice(-60)}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                <XAxis dataKey="timestamp" hide />
                                <YAxis yAxisId="left" hide domain={['auto', 'auto']} />
                                <YAxis yAxisId="right" orientation="right" hide domain={['auto', 'auto']} />
                                <Tooltip 
                                    contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', fontSize: '11px', padding: '8px', borderRadius: '4px' }} 
                                    itemStyle={{ padding: 0 }}
                                    labelFormatter={() => ''}
                                    formatter={(value: number, name: string) => {
                                        if (name === 'altitude') return [value.toFixed(1) + ' m', 'Altitude'];
                                        if (name === 'speed') return [value.toFixed(1) + ' m/s', 'Speed'];
                                        return [value, name];
                                    }}
                                />
                                <Line 
                                    yAxisId="left"
                                    type="monotone" 
                                    dataKey="altitude" 
                                    stroke="#22d3ee" 
                                    strokeWidth={2}
                                    dot={false}
                                    isAnimationActive={false}
                                />
                                <Line 
                                    yAxisId="right"
                                    type="monotone" 
                                    dataKey="speed" 
                                    stroke="#fbbf24" 
                                    strokeWidth={2}
                                    dot={false}
                                    isAnimationActive={false}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* IMU Charts */}
                <div className="h-32 shrink-0 bg-slate-800/30 border border-slate-700/50 rounded-xl p-2 flex flex-col">
                    <span className="text-[10px] text-slate-500 mb-1 uppercase font-bold px-2">IMU Raw Data</span>
                    <div className="flex-1 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={history.slice(-60)}>
                                <XAxis dataKey="timestamp" hide />
                                <YAxis domain={['auto', 'auto']} hide />
                                <Tooltip 
                                    contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', fontSize: '10px' }} 
                                    labelFormatter={() => ''}
                                />
                                <Line type="monotone" dataKey="sensors.accel.x" stroke="#ef4444" strokeWidth={1} dot={false} isAnimationActive={false} />
                                <Line type="monotone" dataKey="sensors.accel.y" stroke="#22c55e" strokeWidth={1} dot={false} isAnimationActive={false} />
                                <Line type="monotone" dataKey="sensors.accel.z" stroke="#3b82f6" strokeWidth={1} dot={false} isAnimationActive={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </>
        ) : (
            // EDGE COMPUTING TAB
            <div className="space-y-4 animate-in fade-in slide-in-from-left-4">
                
                {/* Chip Status */}
                <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 relative overflow-hidden">
                    <div className="flex items-center justify-between mb-2 relative z-10">
                        <div className="flex items-center gap-2">
                            <div className="p-1.5 bg-purple-900/30 rounded-lg text-purple-400">
                                <Cpu className="w-5 h-5" />
                            </div>
                            <div>
                                <div className="text-xs font-bold text-white">NU4500 AI-SLAM</div>
                                <div className="text-[9px] text-slate-500 font-mono">HETEROGENEOUS SOC</div>
                            </div>
                        </div>
                        <span className="px-2 py-0.5 bg-emerald-900/30 text-emerald-400 border border-emerald-500/30 rounded text-[9px] font-bold tracking-wider">ONLINE</span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-slate-400 mt-2 relative z-10">
                        <div className="flex justify-between bg-slate-900/50 p-2 rounded border border-slate-700/30">
                            <span>ARCH</span> <span className="text-slate-200">ARMv8.2</span>
                        </div>
                        <div className="flex justify-between bg-slate-900/50 p-2 rounded border border-slate-700/30">
                            <span>NPU</span> <span className="text-cyan-400">4.0 TOPS</span>
                        </div>
                    </div>
                    
                    {/* Decor */}
                    <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-purple-500/10 rounded-full blur-xl pointer-events-none"></div>
                </div>

                {/* Resource Usage Charts */}
                <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3">
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <Activity className="w-3 h-3" /> 算力负载趋势 (LOAD)
                    </div>
                    
                    <div className="h-32 w-full mb-2">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={computeHistory}>
                                <defs>
                                    <linearGradient id="colorNpu" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="timestamp" hide />
                                <YAxis domain={[0, 100]} hide />
                                <Tooltip 
                                    contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', fontSize: '10px' }} 
                                    labelFormatter={() => ''}
                                />
                                <Area type="monotone" dataKey="npu" stroke="#a855f7" fillOpacity={1} fill="url(#colorNpu)" isAnimationActive={false} />
                                <Area type="monotone" dataKey="cpu" stroke="#22d3ee" fillOpacity={1} fill="url(#colorCpu)" isAnimationActive={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-between text-[10px] px-2 font-mono font-bold">
                        <span className="text-purple-400">NPU: {edgeMetrics.npuLoad.toFixed(0)}%</span>
                        <span className="text-cyan-400">CPU: {edgeMetrics.cpuLoad.toFixed(0)}%</span>
                    </div>
                </div>

                {/* Thermal Chart */}
                <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3">
                    <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                            <Thermometer className="w-4 h-4 text-orange-400" />
                            <span className="text-xs font-bold text-slate-300">核心温度 (CORE TEMP)</span>
                        </div>
                        <span className={`font-mono text-sm font-bold ${edgeMetrics.temp > 70 ? 'text-red-400' : 'text-orange-400'}`}>
                            {edgeMetrics.temp.toFixed(1)}°C
                        </span>
                    </div>
                    <div className="h-24 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={computeHistory}>
                                <defs>
                                    <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="timestamp" hide />
                                <YAxis domain={['auto', 'auto']} hide />
                                <Area type="monotone" dataKey="temp" stroke="#f97316" fillOpacity={1} fill="url(#colorTemp)" isAnimationActive={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* AI Tasks */}
                <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3">
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                        <Server className="w-3 h-3" /> AI 任务流 (WORKLOADS)
                    </div>
                    <div className="space-y-2">
                        {[
                            { name: 'nn_object_det', model: 'YOLOv8-Nano', latency: 12 + Math.random()*2, fps: edgeMetrics.fps },
                            { name: 'vslam_fusion', model: 'ORB-SLAM3', latency: 22 + Math.random()*3, fps: 20 },
                            { name: 'depth_stereo', model: 'StereoNet', latency: 8 + Math.random(), fps: 30 }
                        ].map((task, i) => (
                            <div key={i} className="bg-slate-900/50 p-2 rounded border border-slate-700/30 flex justify-between items-center">
                                <div>
                                    <div className="text-[10px] font-bold text-white">{task.name}</div>
                                    <div className="text-[9px] text-slate-500">{task.model}</div>
                                </div>
                                <div className="text-right font-mono text-[10px]">
                                    <div className="text-cyan-400 font-bold">{task.fps.toFixed(0)} FPS</div>
                                    <div className="text-slate-400">{task.latency.toFixed(1)} ms</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Power */}
                <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-yellow-400" />
                        <span className="text-xs font-bold text-slate-300">功耗 (TDP)</span>
                    </div>
                    <span className="font-mono text-sm font-bold text-yellow-400">
                        {(3.5 + Math.random() * 0.5).toFixed(1)} W
                    </span>
                </div>

            </div>
        )}

      </div>

      {showHistoryModal && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-7xl h-[90vh] flex flex-col shadow-2xl overflow-hidden">
                <div className="flex justify-between items-center p-4 border-b border-slate-800 bg-slate-900/80">
                    <h3 className="text-lg font-black text-white flex items-center gap-2 tracking-wide">
                        <Activity className="w-5 h-5 text-cyan-400" />
                        飞行历史数据分析 (Flight Analysis Dashboard)
                    </h3>
                    <button onClick={() => setShowHistoryModal(false)} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 hover:text-white transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </div>
                
                <div className="flex-1 p-6 min-h-0 bg-slate-950/30 overflow-y-auto custom-scrollbar">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6">
                        
                        {/* 1. Main Flight Profile */}
                        <div className="lg:col-span-2 h-96 bg-slate-900/50 border border-slate-800 rounded-xl p-4 shadow-lg backdrop-blur-sm">
                            <div className="flex justify-between mb-4">
                                <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2">
                                    <Activity className="w-4 h-4 text-cyan-400"/> 飞行轨迹 (Flight Profile)
                                </h4>
                                <div className="flex gap-4 text-xs font-mono text-slate-500">
                                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-cyan-400"></div> Altitude (m)</span>
                                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-amber-400"></div> Speed (m/s)</span>
                                </div>
                            </div>
                            <ResponsiveContainer width="100%" height="85%">
                                <ComposedChart data={history} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorAltLarge" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                    <XAxis dataKey="timestamp" tickFormatter={(t) => new Date(t).toLocaleTimeString()} stroke="#475569" fontSize={10} minTickGap={50} />
                                    <YAxis yAxisId="left" stroke="#22d3ee" fontSize={10} />
                                    <YAxis yAxisId="right" orientation="right" stroke="#fbbf24" fontSize={10} />
                                    <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', fontSize: '11px' }} labelFormatter={(t) => new Date(t).toLocaleString()} />
                                    <Area yAxisId="left" type="monotone" dataKey="altitude" stroke="#22d3ee" strokeWidth={3} fillOpacity={1} fill="url(#colorAltLarge)" isAnimationActive={false} />
                                    <Line yAxisId="right" type="monotone" dataKey="speed" stroke="#fbbf24" strokeWidth={3} dot={false} isAnimationActive={false} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>

                        {/* 2. Velocity Vectors */}
                        <div className="h-64 bg-slate-900/50 border border-slate-800 rounded-xl p-4 shadow-lg backdrop-blur-sm">
                             <div className="flex justify-between mb-2">
                                 <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2">
                                    <Navigation className="w-4 h-4 text-emerald-400"/> 三轴速度矢量 (Velocity NED)
                                 </h4>
                             </div>
                             <ResponsiveContainer width="100%" height="85%">
                                <LineChart data={history}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                    <XAxis dataKey="timestamp" hide />
                                    <YAxis stroke="#94a3b8" fontSize={10} />
                                    <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', fontSize: '11px' }} />
                                    <Legend verticalAlign="top" height={36} iconType="plainline" />
                                    <Line type="monotone" dataKey="velocity.x" stroke="#ef4444" strokeWidth={2} dot={false} name="Vel X (North)" isAnimationActive={false} />
                                    <Line type="monotone" dataKey="velocity.y" stroke="#22c55e" strokeWidth={2} dot={false} name="Vel Y (East)" isAnimationActive={false} />
                                    <Line type="monotone" dataKey="velocity.z" stroke="#3b82f6" strokeWidth={2} dot={false} name="Vel Z (Down)" isAnimationActive={false} />
                                </LineChart>
                             </ResponsiveContainer>
                        </div>

                        {/* 3. Power System */}
                        <div className="h-64 bg-slate-900/50 border border-slate-800 rounded-xl p-4 shadow-lg backdrop-blur-sm">
                             <div className="flex justify-between mb-2">
                                 <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2">
                                    <Zap className="w-4 h-4 text-yellow-400"/> 能源消耗 (Power Draw)
                                 </h4>
                             </div>
                             <ResponsiveContainer width="100%" height="85%">
                                <ComposedChart data={history}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                    <XAxis dataKey="timestamp" hide />
                                    <YAxis yAxisId="volts" domain={['auto', 'auto']} stroke="#a855f7" fontSize={10} label={{ value: 'V', position: 'insideLeft', fill: '#a855f7', fontSize: 10 }} />
                                    <YAxis yAxisId="amps" orientation="right" stroke="#f97316" fontSize={10} label={{ value: 'A', position: 'insideRight', fill: '#f97316', fontSize: 10 }} />
                                    <Tooltip contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', fontSize: '11px' }} />
                                    <Legend verticalAlign="top" height={36} iconType="circle" />
                                    <Area yAxisId="volts" type="monotone" dataKey="voltage" stroke="#a855f7" fill="#a855f7" fillOpacity={0.1} name="Voltage (V)" isAnimationActive={false} />
                                    <Line yAxisId="amps" type="monotone" dataKey="current" stroke="#f97316" strokeWidth={2} dot={false} name="Current (A)" isAnimationActive={false} />
                                </ComposedChart>
                             </ResponsiveContainer>
                        </div>

                    </div>
                </div>
                
                <div className="p-4 border-t border-slate-800 bg-slate-900/50 flex justify-between items-center text-xs text-slate-500 font-mono">
                    <div>Sample Rate: 1Hz</div>
                    <div>Buffer Window: 5 Minutes</div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};
