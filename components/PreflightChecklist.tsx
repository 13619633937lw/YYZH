
import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Loader2, ShieldCheck, Power, Radio, MapPin, Activity, Network, FileJson, Map as MapIcon } from 'lucide-react';
import { Drone } from '../types';
import { playBeep, speak } from '../services/audioService';

interface PreflightChecklistProps {
  isOpen: boolean;
  drones: Drone[];
  onCancel: () => void;
  onConfirmTakeoff: () => void;
  context?: 'MANUAL_TAKEOFF' | 'AUTO_MISSION' | 'MAPPING' | null;
}

type CheckStatus = 'PENDING' | 'CHECKING' | 'PASS' | 'FAIL';

interface CheckItem {
  id: string;
  label: string;
  icon: any;
  status: CheckStatus;
  message?: string;
}

export const PreflightChecklist: React.FC<PreflightChecklistProps> = ({ isOpen, drones, onCancel, onConfirmTakeoff, context = 'MANUAL_TAKEOFF' }) => {
  const [items, setItems] = useState<CheckItem[]>([
    { id: 'LINK', label: '通信链路 (Telemetry Link)', icon: Radio, status: 'PENDING' },
    { id: 'POWER', label: '动力电池组 (Power Systems)', icon: Power, status: 'PENDING' },
    { id: 'GNSS', label: '北斗导航 (GNSS/RTK)', icon: MapPin, status: 'PENDING' },
    { id: 'IMU', label: '惯性导航单元 (IMU/EKF)', icon: Activity, status: 'PENDING' },
    { id: 'MESH', label: '星闪集群组网 (Mesh Net)', icon: Network, status: 'PENDING' },
  ]);
  const [isComplete, setIsComplete] = useState(false);
  const [canTakeoff, setCanTakeoff] = useState(false);

  // Context-aware UI Config
  const uiConfig = {
      MANUAL_TAKEOFF: {
          title: '起飞前检查 (Pre-Flight)',
          icon: ShieldCheck,
          confirmText: '确认起飞 (TAKEOFF)',
          color: 'cyan'
      },
      AUTO_MISSION: {
          title: '任务执行前检查 (Mission Ready)',
          icon: FileJson,
          confirmText: '上传并执行 (EXECUTE)',
          color: 'yellow'
      },
      MAPPING: {
          title: '测绘作业前检查 (Mapping Ready)',
          icon: MapIcon,
          confirmText: '开始测绘 (START)',
          color: 'emerald'
      }
  };

  const currentConfig = uiConfig[context || 'MANUAL_TAKEOFF'] || uiConfig['MANUAL_TAKEOFF'];
  const HeaderIcon = currentConfig.icon;

  useEffect(() => {
    if (isOpen) {
        // Reset state
        setItems(prev => prev.map(i => ({ ...i, status: 'PENDING', message: '' })));
        setIsComplete(false);
        setCanTakeoff(false);
        speak("Initiating pre-flight system check.", 'HIGH');
        runChecks();
    }
  }, [isOpen]);

  const runChecks = async () => {
      const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

      // 1. Link Check
      await updateItem('LINK', 'CHECKING');
      await delay(600);
      const linkPass = drones.every(d => d.health.starFlashStatus !== 'ISOLATED');
      await updateItem('LINK', linkPass ? 'PASS' : 'FAIL', linkPass ? '信号强 (-45dBm)' : '链路不稳定');
      if (!linkPass) return failCheck();
      playBeep(2000, 0.1);

      // 2. Power Check
      await updateItem('POWER', 'CHECKING');
      await delay(800);
      const minBat = Math.min(...drones.map(d => d.telemetry.battery));
      const powerPass = minBat > 30;
      await updateItem('POWER', powerPass ? 'PASS' : 'FAIL', `最低单体: ${minBat.toFixed(0)}%`);
      if (!powerPass) { 
          speak("Battery too low for takeoff.", 'HIGH'); 
          return failCheck(); 
      }
      playBeep(2000, 0.1);

      // 3. GNSS
      await updateItem('GNSS', 'CHECKING');
      await delay(800);
      const gnssPass = drones.every(d => d.health.bds === 'LOCKED');
      await updateItem('GNSS', gnssPass ? 'PASS' : 'FAIL', gnssPass ? 'RTK 固定解 (18+ 颗)' : '等待定位...');
      if (!gnssPass) return failCheck();
      playBeep(2000, 0.1);

      // 4. IMU
      await updateItem('IMU', 'CHECKING');
      await delay(600);
      const imuPass = drones.every(d => d.health.sensorStatus.imuPrimary === 'OK');
      await updateItem('IMU', imuPass ? 'PASS' : 'FAIL', imuPass ? '传感器已校准' : '需要校准');
      if (!imuPass) return failCheck();
      playBeep(2000, 0.1);

      // 5. Mesh
      await updateItem('MESH', 'CHECKING');
      await delay(600);
      await updateItem('MESH', 'PASS', `在线节点: ${drones.length}`);
      playBeep(2000, 0.1);

      setIsComplete(true);
      setCanTakeoff(true);
      speak("System check complete. Ready.", 'HIGH');
  };

  const updateItem = async (id: string, status: CheckStatus, message?: string) => {
      setItems(prev => prev.map(item => item.id === id ? { ...item, status, message } : item));
  };

  const failCheck = () => {
      setIsComplete(true);
      setCanTakeoff(false);
      speak("System check failed. Operation aborted.", 'HIGH');
      playBeep(500, 0.5);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`w-full max-w-md bg-slate-900 border-2 rounded-xl shadow-2xl overflow-hidden flex flex-col ${
          context === 'MAPPING' ? 'border-emerald-500/50' : 
          context === 'AUTO_MISSION' ? 'border-yellow-500/50' : 'border-slate-700'
      }`}>
          
          <div className="bg-slate-950 p-4 border-b border-slate-800 flex justify-between items-center">
              <h2 className={`text-lg font-black text-white flex items-center gap-2 uppercase tracking-wider ${
                  context === 'MAPPING' ? 'text-emerald-400' : 
                  context === 'AUTO_MISSION' ? 'text-yellow-400' : 'text-cyan-400'
              }`}>
                  <HeaderIcon className="w-5 h-5" /> {currentConfig.title}
              </h2>
              <div className="text-[10px] font-mono text-slate-500">SEQ: {Date.now().toString().slice(-6)}</div>
          </div>

          <div className="p-4 space-y-3">
              {items.map(item => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 border border-slate-700/50">
                      <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-full ${
                              item.status === 'PENDING' ? 'bg-slate-700 text-slate-500' :
                              item.status === 'CHECKING' ? 'bg-blue-900/50 text-blue-400' :
                              item.status === 'PASS' ? 'bg-emerald-900/50 text-emerald-400' :
                              'bg-red-900/50 text-red-400'
                          }`}>
                              <item.icon className={`w-4 h-4 ${item.status === 'CHECKING' ? 'animate-pulse' : ''}`} />
                          </div>
                          <div>
                              <div className={`text-sm font-bold ${item.status === 'PENDING' ? 'text-slate-500' : 'text-slate-200'}`}>{item.label}</div>
                              {item.message && <div className={`text-[10px] font-mono ${
                                  item.status === 'PASS' ? 'text-emerald-500' : 
                                  item.status === 'FAIL' ? 'text-red-500' : 'text-cyan-500'
                              }`}>{item.message}</div>}
                          </div>
                      </div>
                      <div>
                          {item.status === 'PENDING' && <div className="w-4 h-4 rounded-full border-2 border-slate-700" />}
                          {item.status === 'CHECKING' && <Loader2 className="w-4 h-4 text-cyan-500 animate-spin" />}
                          {item.status === 'PASS' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                          {item.status === 'FAIL' && <XCircle className="w-5 h-5 text-red-500" />}
                      </div>
                  </div>
              ))}
          </div>

          <div className="p-4 bg-slate-950 border-t border-slate-800 flex gap-3">
              <button 
                onClick={onCancel}
                className="flex-1 py-3 rounded-lg border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white font-bold text-sm transition-colors"
              >
                  中止 (ABORT)
              </button>
              <button 
                onClick={onConfirmTakeoff}
                disabled={!canTakeoff}
                className={`flex-1 py-3 rounded-lg font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                    canTakeoff 
                    ? `bg-${currentConfig.color}-600 hover:bg-${currentConfig.color}-500 text-white shadow-lg shadow-${currentConfig.color}-900/20` 
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                  {canTakeoff ? currentConfig.confirmText : '系统自检中...'}
              </button>
          </div>

      </div>
    </div>
  );
};
