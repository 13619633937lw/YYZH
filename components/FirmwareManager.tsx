
import React, { useState, useEffect } from 'react';
import { Cpu, Save, Terminal, AlertTriangle, CheckCircle, RefreshCw, X, HardDrive, Lock, ShieldCheck, Zap } from 'lucide-react';
import { FirmwareComponent } from '../types';
import { droneSdk } from '../services/droneSdk'; // Updated Import

interface FirmwareManagerProps {
  isOpen: boolean;
  onClose: () => void;
  components: FirmwareComponent[];
  onUpdate: (components: FirmwareComponent[]) => void;
}

export const MOCK_FIRMWARE: FirmwareComponent[] = [
    { id: '1', name: 'PX4 飞控核心栈', version: 'v1.14.0-stable', targetHW: 'STM32F7', status: 'MATCH', lastFlash: '2023-10-12' },
    { id: '2', name: 'OpenHarmony 内核', version: 'v6.0.0-LTS', targetHW: 'RK3588', status: 'MATCH', lastFlash: '2023-11-05' },
    { id: '3', name: 'NU4500 AI-SLAM Core', version: 'v2.1.0-Opt', targetHW: 'NU4500', status: 'MATCH', lastFlash: '2023-12-20' },
    { id: '4', name: 'RKNN 视觉模型库', version: 'v3.5.2-int8', targetHW: 'NPU', status: 'OUTDATED', lastFlash: '2023-09-15' },
];

