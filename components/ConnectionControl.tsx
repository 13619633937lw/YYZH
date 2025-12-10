
import React from 'react';
import { Wifi, Cpu, Activity, ArrowUp, ArrowDown, Power, RefreshCw, Signal, X, Radio, Zap } from 'lucide-react';
import { ConnectionStatus, LinkStats } from '../types';

interface ConnectionControlProps {
    isOpen: boolean;
    onClose: () => void;
    status: ConnectionStatus;
    mode: 'SIMULATION' | 'HARDWARE';
    stats: LinkStats;
    onDisconnect: () => void;
    onRestart: () => void;
}

export const ConnectionControl: React.FC<ConnectionControlProps> = ({ 
    isOpen, onClose, status, mode, stats, onDisconnect, onRestart 
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-[500px] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
                
                {/* Header */}
                <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${status === ConnectionStatus.CONNECTED ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                            <Radio className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-white tracking-wide">连接管理 (LINK)</h2>
                            <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                                <span className={status === ConnectionStatus.CONNECTED ? 'text-emerald-400' : 'text-red-400'}>
                                    {status === ConnectionStatus.CONNECTED ? 'CONNECTED' : 'DISCONNECTED'}
                                </span>
                                <span>|</span>
                                <span className="uppercase">{mode} MODE</span>
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full text-slate-500 hover:text-white transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-6">
                    
                    {/* Signal Quality Card */}
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <Signal className="w-24 h-24 text-white" />
                        </div>
                        <div className="relative z-10">
                            <div className="text-xs text-slate-500 uppercase font-bold mb-1">链路质量 (Link Quality)</div>
                            <div className="text-3xl font-mono font-bold text-white flex items-end gap-2">
                                {Math.round(stats.linkQuality)}%
                                <span className="text-sm text-slate-400 font-normal mb-1">RSSI {stats.rssi} dBm</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-800 rounded-full mt-3 overflow-hidden">
                                <div 
                                    className={`h-full transition-all duration-500 ${stats.linkQuality > 80 ? 'bg-emerald-500' : stats.linkQuality > 50 ? 'bg-yellow-500' : 'bg-red-500'}`} 
                                    style={{ width: `${stats.linkQuality}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                                <Activity className="w-3 h-3" /> 延迟 (Latency)
                            </div>
                            <div className="text-xl font-mono font-bold text-white">{stats.latencyMicroseconds.toFixed(0)} <span className="text-xs text-slate-500">ms</span></div>
                        </div>
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                                <Zap className="w-3 h-3" /> 丢包率 (Loss)
                            </div>
                            <div className="text-xl font-mono font-bold text-white">{stats.packetLoss.toFixed(1)} <span className="text-xs text-slate-500">%</span></div>
                        </div>
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                                <ArrowUp className="w-3 h-3 text-cyan-400" /> 上行 (Uplink)
                            </div>
                            <div className="text-xl font-mono font-bold text-white">{stats.uplinkRate.toFixed(1)} <span className="text-xs text-slate-500">KB/s</span></div>
                        </div>
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                                <ArrowDown className="w-3 h-3 text-emerald-400" /> 下行 (Downlink)
                            </div>
                            <div className="text-xl font-mono font-bold text-white">{stats.downlinkRate.toFixed(1)} <span className="text-xs text-slate-500">KB/s</span></div>
                        </div>
                    </div>

                </div>

                {/* Footer Actions */}
                <div className="p-4 border-t border-slate-800 bg-slate-900/50 flex gap-3">
                    <button 
                        onClick={onRestart}
                        className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 border border-slate-600"
                    >
                        <RefreshCw className="w-4 h-4" /> 重置链路
                    </button>
                    <button 
                        onClick={onDisconnect}
                        className="flex-1 py-3 bg-red-900/20 hover:bg-red-900/40 text-red-400 hover:text-red-300 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 border border-red-500/30"
                    >
                        <Power className="w-4 h-4" /> 断开连接 (Disconnect)
                    </button>
                </div>

            </div>
        </div>
    );
};
