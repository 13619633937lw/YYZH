
import React from 'react';
import { Wifi, Battery, Activity, Radio, AlertTriangle, ShieldCheck, ShieldAlert, Settings, ShieldOff, PanelLeft, Monitor, AlertCircle, Info, Rocket, ChevronsDown, Zap, Network, ClipboardCheck, Home, OctagonAlert, Cpu, Layers, Users, CloudRain, Mic, Map as MapIcon, Download, Link, Timer, Gamepad2, Satellite } from 'lucide-react';
import { ConnectionStatus, AlertLevel, Drone } from '../types';

interface HeaderProps {
  status: ConnectionStatus;
  latency: number;
  battery: number; // Average battery
  activeDrones: number;
  totalDrones: number;
  safetyAlert?: string | null;
  alertLevel: AlertLevel;
  geofenceStatus: 'ACTIVE' | 'WARNING' | 'BREACHED' | 'DISABLED';
  drones?: Drone[]; // Added drones prop for individual status
  logoSrc: string; // Added logo source prop
  onSettingsClick: () => void;
  onToggleLeftPanel: () => void;
  onToggleRightPanel: () => void;
  isLeftPanelOpen: boolean;
  isRightPanelOpen: boolean;
  
  onTakeoff: () => void;
  onLand: () => void;
  canTakeoff: boolean;
  canLand: boolean;

  // New Actions
  onPreflightCheck: () => void;
  onImmediateRTL: () => void;
  onEmergencyStop: () => void;

  // New Architecture Actions
  onOpenFirmware: () => void;
  onOpenRosGraph: () => void;
  onOpenSwarmManager: () => void;
  onOpenSimControl: () => void;
  onOpenConnectionMgr: () => void; // Added for Connection Manager
  onOpenRtkConfig?: () => void; // NEW: RTK Config
  
  // Mapping
  onOpenMapping: () => void;
  
  // Voice Command
  onVoiceCommand: () => void;
  isListening?: boolean;

  // Mission Status
  missionStatus?: string;
  
  // Firmware
  hasFirmwareUpdate?: boolean;