export const FirmwareManager: React.FC<FirmwareManagerProps> = ({ isOpen, onClose, components, onUpdate }) => {
  // Removed local state 'components', using props instead
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
      if (isOpen) {
          setLogs(['> 初始化固件管理接口...', '> 通过 DAPLink 连接至 JTAG/SWD...', '> RK3588 Bootloader: 已解锁']);
      }
  }, [isOpen]);

  const addLog = (msg: string) => setLogs(prev => [...prev.slice(-15), `> ${msg}`]);

  const getStatusLabel = (status: string) => {
      switch(status) {
          case 'MATCH': return '版本匹配';
          case 'OUTDATED': return '版本过期';
          case 'MODIFIED': return '校验异常';
          default: return status;
      }
  };

  const handleFlash = (id: string) => {
      setSelectedId(id);
      setIsFlashing(true);
      setProgress(0);
      setLogs([]);
      addLog(`启动烧录序列 COMPONENT_ID: ${id}`);
      addLog("正在擦除扇区...");

      let p = 0;
      const interval = setInterval(() => {
          p += Math.random() * 5;
          if (p > 20 && p < 25) addLog("写入内存块 [0x08000000]...");
          if (p > 50 && p < 55) addLog("校验完整性哈希 (Checksum)...");
          if (p > 80 && p < 85) addLog("正在部署 NPU 权重文件...");
          
          if (p >= 100) {
              p = 100;
              clearInterval(interval);
              setIsFlashing(false);
              addLog("烧录完成. 哈希校验通过.");
              addLog("正在重启子系统...");
              
              // Trigger actual system reboot in simulation via SDK
              droneSdk.rebootSystem();
              
              // Update parent state
              const updatedComponents = components.map(c => c.id === id ? { ...c, status: 'MATCH', version: c.version.split('-')[0] + '-stable' } as FirmwareComponent : c);
              onUpdate(updatedComponents);
          }
          setProgress(p);
      }, 100);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
        <div className="w-full max-w-5xl h-[80vh] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl flex overflow-hidden">
            
            {/* Sidebar List */}
            <div className="w-1/3 border-r border-slate-800 flex flex-col bg-slate-900/50">
                <div className="p-4 border-b border-slate-800 flex justify-between items-center">
                    <div>
                        <h2 className="text-white font-bold flex items-center gap-2"><Cpu className="w-5 h-5 text-emerald-500" /> 固件中心</h2>
                        <div className="text-[10px] text-slate-500 font-mono">Firmware Lifecycle Mgmt</div>
                    </div>
                    <div className="flex gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span className="text-[10px] text-emerald-500 font-mono">在线</span>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    {components.map(comp => (
                        <button 
                            key={comp.id}
                            onClick={() => !isFlashing && setSelectedId(comp.id)}
                            disabled={isFlashing}
                            className={`w-full p-3 rounded border text-left transition-all ${
                                selectedId === comp.id 
                                ? 'bg-emerald-900/20 border-emerald-500/50' 
                                : 'bg-slate-800/40 border-slate-700/50 hover:bg-slate-800'
                            }`}
                        >
                            <div className="flex justify-between items-start mb-1">
                                <span className={`font-bold ${selectedId === comp.id ? 'text-white' : 'text-slate-300'}`}>{comp.name}</span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                                    comp.status === 'MATCH' ? 'bg-slate-700 text-slate-400' : 
                                    comp.status === 'OUTDATED' ? 'bg-yellow-900/30 text-yellow-400 border border-yellow-500/30' : 
                                    'bg-cyan-900/30 text-cyan-400 border border-cyan-500/30'
                                }`}>{getStatusLabel(comp.status)}</span>
                            </div>
                            <div className="flex justify-between items-end">
                                <div className="text-xs text-slate-500 font-mono">目标: {comp.targetHW}</div>
                                <div className="text-xs text-slate-400 font-mono">{comp.version}</div>
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Detail & Action Area */}
            <div className="flex-1 flex flex-col bg-slate-950 relative">
                <div className="absolute top-4 right-4 z-10">
                    <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full text-slate-500 hover:text-white"><X className="w-5 h-5"/></button>
                </div>

                {selectedId ? (
                    <div className="flex-1 flex flex-col p-8">
                        {(() => {
                            const comp = components.find(c => c.id === selectedId);
                            if (!comp) return null;
                            return (
                                <>
                                    <div className="mb-8">
                                        <div className="text-xs font-mono text-emerald-500 mb-2">组件 ID: {comp.id}</div>
                                        <h1 className="text-3xl font-black text-white mb-2">{comp.name}</h1>
                                        <div className="flex items-center gap-4 text-sm text-slate-400 font-mono">
                                            <span className="flex items-center gap-1"><HardDrive className="w-4 h-4" /> 硬件架构: {comp.targetHW}</span>
                                            <span className="flex items-center gap-1"><Lock className="w-4 h-4" /> 引导锁: 开启</span>
                                            <span className="flex items-center gap-1"><ShieldCheck className="w-4 h-4" /> 安全启动: 激活</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 mb-8">
                                        <div className="bg-slate-900 border border-slate-800 p-4 rounded-lg">
                                            <div className="text-xs text-slate-500 uppercase mb-1">当前版本</div>
                                            <div className="text-lg font-mono text-white">{comp.version}</div>
                                            <div className="text-xs text-slate-600 font-mono mt-1">SHA: a1b2...c3d4</div>
                                        </div>
                                        <div className="bg-slate-900 border border-slate-800 p-4 rounded-lg">
                                            <div className="text-xs text-slate-500 uppercase mb-1">上次烧录</div>
                                            <div className="text-lg font-mono text-white">{comp.lastFlash}</div>
                                            <div className="text-xs text-slate-600 font-mono mt-1">操作员: admin@gcs</div>
                                        </div>
                                    </div>

                                    {/* Action Box */}
                                    <div className="bg-slate-900/50 border border-slate-700 rounded-xl p-6 flex flex-col gap-4">
                                        <h3 className="text-white font-bold flex items-center gap-2"><Zap className="w-4 h-4 text-yellow-500"/> 操作面板 (Operations)</h3>
                                        
                                        {isFlashing ? (
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-xs font-mono text-emerald-400">
                                                    <span>正在烧录固件...</span>
                                                    <span>{progress.toFixed(1)}%</span>
                                                </div>
                                                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                                                    <div className="h-full bg-emerald-500 transition-all duration-100 ease-linear" style={{ width: `${progress}%` }}></div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex gap-4">
                                                <button 
                                                    onClick={() => handleFlash(comp.id)}
                                                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded flex items-center gap-2 transition-all shadow-lg shadow-emerald-900/20"
                                                >
                                                    <RefreshCw className="w-4 h-4" /> 
                                                    烧录 (FLASH)
                                                </button>
                                                <button className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded flex items-center gap-2 transition-all border border-slate-600">
                                                    <Save className="w-4 h-4" /> 
                                                    备份 (BACKUP)
                                                </button>
                                            </div>
                                        )}
                                        
                                        {/* Terminal Log */}
                                        <div className="mt-4 bg-black border border-slate-800 rounded p-4 font-mono text-xs h-40 overflow-y-auto custom-scrollbar">
                                            {logs.map((log, i) => (
                                                <div key={i} className="text-emerald-500/80">{log}</div>
                                            ))}
                                            {!isFlashing && logs.length === 0 && <span className="text-slate-700 animate-pulse">_等待指令输入_</span>}
                                        </div>
                                    </div>
                                </>
                            );
                        })()}
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-600 gap-4">
                        <Cpu className="w-16 h-16 opacity-20" />
                        <p className="font-mono text-sm">请选择左侧组件进行管理</p>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};
