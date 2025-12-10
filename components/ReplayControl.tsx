
import React, { useRef, useEffect } from 'react';
import { Play, Pause, FastForward, SkipBack, X, Clock, AlertCircle, Flag, MapPin } from 'lucide-react';
import { ReplaySession } from '../types';

interface ReplayControlProps {
    session: ReplaySession;
    currentTime: number; // offset in seconds
    isPlaying: boolean;
    playbackSpeed: number;
    onPlayPause: () => void;
    onSeek: (time: number) => void;
    onSpeedChange: (speed: number) => void;
    onClose: () => void;
}

export const ReplayControl: React.FC<ReplayControlProps> = ({
    session, currentTime, isPlaying, playbackSpeed, onPlayPause, onSeek, onSpeedChange, onClose
}) => {
    const sliderRef = useRef<HTMLInputElement>(null);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = Math.floor(seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    const getProgressPercent = () => {
        return (currentTime / session.duration) * 100;
    };

    return (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[90%] md:w-[600px] z-50 animate-in slide-in-from-bottom-10 fade-in duration-300">
            <div className="bg-slate-900/95 border border-slate-700 rounded-xl shadow-2xl overflow-hidden backdrop-blur-md">
                
                {/* Header */}
                <div className="px-4 py-2 border-b border-slate-800 bg-slate-950/80 flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-cyan-400" />
                        <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">飞行回放 (Flight Replay)</span>
                        <span className="text-[10px] text-slate-500 font-mono px-2 border-l border-slate-700 truncate max-w-[150px]">{session.name}</span>
                    </div>
                    <button onClick={onClose} className="p-1 text-slate-500 hover:text-white rounded hover:bg-slate-800 transition-colors">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Timeline Area */}
                <div className="p-4 relative">
                    {/* Events Markers Container */}
                    <div className="absolute top-2 left-4 right-4 h-4 pointer-events-none z-0">
                        {session.events.map((evt, i) => (
                            <div 
                                key={i}
                                className="absolute top-0 group pointer-events-auto cursor-pointer"
                                style={{ left: `${(evt.timestamp / session.duration) * 100}%`, transform: 'translateX(-50%)' }}
                                onClick={() => onSeek(evt.timestamp)}
                            >
                                <div className={`w-2 h-2 rounded-full ${
                                    evt.type === 'CRITICAL' ? 'bg-red-500' : 
                                    evt.type === 'WARNING' ? 'bg-yellow-500' : 'bg-cyan-500'
                                } hover:scale-125 transition-transform`}></div>
                                
                                {/* Tooltip */}
                                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-black/90 border border-slate-700 px-2 py-1 rounded text-[10px] text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                                    <div className={`font-bold ${
                                        evt.type === 'CRITICAL' ? 'text-red-400' : 
                                        evt.type === 'WARNING' ? 'text-yellow-400' : 'text-cyan-400'
                                    }`}>{evt.type}</div>
                                    <div>{evt.message}</div>
                                    <div className="text-slate-500 font-mono">@{formatTime(evt.timestamp)}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Slider */}
                    <input 
                        ref={sliderRef}
                        type="range" 
                        min="0" 
                        max={session.duration} 
                        step="0.1" 
                        value={currentTime} 
                        onChange={(e) => onSeek(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500 relative z-10 hover:accent-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                        style={{
                            background: `linear-gradient(to right, #06b6d4 0%, #06b6d4 ${getProgressPercent()}%, #1e293b ${getProgressPercent()}%, #1e293b 100%)`
                        }}
                    />
                    
                    <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-2">
                        <span>{formatTime(currentTime)}</span>
                        <span>-{formatTime(session.duration - currentTime)}</span>
                    </div>
                </div>

                {/* Controls */}
                <div className="px-4 pb-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <button 
                            onClick={onPlayPause} 
                            className={`w-10 h-10 rounded-full transition-all flex items-center justify-center ${isPlaying ? 'bg-amber-500 text-slate-900 hover:bg-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.4)]' : 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.4)]'}`}
                        >
                            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                        </button>
                        
                        <button 
                            onClick={() => onSeek(0)} 
                            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                            title="Restart"
                        >
                            <SkipBack className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex items-center gap-1 bg-slate-800/50 rounded-lg p-1 border border-slate-700">
                        {[1, 2, 5, 10].map(speed => (
                            <button 
                                key={speed} 
                                onClick={() => onSpeedChange(speed)}
                                className={`px-2 py-1 rounded text-[10px] font-bold font-mono transition-all ${playbackSpeed === speed ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
                            >
                                {speed}x
                            </button>
                        ))}
                    </div>
                </div>

            </div>
        </div>
    );
};
