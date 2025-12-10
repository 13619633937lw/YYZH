
import React, { useState, useEffect, useRef } from 'react';
import { Gamepad2, X, Signal, Battery, Sliders, ToggleLeft, ToggleRight, RadioReceiver } from 'lucide-react';
import { TelemetryData } from '../types';
import { droneSdk } from '../services/droneSdk';

interface RcMonitorDialogProps {
    isOpen: boolean;
    onClose: () => void;
    telemetry: TelemetryData;
    droneId: string;
}

export const RcMonitorDialog: React.FC<RcMonitorDialogProps> = ({ isOpen, onClose, telemetry, droneId }) => {
    const [isOverrideActive, setIsOverrideActive] = useState(false);
    const [channels, setChannels] = useState<number[]>([]);
    
    // Initial sync
    useEffect(() => {
        if (isOpen && telemetry.rc) {
            setChannels(telemetry.rc.channels);
        }
    }, [isOpen]);

    // Live update when not overriding
    useEffect(() => {
        if (isOpen && !isOverrideActive && telemetry.rc) {
            setChannels(telemetry.rc.channels);
        }
    }, [isOpen, telemetry.rc, isOverrideActive]);

    const handleOverrideToggle = (active: boolean) => {
        setIsOverrideActive(active);
        // Reset to neutral if activating
        if (active) {
            const neutral = [1500, 1500, 1000, 1500, 1000, 1000, 1000, 1000];
            setChannels(neutral);
            droneSdk.executeCommand('RC_OVERRIDE', { droneId, channels: neutral, active: true });
        } else {
            droneSdk.executeCommand('RC_OVERRIDE', { droneId, active: false });
        }
    };

    const handleStickMove = (stick: 'LEFT' | 'RIGHT', x: number, y: number) => {
        if (!isOverrideActive) return;
        
        // Map stick input (-1 to 1) to PWM (1000-2000)
        // Left Stick (Mode 2): X = Yaw (Ch4), Y = Throttle (Ch3)
        // Right Stick (Mode 2): X = Roll (Ch1), Y = Pitch (Ch2)
        
        const newChannels = [...channels];
        
        if (stick === 'LEFT') {
            newChannels[3] = 1500 + (x * 500); // Yaw
            newChannels[2] = 1500 - (y * 500); // Throttle (Up is -Y in screen coords usually, depends on component)
            // Correction: Throttle 0 is bottom. -1 y is bottom. 
            // Stick input convention: y from -1 (bottom) to 1 (top).
            // Here assuming standard cartesian input: y=1 top.
            // Throttle: 1000 + ((y + 1) / 2) * 1000
        } else {
            newChannels[0] = 1500 + (x * 500); // Roll
            newChannels[1] = 1500 + (y * 500); // Pitch (Up is pull back? No, Up is pitch down usually. Or standard mapping)
            // Let's stick to standard: Up/Forward (y=1) -> 1500-2000 (Pitch down? usually lower PWM is pitch forward/down depending on setup)
            // Standard Plane: Pull back (y=-1) -> Pitch Up. 
            // Let's map directly: Y=1 -> 2000.
        }
        
        setChannels(newChannels);
        droneSdk.executeCommand('RC_OVERRIDE', { droneId, channels: newChannels, active: true });
    };

    if (!isOpen) return null;

    const rc = telemetry.rc || { channels: [1500,1500,1000,1500,1000,1000,1000,1000], rssi: 0, voltage: 0, protocol: 'N/A' };

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-[800px] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
                
                {/* Header */}
                <div className="p-4 bg-slate-950 border-b border-slate-800 flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <div className="p-2 bg-indigo-900/30 rounded-lg text-indigo-400 border border-indigo-500/30">
                            <Gamepad2 className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-white uppercase tracking-wider">遥控监视器 (RC Monitor)</h2>
                            <div className="flex items-center gap-4 text-xs font-mono text-slate-400 mt-1">
                                <span className="flex items-center gap-1"><Signal className="w-3 h-3" /> RSSI: {rc.rssi.toFixed(0)}%</span>
                                <span className="flex items-center gap-1"><Battery className="w-3 h-3" /> {rc.voltage.toFixed(1)}V</span>
                                <span className="flex items-center gap-1"><RadioReceiver className="w-3 h-3" /> {rc.protocol}</span>
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full text-slate-500 hover:text-white">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Main Content */}
                <div className="flex-1 p-6 grid grid-cols-3 gap-6">
                    
                    {/* Left Stick (Throttle/Yaw) */}
                    <StickPad 
                        label="LEFT STICK (Mode 2)" 
                        xAxisLabel="YAW" 
                        yAxisLabel="THR" 
                        xValue={(channels[3] - 1500) / 500} 
                        yValue={(channels[2] - 1500) / 500} 
                        interactive={isOverrideActive}
                        onChange={(x, y) => {
                            const newCh = [...channels];
                            newCh[3] = 1500 + x * 500;
                            // Throttle mapping: stick Y (-1 to 1) -> 1000 to 2000
                            newCh[2] = 1500 + y * 500;
                            setChannels(newCh);
                            droneSdk.executeCommand('RC_OVERRIDE', { droneId, channels: newCh, active: true });
                        }}
                    />

                    {/* Channel Bars */}
                    <div className="flex flex-col gap-3 justify-center">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-slate-400">CHANNEL OUTPUTS</span>
                            <button 
                                onClick={() => handleOverrideToggle(!isOverrideActive)}
                                className={`text-[10px] font-bold px-2 py-1 rounded border transition-colors flex items-center gap-1 ${isOverrideActive ? 'bg-red-900/30 text-red-400 border-red-500/50' : 'bg-slate-800 text-slate-400 border-slate-600'}`}
                            >
                                <Sliders className="w-3 h-3" />
                                {isOverrideActive ? 'OVERRIDE ACTIVE' : 'MONITOR ONLY'}
                            </button>
                        </div>
                        
                        {[
                            { name: 'ROLL', val: channels[0], ch: 1 },
                            { name: 'PITCH', val: channels[1], ch: 2 },
                            { name: 'THR', val: channels[2], ch: 3 },
                            { name: 'YAW', val: channels[3], ch: 4 },
                            { name: 'AUX1', val: channels[4], ch: 5 },
                            { name: 'AUX2', val: channels[5], ch: 6 },
                            { name: 'AUX3', val: channels[6], ch: 7 },
                            { name: 'AUX4', val: channels[7], ch: 8 },
                        ].map(item => (
                            <div key={item.ch} className="flex items-center gap-2">
                                <span className="text-[10px] font-mono text-slate-500 w-8 text-right">{item.name}</span>
                                <div className="flex-1 h-2 bg-slate-800 rounded-full relative overflow-hidden">
                                    {/* Center mark */}
                                    <div className="absolute left-1/2 top-0 w-px h-full bg-slate-600"></div>
                                    <div 
                                        className={`absolute h-full rounded-full transition-all duration-75 ${isOverrideActive ? 'bg-indigo-500' : 'bg-emerald-500'}`}
                                        style={{ 
                                            left: '0%', 
                                            width: `${((item.val - 1000) / 1000) * 100}%` 
                                        }}
                                    ></div>
                                </div>
                                <span className="text-[10px] font-mono text-white w-8">{item.val}</span>
                            </div>
                        ))}
                    </div>

                    {/* Right Stick (Pitch/Roll) */}
                    <StickPad 
                        label="RIGHT STICK (Mode 2)" 
                        xAxisLabel="ROLL" 
                        yAxisLabel="PIT" 
                        xValue={(channels[0] - 1500) / 500} 
                        yValue={(channels[1] - 1500) / 500} 
                        interactive={isOverrideActive}
                        onChange={(x, y) => {
                            const newCh = [...channels];
                            newCh[0] = 1500 + x * 500;
                            newCh[1] = 1500 + y * 500;
                            setChannels(newCh);
                            droneSdk.executeCommand('RC_OVERRIDE', { droneId, channels: newCh, active: true });
                        }}
                    />

                </div>
            </div>
        </div>
    );
};

