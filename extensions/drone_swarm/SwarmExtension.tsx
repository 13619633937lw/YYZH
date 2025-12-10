
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Play, Pause, Grid, Music, Wifi, UploadCloud, AlertTriangle, Layers, Settings, Database, Activity } from 'lucide-react';
import { SwarmEditor } from './components/SwarmEditor';
import { FleetDashboard } from './components/FleetDashboard';
import { LightShowProject } from './types';

// Mock Data
const MOCK_PROJECT: LightShowProject = {
    id: 'ds_proj_001',
    name: 'New Year Countdown 2025',
    duration: 300,
    droneCount: 500,
    frames: [],
    lastModified: Date.now()
};

export const SwarmExtension: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [activeTab, setActiveTab] = useState<'FLEET' | 'EDITOR' | 'DATA'>('FLEET');
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [swarmStatus, setSwarmStatus] = useState({ online: 498, total: 500, ready: true });

    // Playback Loop
    useEffect(() => {
        let interval: any;
        if (isPlaying) {
            interval = setInterval(() => {
                setCurrentTime(prev => prev + 100); // 100ms ticks
            }, 100);
        }
        return () => clearInterval(interval);
    }, [isPlaying]);

    return (
        <div className="fixed inset-0 z-[9999] flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            {/* Slide-in Panel */}
            <div className="w-[90vw] md:w-[1200px] h-full bg-slate-950 border-l border-slate-700 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                
                {/* Header */}
                <div className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/50 shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="p-2 bg-purple-600/20 text-purple-400 rounded-lg border border-purple-500/30">
                            <Grid className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-white tracking-widest uppercase">
                                集群灯光秀控制台 <span className="text-purple-500 text-sm align-super">PRO</span>
                            </h1>
                            <div className="flex items-center gap-4 text-xs font-mono text-slate-500">
                                <span className="flex items-center gap-1"><Wifi className="w-3 h-3 text-emerald-500"/> MESH: STABLE</span>
                                <span className="flex items-center gap-1"><Layers className="w-3 h-3"/> NODES: {swarmStatus.online}/{swarmStatus.total}</span>
                            </div>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                        <button className="px-4 py-2 bg-slate-800 text-slate-300 hover:text-white rounded font-bold text-xs border border-slate-700 transition-colors">
                            EMERGENCY HALT
                        </button>
                        <button onClick={onClose} className="p-2 text-slate-500 hover:text-white rounded-full hover:bg-slate-800 transition-colors">
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-800 bg-slate-900/30 shrink-0">
                    <button
                        onClick={() => setActiveTab('FLEET')}
                        className={`px-8 py-4 text-sm font-bold tracking-wider transition-all flex items-center gap-2 ${
                            activeTab === 'FLEET' 
                            ? 'text-cyan-400 border-b-2 border-cyan-500 bg-cyan-900/10' 
                            : 'text-slate-500 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <Activity className="w-4 h-4" /> FLEET MONITOR
                    </button>
                    <button
                        onClick={() => setActiveTab('EDITOR')}
                        className={`px-8 py-4 text-sm font-bold tracking-wider transition-all flex items-center gap-2 ${
                            activeTab === 'EDITOR' 
                            ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-900/10' 
                            : 'text-slate-500 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <Grid className="w-4 h-4" /> 3D EDITOR
                    </button>
                    <button
                        onClick={() => setActiveTab('DATA')}
                        className={`px-8 py-4 text-sm font-bold tracking-wider transition-all flex items-center gap-2 ${
                            activeTab === 'DATA' 
                            ? 'text-emerald-400 border-b-2 border-emerald-500 bg-emerald-900/10' 
                            : 'text-slate-500 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <Database className="w-4 h-4" /> LOGS & DATA
                    </button>
                </div>

                {/* Main Content Area */}
                <div className="flex-1 overflow-hidden relative bg-slate-950">
                    {activeTab === 'FLEET' && (
                        <div className="h-full animate-in fade-in zoom-in-95 duration-200">
                            <FleetDashboard />
                        </div>
                    )}

                    {activeTab === 'EDITOR' && (
                        <div className="h-full flex overflow-hidden animate-in fade-in duration-200">
                            {/* Left: 3D View / Monitor */}
                            <div className="flex-1 p-4 relative bg-slate-900/20 flex flex-col gap-4">
                                <div className="flex-1 bg-black rounded-xl border border-slate-800 overflow-hidden relative">
                                    <SwarmEditor project={MOCK_PROJECT} currentTime={currentTime} />
                                    
                                    {/* Overlay HUD */}
                                    <div className="absolute top-4 left-4 font-mono text-xs text-purple-400 bg-black/50 px-2 py-1 rounded border border-purple-500/30">
                                        Frame: {(currentTime / 1000 * 30).toFixed(0)} | T: {(currentTime/1000).toFixed(1)}s
                                    </div>
                                </div>
                                
                                {/* Timeline Controls */}
                                <div className="h-24 bg-slate-900 border border-slate-700 rounded-xl p-4 flex flex-col justify-center gap-2 shrink-0">
                                    <input 
                                        type="range" 
                                        min="0" max={MOCK_PROJECT.duration * 1000} 
                                        value={currentTime}
                                        onChange={(e) => setCurrentTime(parseInt(e.target.value))}
                                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                    />
                                    <div className="flex justify-center gap-4">
                                        <button 
                                            onClick={() => setIsPlaying(!isPlaying)}
                                            className="p-3 bg-purple-600 hover:bg-purple-500 text-white rounded-full shadow-lg shadow-purple-900/30 transition-transform active:scale-95"
                                        >
                                            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-1" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Right: Sidebar Panel */}
                            <div className="w-80 bg-slate-900 border-l border-slate-800 p-6 flex flex-col gap-6 shrink-0">
                                {/* Project Info */}
                                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                                    <div className="text-[10px] text-slate-500 uppercase font-bold mb-2">Current Project</div>
                                    <h3 className="text-white font-bold mb-1 truncate">{MOCK_PROJECT.name}</h3>
                                    <div className="flex justify-between text-xs text-slate-400 font-mono">
                                        <span>{MOCK_PROJECT.droneCount} Drones</span>
                                        <span>{(MOCK_PROJECT.duration/60).toFixed(1)} Min</span>
                                    </div>
                                </div>

                                {/* Status Grid */}
                                <div className="flex-1 overflow-hidden flex flex-col">
                                    <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4 text-yellow-500" />
                                        Node Health Preview
                                    </h4>
                                    <div className="flex-1 overflow-y-auto pr-1">
                                        <div className="grid grid-cols-5 gap-1">
                                            {Array.from({ length: 100 }).map((_, i) => (
                                                <div 
                                                    key={i} 
                                                    className={`w-full pb-[100%] rounded-sm relative ${i > 95 ? 'bg-red-500/50' : 'bg-emerald-500/50'}`}
                                                    title={`Drone #${i+1}`}
                                                ></div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="text-[10px] text-slate-500 mt-2 text-right">Showing 100 samples</div>
                                </div>

                                {/* Actions */}
                                <div className="mt-auto space-y-3 shrink-0">
                                    <button className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 transition-all">
                                        <UploadCloud className="w-4 h-4" /> UPLOAD TO FLEET
                                    </button>
                                    <button className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-purple-900/20 transition-all">
                                        <Music className="w-4 h-4" /> START SHOW
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'DATA' && (
                        <div className="w-full h-full flex items-center justify-center text-slate-600 font-mono animate-in fade-in zoom-in-95 duration-200">
                            <div className="text-center">
                                <Database className="w-16 h-16 mx-auto mb-4 opacity-20" />
                                <p>DATA ANALYTICS MODULE</p>
                                <span className="text-xs bg-slate-800 px-2 py-1 rounded mt-2 inline-block">COMING SOON</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
