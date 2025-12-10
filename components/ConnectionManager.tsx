
import React, { useState } from 'react';
import { Radio, Cpu, Wifi, Activity, CheckCircle2, AlertOctagon, Terminal, Loader2 } from 'lucide-react';

interface ConnectionManagerProps {
  isOpen: boolean;
  onConnect: (mode: 'SIMULATION' | 'HARDWARE') => void;
  logoSrc: string; // Added prop
}

export const ConnectionManager: React.FC<ConnectionManagerProps> = ({ isOpen, onConnect, logoSrc }) => {
  const [selectedMode, setSelectedMode] = useState<'SIMULATION' | 'HARDWARE'>('SIMULATION');
  const [isBooting, setIsBooting] = useState(false);
  const [bootLogs, setBootLogs] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleConnect = () => {
    setIsBooting(true);
    setBootLogs(['> INITIALIZING KERNEL...', '> CHECKING INTEGRITY...']);
    
    const sequence = selectedMode === 'SIMULATION' 
      ? [
          '> LOADING PHYSICS ENGINE...',
          '> GENERATING VIRTUAL ENVIRONMENT...',
          '> SIMULATION TWIN READY.'
        ]
      : [
          '> DETECTING STARFLASH INTERFACE...',
          '> BINDING UART0 @ 1500000 BAUD...',
          '> WAITING FOR HEARTBEAT...',
          '> LINK ESTABLISHED.'
        ];

    let i = 0;
    const interval = setInterval(() => {
        if (i < sequence.length) {
            setBootLogs(prev => [...prev, sequence[i]]);
            i++;
        } else {
            clearInterval(interval);
            setTimeout(() => {
                onConnect(selectedMode);
                setIsBooting(false);
            }, 500);
        }
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-[200] bg-slate-950 flex flex-col items-center justify-center p-4">
      
      {/* Background Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(34,211,238,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,0.05)_1px,transparent_1px)] bg-[size:40px_40px]"></div>

      <div className="relative z-10 w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-[0_0_100px_rgba(34,211,238,0.1)] overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Panel: Logo & Info */}
        <div className="w-full md:w-1/3 bg-slate-950 p-6 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col justify-between">
            <div>
                <div className="flex justify-center md:justify-start">
                    <img 
                        src={logoSrc} 
                        alt="Logo"
                        className="w-24 h-auto rounded-lg mb-6 object-contain bg-slate-800/30 border border-slate-700/50" 
                    />
                </div>
                <h1 className="text-3xl font-black text-white tracking-widest mb-2">云翼<span className="text-cyan-500">智航</span></h1>
                <p className="text-sm text-slate-400 font-mono tracking-wide">FLY SPACE GCS | OpenHarmony 6.0</p>
            </div>
            <div className="mt-8 md:mt-0">
                 <div className="text-[10px] text-slate-600 font-bold uppercase mb-2">System Status</div>
                 <div className="flex items-center gap-2 text-xs text-emerald-500 font-mono">
                     <CheckCircle2 className="w-3 h-3" /> KERNEL OK
                 </div>
                 <div className="flex items-center gap-2 text-xs text-emerald-500 font-mono mt-1">
                     <CheckCircle2 className="w-3 h-3" /> NPU READY
                 </div>
            </div>
        </div>

        {/* Right Panel: Selection */}
        <div className="flex-1 p-6 md:p-8 flex flex-col">
            
            {!isBooting ? (
                <>
                    <h2 className="text-lg font-bold text-white mb-6 uppercase tracking-wider">Select Operation Mode</h2>
                    
                    <div className="space-y-4 mb-8">
                        <button 
                            onClick={() => setSelectedMode('SIMULATION')}
                            className={`w-full p-4 rounded-xl border flex items-center gap-4 transition-all group text-left ${selectedMode === 'SIMULATION' ? 'bg-cyan-900/20 border-cyan-500 ring-1 ring-cyan-500/50' : 'bg-slate-800/50 border-slate-700 hover:bg-slate-800'}`}
                        >
                            <div className={`p-3 rounded-lg ${selectedMode === 'SIMULATION' ? 'bg-cyan-500 text-slate-900' : 'bg-slate-700 text-slate-400'}`}>
                                <Cpu className="w-6 h-6" />
                            </div>
                            <div>
                                <div className={`font-bold ${selectedMode === 'SIMULATION' ? 'text-white' : 'text-slate-300'}`}>Digital Twin Simulation</div>
                                <div className="text-xs text-slate-500 mt-0.5">Virtual environment, Software-in-the-Loop (SITL).</div>
                            </div>
                        </button>

                        <button 
                            onClick={() => setSelectedMode('HARDWARE')}
                            className={`w-full p-4 rounded-xl border flex items-center gap-4 transition-all group text-left ${selectedMode === 'HARDWARE' ? 'bg-emerald-900/20 border-emerald-500 ring-1 ring-emerald-500/50' : 'bg-slate-800/50 border-slate-700 hover:bg-slate-800'}`}
                        >
                            <div className={`p-3 rounded-lg ${selectedMode === 'HARDWARE' ? 'bg-emerald-500 text-slate-900' : 'bg-slate-700 text-slate-400'}`}>
                                <Wifi className="w-6 h-6" />
                            </div>
                            <div>
                                <div className={`font-bold ${selectedMode === 'HARDWARE' ? 'text-white' : 'text-slate-300'}`}>Hardware Link</div>
                                <div className="text-xs text-slate-500 mt-0.5">Connect via StarFlash / Serial / UDP Bridge.</div>
                            </div>
                        </button>
                    </div>

                    <button 
                        onClick={handleConnect}
                        className="w-full py-4 bg-white text-slate-950 font-black uppercase tracking-widest rounded-lg hover:bg-cyan-400 transition-colors shadow-lg shadow-white/10"
                    >
                        Initialize System
                    </button>
                </>
            ) : (
                <div className="flex-1 flex flex-col h-full">
                    <div className="flex-1 bg-black rounded-lg border border-slate-800 p-4 font-mono text-xs text-emerald-500 overflow-hidden flex flex-col relative">
                        {bootLogs.map((log, i) => (
                            <div key={i} className="mb-1">{log}</div>
                        ))}
                        <div className="absolute bottom-4 left-4 flex items-center gap-2 text-slate-500">
                             <Loader2 className="w-3 h-3 animate-spin" /> SYSTEM BOOTING...
                        </div>
                    </div>
                </div>
            )}

        </div>
      </div>
    </div>
  );
};
