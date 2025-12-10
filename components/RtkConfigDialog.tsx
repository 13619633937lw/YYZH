
import React, { useState, useEffect, useRef } from 'react';
import { X, Satellite, Radio, CheckCircle2, AlertTriangle, Activity, Signal, Server, Shield, Globe } from 'lucide-react';
import { RtkConfig } from '../types';

interface RtkConfigDialogProps {
    isOpen: boolean;
    onClose: () => void;
    config: RtkConfig;
    onUpdate: (config: RtkConfig) => void;
}

type ConnectionState = 'IDLE' | 'CONNECTING' | 'STREAMING' | 'ERROR';

export const RtkConfigDialog: React.FC<RtkConfigDialogProps> = ({ isOpen, onClose, config, onUpdate }) => {
    const [localConfig, setLocalConfig] = useState<RtkConfig>(config);
    const [connectionState, setConnectionState] = useState<ConnectionState>('IDLE');
    const [streamStats, setStreamStats] = useState({
        rate: 0, // kbps
        latency: 0, // ms
        sats: 0,
        signal: 0 // 0-100
    });
    
    const intervalRef = useRef<any>(null);

    useEffect(() => {
        if (isOpen) {
            setLocalConfig(config);
            if (config.enabled) {
                setConnectionState('STREAMING');
                startSimulation();
            } else {
                setConnectionState('IDLE');
                stopSimulation();
            }
        } else {
            stopSimulation();
        }
    }, [isOpen, config]);

    const startSimulation = () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = setInterval(() => {
            setStreamStats(prev => ({
                rate: 12 + (Math.random() * 2),
                latency: 40 + (Math.random() * 20),
                sats: 32 + Math.floor(Math.random() * 3),
                signal: Math.min(100, Math.max(80, 90 + (Math.random() * 10 - 5)))
            }));
        }, 1000);
    };

    const stopSimulation = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        setStreamStats({ rate: 0, latency: 0, sats: 0, signal: 0 });
    };

    const handleConnect = () => {
        setConnectionState('CONNECTING');
        // Simulate handshake
        setTimeout(() => {
            // Simple validation simulation
            if (localConfig.host && localConfig.mountpoint) {
                setConnectionState('STREAMING');
                onUpdate({ ...localConfig, enabled: true });
                startSimulation();
            } else {
                setConnectionState('ERROR');
            }
        }, 1500);
    };

    const handleDisconnect = () => {
        setConnectionState('IDLE');
        stopSimulation();
        onUpdate({ ...localConfig, enabled: false });
    };

    const handleChange = (key: keyof RtkConfig, value: any) => {
        setLocalConfig(prev => ({ ...prev, [key]: value }));
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-[600px] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col">
                
                {/* Header */}
                <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-emerald-900/30 rounded-lg text-emerald-400 border border-emerald-500/30">
                            <Satellite className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-white uppercase tracking-wider">RTK / NTRIP 配置</h2>
                            <div className="flex items-center gap-2 text-xs font-mono text-slate-400 mt-0.5">
                                <Globe className="w-3 h-3" /> Real-time Kinematic Positioning
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full text-slate-500 hover:text-white">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 p-6">
                    {/* Status Dashboard */}
                    <div className="mb-6 bg-slate-950/50 rounded-xl border border-slate-800 p-4 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <Radio className="w-24 h-24 text-white" />
                        </div>
                        
                        <div className="flex justify-between items-start relative z-10 mb-4">
                            <div>
                                <div className="text-xs font-bold text-slate-500 uppercase mb-1">连接状态 (STATUS)</div>
                                <div className={`text-xl font-black tracking-wide ${
                                    connectionState === 'STREAMING' ? 'text-emerald-400' :
                                    connectionState === 'CONNECTING' ? 'text-yellow-400' :
                                    connectionState === 'ERROR' ? 'text-red-400' : 'text-slate-400'
                                }`}>
                                    {connectionState === 'STREAMING' ? 'RTK FIXED (NTRIP)' :
                                     connectionState === 'CONNECTING' ? 'CONNECTING...' :
                                     connectionState === 'ERROR' ? 'CONNECTION FAILED' : 'DISCONNECTED'}
                                </div>
                            </div>
                            {connectionState === 'STREAMING' && (
                                <div className="text-right">
                                    <div className="text-xs font-bold text-slate-500 uppercase mb-1">Base Station</div>
                                    <div className="text-sm font-mono text-white bg-slate-800 px-2 py-1 rounded border border-slate-700">
                                        ID: 4201_BJ_NW
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Meters */}
                        <div className="grid grid-cols-4 gap-2 relative z-10">
                            <div className="bg-slate-900 border border-slate-700 rounded p-2 text-center">
                                <div className="text-[9px] text-slate-500 uppercase mb-1">Correction Rate</div>
                                <div className="text-emerald-400 font-mono font-bold text-sm">{streamStats.rate.toFixed(1)} <span className="text-[9px]">kb/s</span></div>
                            </div>
                            <div className="bg-slate-900 border border-slate-700 rounded p-2 text-center">
                                <div className="text-[9px] text-slate-500 uppercase mb-1">Latency</div>
                                <div className="text-yellow-400 font-mono font-bold text-sm">{streamStats.latency.toFixed(0)} <span className="text-[9px]">ms</span></div>
                            </div>
                            <div className="bg-slate-900 border border-slate-700 rounded p-2 text-center">
                                <div className="text-[9px] text-slate-500 uppercase mb-1">Base Sats</div>
                                <div className="text-cyan-400 font-mono font-bold text-sm">{streamStats.sats}</div>
                            </div>
                            <div className="bg-slate-900 border border-slate-700 rounded p-2 flex flex-col justify-center gap-1">
                                <div className="text-[9px] text-slate-500 uppercase text-center">Signal</div>
                                <div className="flex items-end justify-center gap-0.5 h-4">
                                    {[1,2,3,4,5].map(i => (
                                        <div 
                                            key={i} 
                                            className={`w-1.5 rounded-sm ${streamStats.signal > i*20 ? 'bg-emerald-500' : 'bg-slate-700'}`}
                                            style={{ height: `${i*20}%` }}
                                        ></div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Configuration Form */}
                    <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-4">
                            <div className="col-span-2">
                                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Caster Host / IP</label>
                                <div className="relative">
                                    <Server className="absolute left-3 top-2.5 w-4 h-4 text-slate-600" />
                                    <input 
                                        type="text" 
                                        value={localConfig.host}
                                        onChange={(e) => handleChange('host', e.target.value)}
                                        disabled={connectionState === 'STREAMING'}
                                        className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-sm text-white focus:border-emerald-500 outline-none font-mono disabled:opacity-50"
                                        placeholder="rtk.qianxun.com"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Port</label>
                                <input 
                                    type="number" 
                                    value={localConfig.port}
                                    onChange={(e) => handleChange('port', parseInt(e.target.value))}
                                    disabled={connectionState === 'STREAMING'}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-emerald-500 outline-none font-mono disabled:opacity-50"
                                    placeholder="8001"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Mountpoint</label>
                            <input 
                                type="text" 
                                value={localConfig.mountpoint}
                                onChange={(e) => handleChange('mountpoint', e.target.value)}
                                disabled={connectionState === 'STREAMING'}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-emerald-500 outline-none font-mono disabled:opacity-50"
                                placeholder="RTK_MSM4_ITRF2014"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Username</label>
                                <input 
                                    type="text" 
                                    value={localConfig.username || ''}
                                    onChange={(e) => handleChange('username', e.target.value)}
                                    disabled={connectionState === 'STREAMING'}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-emerald-500 outline-none disabled:opacity-50"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Password</label>
                                <input 
                                    type="password" 
                                    value={localConfig.password || ''}
                                    onChange={(e) => handleChange('password', e.target.value)}
                                    disabled={connectionState === 'STREAMING'}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2 px-3 text-sm text-white focus:border-emerald-500 outline-none disabled:opacity-50"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="p-4 border-t border-slate-800 bg-slate-950/50 flex gap-3">
                    <button 
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors font-bold text-xs"
                    >
                        关闭 (CLOSE)
                    </button>
                    {connectionState === 'STREAMING' ? (
                        <button 
                            onClick={handleDisconnect}
                            className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-lg shadow-red-900/20 transition-all flex items-center justify-center gap-2"
                        >
                            <Shield className="w-4 h-4" /> 断开连接 (DISCONNECT)
                        </button>
                    ) : (
                        <button 
                            onClick={handleConnect}
                            disabled={connectionState === 'CONNECTING'}
                            className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {connectionState === 'CONNECTING' ? <Activity className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                            {connectionState === 'CONNECTING' ? '连接中 (CONNECTING...)' : '连接 RTK 服务 (CONNECT)'}
                        </button>
                    )}
                </div>

            </div>
        </div>
    );
};