const StickPad = ({ label, xAxisLabel, yAxisLabel, xValue, yValue, interactive, onChange }: any) => {
    const padRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleMove = (e: React.PointerEvent) => {
        if (!interactive || !isDragging || !padRef.current) return;
        
        const rect = padRef.current.getBoundingClientRect();
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        
        const dx = e.clientX - rect.left - centerX;
        const dy = rect.height - (e.clientY - rect.top) - centerY; // Invert Y so up is positive
        
        // Normalize to -1..1
        let normX = dx / (rect.width / 2);
        let normY = dy / (rect.height / 2);
        
        // Clamp
        normX = Math.max(-1, Math.min(1, normX));
        normY = Math.max(-1, Math.min(1, normY));
        
        onChange(normX, normY);
    };

    const handleUp = () => {
        setIsDragging(false);
        // Auto center (except Throttle usually, but for simplicity here we center everything or logic handled by parent)
        if (interactive) onChange(0, 0); 
    };

    return (
        <div className="flex flex-col items-center">
            <div 
                ref={padRef}
                className={`w-48 h-48 bg-slate-800 rounded-full border-2 relative ${interactive ? 'border-indigo-500/50 cursor-crosshair' : 'border-slate-700 cursor-default'}`}
                onPointerDown={(e) => { 
                    if(interactive) {
                        setIsDragging(true); 
                        (e.target as Element).setPointerCapture(e.pointerId);
                        handleMove(e);
                    }
                }}
                onPointerMove={handleMove}
                onPointerUp={(e) => { setIsDragging(false); if(yAxisLabel !== 'THR') handleUp(); (e.target as Element).releasePointerCapture(e.pointerId); }}
            >
                {/* Crosshairs */}
                <div className="absolute top-1/2 left-0 w-full h-px bg-slate-700"></div>
                <div className="absolute left-1/2 top-0 h-full w-px bg-slate-700"></div>
                
                {/* Stick */}
                <div 
                    className={`absolute w-6 h-6 rounded-full shadow-lg transform -translate-x-1/2 -translate-y-1/2 transition-transform duration-75 ${interactive ? 'bg-indigo-500 shadow-indigo-500/30' : 'bg-slate-500'}`}
                    style={{ 
                        left: `${50 + xValue * 50}%`, 
                        top: `${50 - yValue * 50}%` // Invert Y for display
                    }}
                ></div>
            </div>
            <div className="mt-4 text-center">
                <div className="text-xs font-bold text-slate-300">{label}</div>
                <div className="flex gap-4 justify-center text-[10px] font-mono text-slate-500 mt-1">
                    <span>{xAxisLabel}: {(xValue*100).toFixed(0)}%</span>
                    <span>{yAxisLabel}: {(yValue*100).toFixed(0)}%</span>
                </div>
            </div>
        </div>
    );
};