  // RC Monitor
  onOpenRcMonitor?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  status, latency, battery, activeDrones, totalDrones, safetyAlert, alertLevel, geofenceStatus, drones = [], logoSrc, onSettingsClick,
  onToggleLeftPanel, onToggleRightPanel, isLeftPanelOpen, isRightPanelOpen,
  onTakeoff, onLand, canTakeoff, canLand,
  onPreflightCheck, onImmediateRTL, onEmergencyStop,
  onOpenFirmware, onOpenRosGraph, onOpenSwarmManager, onOpenSimControl, onOpenMapping, onOpenConnectionMgr, onOpenRtkConfig,
  onVoiceCommand, isListening = false,
  missionStatus, hasFirmwareUpdate, onOpenRcMonitor
}) => {
  
  const getStatusColor = () => {
    switch (status) {
      case ConnectionStatus.CONNECTED: return 'text-emerald-400';
      case ConnectionStatus.WEAK_SIGNAL: return 'text-yellow-400';
      case ConnectionStatus.DISCONNECTED: return 'text-red-500';
      default: return 'text-slate-400';
    }
  };

  const getAlertStyle = () => {
      switch(alertLevel) {
          case 'CRITICAL': 
            return 'bg-red-950/90 border-red-500 text-red-100 shadow-[0_0_20px_rgba(239,68,68,0.4)] animate-pulse';
          case 'WARNING':
            return 'bg-yellow-950/90 border-yellow-500 text-yellow-100 shadow-[0_0_15px_rgba(234,179,8,0.3)]';
          case 'INFO':
            return 'bg-cyan-950/90 border-cyan-500 text-cyan-100 shadow-[0_0_15px_rgba(34,211,238,0.3)]';
          default:
            return 'hidden';
      }
  };

  const getAlertIcon = () => {
      switch(alertLevel) {
          case 'CRITICAL': return <AlertTriangle className="w-5 h-5 fill-red-500 text-slate-900" />;
          case 'WARNING': return <AlertCircle className="w-5 h-5 text-yellow-400" />;
          case 'INFO': return <Info className="w-5 h-5 text-cyan-400" />;
          default: return null;
      }
  };

  const renderSignalBars = (latency: number) => {
      const quality = latency < 20 ? 4 : latency < 50 ? 3 : latency < 100 ? 2 : 1;
      const color = quality >= 3 ? 'bg-emerald-400' : quality === 2 ? 'bg-yellow-400' : 'bg-red-500';
      
      return (
          <div className="flex items-end gap-[2px] h-3 mx-1" title={`Signal Quality: ${quality}/4`}>
              {[1, 2, 3, 4].map((bar) => (
                  <div 
                      key={bar} 
                      className={`w-1 rounded-[1px] transition-all duration-300 ${bar <= quality ? color : 'bg-slate-700/50'}`}
                      style={{ height: `${bar * 25}%` }}
                  />
              ))}
          </div>
      );
  };

  // Performance Monitoring Display from Leader Telemetry
  const leaderPerf = drones.find(d => d.role === 'LEADER')?.telemetry.sysPerformance;

  return (
    <header className="h-14 md:h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-800/50 flex items-center justify-between px-4 md:px-6 select-none relative shrink-0 z-50 shadow-lg">
      
      {alertLevel === 'CRITICAL' && (
        <div className="absolute inset-0 bg-red-500/5 animate-pulse pointer-events-none"></div>
      )}

      {/* LEFT SECTION: BRAND & TOGGLES */}
      <div className="flex items-center gap-2 md:gap-4 z-10">
        <button 
            onClick={onToggleLeftPanel}
            className={`p-2 -ml-2 md:hidden rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-800 transition-colors ${isLeftPanelOpen ? 'text-cyan-400 bg-slate-800/50' : ''}`}
        >
            <PanelLeft className="w-6 h-6" />
        </button>

        <div className="relative flex items-center gap-3 group cursor-default">
            <div className="relative">
                <img 
                    src={logoSrc} 
                    alt="Logo" 
                    className="w-8 h-8 md:w-10 md:h-10 rounded-lg object-contain bg-slate-800/50 border border-slate-700/50 shadow-inner" 
                />
                {status === ConnectionStatus.CONNECTED && (
                    <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-slate-900 animate-ping"></span>
                )}
            </div>
            <div className="hidden md:block">
                <h1 className="text-lg font-black tracking-widest text-slate-100 uppercase flex items-center gap-2 group-hover:text-white transition-colors">
                    云翼智航 <span className="text-emerald-400 text-[10px] font-mono px-1.5 py-0.5 border border-emerald-500/30 rounded bg-emerald-900/20 tracking-normal">FLY SPACE</span>
                </h1>
                <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono">
                    <span>RK3588</span>
                    <span className="w-1 h-1 rounded-full bg-slate-600"></span>
                    <span>OHOS 6.0</span>
                    <span className="w-1 h-1 rounded-full bg-slate-600"></span>
                    <span>NEARLINK</span>
                </div>
            </div>
            <div className="md:hidden font-black text-slate-100 tracking-wider ml-1">云翼智航</div>
        </div>
      </div>

      {/* CENTER SECTION: ALERTS & STATUS */}
      {(safetyAlert && alertLevel !== 'NONE') ? (
        <div className={`absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 px-6 py-2 rounded-full flex items-center gap-3 z-50 whitespace-nowrap border backdrop-blur-md transition-all duration-300 ${getAlertStyle()}`}>
            {getAlertIcon()}
            <span className="font-bold tracking-wide text-xs md:text-sm">{safetyAlert}</span>
        </div>
      ) : missionStatus ? (
        <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 px-6 py-2 rounded-full flex items-center gap-3 z-40 whitespace-nowrap border border-indigo-500/30 bg-indigo-900/40 text-indigo-100 backdrop-blur-md shadow-[0_0_20px_rgba(99,102,241,0.2)]">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.8)]"></span>
            </span>
            <span className="font-bold tracking-wide text-xs md:text-sm font-mono">{missionStatus}</span>
        </div>
      ) : hasFirmwareUpdate ? (
        <button 
            onClick={onOpenFirmware}
            className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 px-5 py-2 rounded-full flex items-center gap-3 z-40 whitespace-nowrap border border-indigo-500/50 bg-indigo-950/80 text-white backdrop-blur-md hover:bg-indigo-900 transition-all shadow-[0_0_20px_rgba(99,102,241,0.3)] group"
        >
            <Download className="w-4 h-4 animate-bounce text-cyan-400" />
            <span className="font-bold tracking-wide text-xs group-hover:tracking-widest transition-all">系统固件更新可用</span>
        </button>
      ) : leaderPerf ? (
        // Performance Monitor (P0 Requirement)
        <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 flex items-center gap-4 z-40 bg-slate-900/60 border border-slate-700/50 px-4 py-1.5 rounded-full backdrop-blur-md shadow-lg">
            <div className="flex items-center gap-2 text-[10px] font-mono">
                <Activity className={`w-3.5 h-3.5 ${leaderPerf.cpuLoadPercent > 80 ? 'text-red-500' : 'text-emerald-500'}`} />
                <span className="text-slate-400 font-bold">LOAD</span>
                <span className={`${leaderPerf.cpuLoadPercent > 80 ? 'text-red-400' : 'text-slate-200'} font-bold`}>{leaderPerf.cpuLoadPercent.toFixed(0)}%</span>
            </div>
            <div className="w-px h-3 bg-slate-700"></div>
            <div className="flex items-center gap-2 text-[10px] font-mono">
                <Timer className={`w-3.5 h-3.5 ${leaderPerf.physicsLoopTimeMs > 20 ? 'text-yellow-500' : 'text-cyan-500'}`} />
                <span className="text-slate-400 font-bold">LOOP</span>
                <span className={`${leaderPerf.physicsLoopTimeMs > 20 ? 'text-yellow-400' : 'text-slate-200'} font-bold`}>{leaderPerf.physicsLoopTimeMs.toFixed(1)}ms</span>
            </div>
            {leaderPerf.physicsJitterMs > 5 && (
                <>
                    <div className="w-px h-3 bg-slate-700"></div>
                    <div className="text-[9px] font-bold text-red-400 animate-pulse font-mono">JITTER: {leaderPerf.physicsJitterMs.toFixed(1)}ms</div>
                </>
            )}
        </div>
      ) : null}

      {/* RIGHT SECTION: CONTROLS */}
      <div className="flex items-center gap-2 md:gap-4 z-10">
        
        {/* Architecture Tools (Icon Only) */}
        <div className="hidden xl:flex items-center gap-1 border-r border-slate-800 pr-4 mr-2">
            <button onClick={onOpenMapping} className="p-2 hover:bg-indigo-900/30 rounded-lg text-slate-400 hover:text-indigo-400 transition-all hover:scale-105" title="AI 智能测绘 (AI Mapping)">
                <MapIcon className="w-5 h-5" />
            </button>
            <button onClick={onOpenSimControl} className="p-2 hover:bg-indigo-900/30 rounded-lg text-slate-400 hover:text-indigo-400 transition-all hover:scale-105" title="环境仿真 (Environment Simulation)">
                <CloudRain className="w-5 h-5" />
            </button>
            <button onClick={onOpenFirmware} className={`p-2 rounded-lg transition-all hover:scale-105 ${hasFirmwareUpdate ? 'text-white animate-pulse bg-indigo-500/20' : 'text-slate-400 hover:text-emerald-400 hover:bg-emerald-900/20'}`} title="固件中心 (Firmware)">
                <Cpu className="w-5 h-5" />
            </button>
            <button onClick={onOpenRosGraph} className="p-2 hover:bg-cyan-900/30 rounded-lg text-slate-400 hover:text-cyan-400 transition-all hover:scale-105" title="ROS2 拓扑 (ROS2 Graph)">
                <Layers className="w-5 h-5" />
            </button>
            {onOpenRtkConfig && (
                <button onClick={onOpenRtkConfig} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all hover:scale-105" title="RTK 配置 (RTK/Ntrip)">
                    <Satellite className="w-5 h-5" />
                </button>
            )}
            <button onClick={onOpenConnectionMgr} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all hover:scale-105" title="连接管理 (Connection)">
                <Link className={`w-5 h-5 ${status === ConnectionStatus.CONNECTED ? 'text-emerald-500' : 'text-slate-400'}`} />
            </button>
            {onOpenRcMonitor && (
                <button onClick={onOpenRcMonitor} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all hover:scale-105" title="遥控监视 (RC Monitor)">
                    <Gamepad2 className="w-5 h-5" />
                </button>
            )}
        </div>

        {/* Individual Drone Battery Status */}
        <div className="hidden lg:flex items-center gap-2 bg-slate-950/50 px-3 py-1.5 rounded-full border border-slate-800 shadow-inner">
            {drones.map((drone) => (
                <div 
                    key={drone.id} 
                    className={`relative w-2 h-2 rounded-full transition-all duration-500 ${
                        drone.telemetry.battery > 60 ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 
                        drone.telemetry.battery > 30 ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.6)]' : 'bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]'
                    } ${drone.role === 'LEADER' ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-slate-900 scale-125' : ''}`}
                    title={`${drone.callsign} [${drone.role}]: ${drone.telemetry.battery.toFixed(0)}%`}
                >
                </div>
            ))}
        </div>

        {/* StarFlash Status */}
        <button 
            onClick={onOpenSwarmManager}
            className="hidden sm:flex items-center gap-3 text-sm font-mono bg-slate-800/40 hover:bg-slate-800 px-4 py-1.5 rounded-full border border-slate-700 cursor-pointer transition-all hover:border-slate-600 group"
            title="集群状态 (Swarm Status)"
        >
            <div className="relative">
                <Network className={`w-4 h-4 ${activeDrones === totalDrones ? 'text-emerald-400' : 'text-yellow-400'}`} />
            </div>
            
            <div className="flex flex-col leading-none">
                <span className="text-[9px] text-slate-500 font-bold uppercase">Nodes</span>
                <span className={`text-xs font-bold ${activeDrones === totalDrones ? 'text-white' : 'text-yellow-400'}`}>
                    {activeDrones}/{totalDrones}
                </span>
            </div>
            
            <div className="w-px h-6 bg-slate-700"></div>

            <div className="flex flex-col leading-none items-end min-w-[40px]">
                <div className="flex items-center gap-1">
                    {renderSignalBars(latency)}
                </div>
                <span className={`text-[10px] font-bold mt-0.5 ${latency < 100 ? 'text-emerald-400' : 'text-yellow-400'}`}>
                    {Math.round(latency)}µs
                </span>
            </div>
        </button>
        
        <div className="flex items-center gap-2 border-l border-slate-800 pl-4 ml-2">
            
             {/* Voice Command Button */}
             <button 
                onClick={onVoiceCommand}
                className={`p-2 rounded-lg transition-all border ${isListening ? 'bg-red-900/40 text-red-400 border-red-500/50 animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.4)]' : 'bg-slate-800/30 text-slate-400 border-transparent hover:text-white hover:bg-slate-800'}`}
                title="语音指挥 (Voice Command)"
            >
                <Mic className="w-5 h-5" />
            </button>

            {/* Tactical Controls Group */}
            <div className="flex items-center gap-1 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50">
                 <button 
                    onClick={onPreflightCheck}
                    className="p-2 rounded-md hover:bg-cyan-900/30 text-slate-400 hover:text-cyan-400 transition-all hover:scale-105"
                    title="飞前检查 (Pre-flight Check)"
                >
                    <ClipboardCheck className="w-5 h-5" />
                </button>

                 <button 
                    onClick={onImmediateRTL}
                    disabled={!canLand}
                    className={`p-2 rounded-md transition-all hover:scale-105 ${
                        canLand 
                        ? 'hover:bg-amber-900/30 text-slate-400 hover:text-amber-400' 
                        : 'text-slate-700 cursor-not-allowed'
                    }`}
                    title="立即返航 (RTL)"
                >
                    <Home className="w-5 h-5" />
                </button>
                
                <button 
                    onClick={onEmergencyStop}
                    className="p-2 rounded-md hover:bg-red-900/30 text-slate-400 hover:text-red-500 transition-all hover:scale-105 group"
                    title="紧急停机 (EMERGENCY STOP)"
                >
                    <OctagonAlert className="w-5 h-5 group-hover:animate-pulse" />
                </button>
            </div>

            <div className="flex items-center gap-2 ml-2">
                <button 
                    onClick={onTakeoff}
                    disabled={!canTakeoff}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all font-bold text-xs uppercase tracking-wider ${canTakeoff 
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_20px_rgba(16,185,129,0.5)] active:scale-95' 
                        : 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700'}`}
                    title="集群起飞 (Swarm Takeoff)"
                >
                    <Rocket className="w-4 h-4" />
                    <span className="hidden xl:inline">Takeoff</span>
                </button>
                <button 
                    onClick={onLand}
                    disabled={!canLand}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all font-bold text-xs uppercase tracking-wider ${canLand 
                        ? 'bg-slate-700 hover:bg-slate-600 text-white border border-slate-600 shadow-lg active:scale-95' 
                        : 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700'}`}
                    title="集群降落 (Swarm Land)"
                >
                    <ChevronsDown className="w-4 h-4" />
                    <span className="hidden xl:inline">Land</span>
                </button>
            </div>

            <button 
                onClick={onToggleRightPanel}
                className={`p-2 md:hidden rounded text-slate-400 hover:text-cyan-400 ${isRightPanelOpen ? 'text-cyan-400' : ''}`}
            >
                <Monitor className="w-6 h-6" />
            </button>

            <button 
                onClick={onSettingsClick}
                className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors ml-1"
                title="系统设置"
            >
                <Settings className="w-5 h-5 md:w-6 md:h-6" />
            </button>
        </div>
      </div>
    </header>
  );
};
