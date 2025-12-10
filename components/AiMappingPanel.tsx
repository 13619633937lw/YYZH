
import React, { useState } from 'react';
import { MappingSession, MappingStatus, MappingSensorConfig } from '../types';
import { Map as MapIcon, Scan, Activity, Play, Pause, Square, Layers, Image as ImageIcon, BoxSelect, Cpu, Radio, Aperture, Sun, MoveVertical, ShieldAlert, Eye, Zap, AlertTriangle, Image as EnhanceIcon, Focus, Sliders, RefreshCw, X, Settings, Brain, Droplet, Palette, Sparkles, ArrowRight, Check } from 'lucide-react';

interface AiMappingPanelProps {
  session: MappingSession;
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
  onUpdateConfig: (overlap: number) => void;
  onUpdateSensorConfig?: (config: MappingSensorConfig) => void;
  onAnalyze?: () => void;
  onApplyOptimization?: () => void;
  onClose: () => void;
}

const SensorSlider = ({ label, value, min, max, unit = '', onChange, color = 'cyan', step = 1 }: any) => (
    <div className="mb-4">
        <div className="flex justify-between text-[10px] text-slate-400 mb-1 font-mono uppercase items-end">
            <span className="flex items-center gap-2">{label}</span>
            <span className={`text-${color}-400 font-bold`}>{value}{unit}</span>
        </div>
        <input 
            type="range" min={min} max={max} value={value} step={step}
            onChange={(e) => onChange(parseFloat(e.target.value))}
            className={`w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-${color}-500 hover:accent-${color}-400 transition-all`}
        />
    </div>
);

const ToggleSwitch = ({ label, checked, onChange, color = 'cyan' }: any) => (
    <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-300">{label}</span>
        <button 
            onClick={() => onChange(!checked)}
            className={`w-10 h-5 rounded-full relative transition-colors border border-slate-600 ${checked ? `bg-${color}-900/50 border-${color}-500/50` : 'bg-slate-800'}`}
        >
            <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full transition-all ${checked ? `right-0.5 bg-${color}-400` : 'left-0.5 bg-slate-500'}`}></div>
        </button>
    </div>
);

export const AiMappingPanel: React.FC<AiMappingPanelProps> = ({
  session, onStart, onPause, onStop, onUpdateConfig, onUpdateSensorConfig, onAnalyze, onApplyOptimization, onClose
}) => {
  const [activeTab, setActiveTab] = useState<'MISSION' | 'SENSORS'>('MISSION');

  const getStatusColor = () => {
    switch (session.status) {
      case MappingStatus.MAPPING: return 'text-emerald-400';
      case MappingStatus.PAUSED: return 'text-yellow-400';
      case MappingStatus.PROCESSING: return 'text-purple-400';
      case MappingStatus.COMPLETED: return 'text-cyan-400';
      default: return 'text-slate-400';
    }
  };

  const calculateProgress = () => {
    const total = 50 * 50;
    const covered = session.grid.reduce((acc, row) => acc + row.filter(Boolean).length, 0);
    return Math.min(100, (covered / total) * 100);
  };

  const progress = calculateProgress();

  const updateSensor = (section: keyof MappingSensorConfig, key: string, value: any) => {
      if (onUpdateSensorConfig && session.sensorConfig) {
          onUpdateSensorConfig({
              ...session.sensorConfig,
              [section]: {
                  ...(session.sensorConfig[section] as object),
                  [key]: value
              }
          });
      }
  };

  const { perception, obs, isp } = session.sensorConfig;

  return (
    <div className="w-full sm:w-96 bg-slate-900/95 border-l border-slate-800 flex flex-col h-full relative backdrop-blur animate-in slide-in-from-right-10">
      
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
            <Scan className="w-5 h-5 text-cyan-400" />
            <h2 className="font-bold text-white uppercase tracking-wider">AI 智能测绘 (AI Mapping)</h2>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-slate-800 rounded text-slate-400">
            <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800">
          <button 
            onClick={() => setActiveTab('MISSION')}
            className={`flex-1 py-3 text-xs font-bold uppercase transition-colors ${activeTab === 'MISSION' ? 'text-cyan-400 border-b-2 border-cyan-400 bg-slate-800/50' : 'text-slate-500 hover:text-white'}`}
          >
              任务监控 (MISSION)
          </button>
          <button 
            onClick={() => setActiveTab('SENSORS')}
            className={`flex-1 py-3 text-xs font-bold uppercase transition-colors ${activeTab === 'SENSORS' ? 'text-cyan-400 border-b-2 border-cyan-400 bg-slate-800/50' : 'text-slate-500 hover:text-white'}`}
          >
              <div className="flex items-center justify-center gap-2">
                  <Settings className="w-3 h-3" />
                  传感器配置 (SENSOR)
              </div>
          </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        
        {activeTab === 'MISSION' && (
            <>
                {/* Status Card */}
                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 animate-in fade-in">
                    <div className="flex justify-between items-center mb-4">
                        <span className="text-xs font-bold text-slate-500 uppercase">当前状态 (STATUS)</span>
                        <span className={`text-sm font-mono font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 ${getStatusColor()}`}>
                            {session.status}
                        </span>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <div className="flex justify-between text-xs mb-1">
                                <span className="text-slate-400">覆盖进度 (Coverage)</span>
                                <span className="text-cyan-400 font-mono">{progress.toFixed(1)}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                                <div 
                                    className="h-full bg-gradient-to-r from-cyan-600 to-cyan-400 transition-all duration-300" 
                                    style={{ width: `${progress}%` }}
                                ></div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-slate-900/50 p-3 rounded border border-slate-700/50 flex flex-col items-center">
                                <ImageIcon className="w-4 h-4 text-purple-400 mb-1" />
                                <span className="text-xl font-mono text-white">{session.photoCount}</span>
                                <span className="text-[10px] text-slate-500 uppercase">采集照片</span>
                            </div>
                            <div className="bg-slate-900/50 p-3 rounded border border-slate-700/50 flex flex-col items-center">
                                <BoxSelect className="w-4 h-4 text-emerald-400 mb-1" />
                                <span className="text-xl font-mono text-white">{(session.areaCovered / 10000).toFixed(2)}</span>
                                <span className="text-[10px] text-slate-500 uppercase">覆盖 (Ha)</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* AI Optimizer Card */}
                <div className="bg-indigo-900/10 border border-indigo-500/30 rounded-xl p-4 animate-in fade-in delay-100 relative overflow-hidden">
                    <div className="flex items-center gap-2 mb-3 relative z-10">
                        <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                        <span className="text-xs font-bold text-indigo-200 uppercase">AI 效能优化 (AI OPTIMIZER)</span>
                    </div>
                    
                    {!session.optimization ? (
                        <div className="text-center py-2 relative z-10">
                            <p className="text-[10px] text-indigo-300/70 mb-3">分析飞行数据以优化测绘参数。</p>
                            <button 
                                onClick={onAnalyze}
                                className="w-full py-2 bg-indigo-600/80 hover:bg-indigo-500 text-white rounded text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-lg"
                            >
                                <Play className="w-3 h-3" /> 运行智能分析
                            </button>
                        </div>
                    ) : (
                        <div className="relative z-10 space-y-3">
                            <div className="bg-slate-900/60 rounded p-2 border border-indigo-500/20 grid grid-cols-3 gap-2 text-center items-center">
                                <div>
                                    <div className="text-[9px] text-slate-500 uppercase">当前重叠</div>
                                    <div className="text-sm font-mono font-bold text-slate-300">{session.optimization.originalOverlap}%</div>
                                </div>
                                <ArrowRight className="w-4 h-4 text-indigo-500 mx-auto" />
                                <div>
                                    <div className="text-[9px] text-slate-500 uppercase">建议优化</div>
                                    <div className="text-sm font-mono font-bold text-emerald-400">{session.optimization.suggestedOverlap}%</div>
                                </div>
                            </div>
                            
                            <div className="flex items-center justify-between text-xs px-1">
                                <span className="text-indigo-200">预计效率提升:</span>
                                <span className={`font-bold font-mono ${session.optimization.efficiencyGain > 0 ? 'text-emerald-400' : 'text-yellow-400'}`}>
                                    {session.optimization.efficiencyGain > 0 ? '+' : ''}{session.optimization.efficiencyGain}%
                                </span>
                            </div>
                            
                            <div className="text-[10px] text-indigo-300/80 italic leading-relaxed border-l-2 border-indigo-500/30 pl-2">
                                "{session.optimization.reason}"
                            </div>

                            <div className="flex gap-2 pt-1">
                                <button 
                                    onClick={onApplyOptimization}
                                    className="flex-1 py-1.5 bg-emerald-600/80 hover:bg-emerald-500 text-white rounded text-xs font-bold flex items-center justify-center gap-1 transition-all"
                                >
                                    <Check className="w-3 h-3" /> 应用
                                </button>
                                <button 
                                    onClick={() => onApplyOptimization && onApplyOptimization()} // In reality, dismiss logic would differ
                                    className="flex-1 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded text-xs font-bold transition-all"
                                >
                                    忽略
                                </button>
                            </div>
                        </div>
                    )}
                    
                    {/* Background decoration */}
                    <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-indigo-500/10 rounded-full blur-xl pointer-events-none"></div>
                </div>

                {/* Configuration */}
                <div className="space-y-4 animate-in fade-in delay-200">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-300 uppercase">
                        <Layers className="w-4 h-4 text-cyan-500" /> 测绘参数 (Parameters)
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-4">
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs text-slate-400">航向重叠率 (Front Overlap)</span>
                                <span className="text-xs font-mono text-cyan-400">{session.overlap}%</span>
                            </div>
                            <input 
                                type="range" 
                                min="50" max="90" step="5"
                                value={session.overlap}
                                onChange={(e) => onUpdateConfig(parseInt(e.target.value))}
                                disabled={session.status === MappingStatus.MAPPING}
                                className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500 disabled:opacity-50"
                            />
                        </div>

                        <div className="flex justify-between items-center py-2 border-t border-slate-800">
                            <span className="text-xs text-slate-400">地面分辨率 (GSD)</span>
                            <span className="text-xs font-mono text-emerald-400 font-bold">{session.currentGsd.toFixed(2)} cm/px</span>
                        </div>
                    </div>
                </div>

                {/* AI Processing Status */}
                <div className="bg-indigo-900/10 border border-indigo-500/30 rounded-xl p-4 animate-in fade-in delay-200">
                    <div className="flex items-center gap-2 mb-3">
                        <Cpu className="w-4 h-4 text-indigo-400" />
                        <span className="text-xs font-bold text-indigo-200 uppercase">边缘计算 (Edge Computing)</span>
                    </div>
                    <div className="text-[10px] text-indigo-300/70 font-mono space-y-1">
                        <p>{'>'} RKNN Context Created (NPU0)</p>
                        <p>{'>'} Loading Real-time Stitching Model...</p>
                        {session.status === MappingStatus.MAPPING && (
                            <p className="animate-pulse text-indigo-300">{'>'} Processing Keyframes: {session.photoCount} / Buffer OK</p>
                        )}
                    </div>
                </div>
            </>
        )}

        {activeTab === 'SENSORS' && session.sensorConfig && (
            <div className="space-y-4 animate-in fade-in">
                
                {/* AI PERCEPTION */}
                <div className="bg-slate-800/30 border border-slate-700 rounded-xl overflow-hidden">
                    <div className="bg-slate-800/50 p-3 border-b border-slate-700 flex justify-between items-center">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-200 uppercase">
                            <Brain className="w-4 h-4 text-cyan-400" /> 感知模块 (AI PERCEPTION)
                        </div>
                        <button className="text-slate-500 hover:text-white"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7"></path></svg></button>
                    </div>
                    <div className="p-4 space-y-2">
                        <SensorSlider 
                            label={<><Activity className="w-3 h-3"/> 置信度阈值</>}
                            value={perception.confidence} min={0} max={100} unit="%" color="purple"
                            onChange={(v: number) => updateSensor('perception', 'confidence', v)}
                        />
                        <SensorSlider 
                            label={<><Scan className="w-3 h-3"/> 最大探测距离</>}
                            value={perception.maxRange} min={100} max={2000} unit="m" color="emerald"
                            onChange={(v: number) => updateSensor('perception', 'maxRange', v)}
                        />
                        <SensorSlider 
                            label={<><Zap className="w-3 h-3"/> 追踪响应速度</>}
                            value={perception.speed} min={0} max={100} unit="%" color="cyan"
                            onChange={(v: number) => updateSensor('perception', 'speed', v)}
                        />
                        
                        <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-700/50">
                            <div className="flex flex-col gap-2">
                                <div className="flex justify-between items-center">
                                    <span className="text-[10px] text-slate-400 flex items-center gap-1"><BoxSelect className="w-3 h-3"/> 区域扫描 (ROI)</span>
                                    <button onClick={() => updateSensor('perception', 'roi', !perception.roi)} className={`text-[9px] px-1.5 py-0.5 rounded border ${perception.roi ? 'bg-cyan-900/50 text-cyan-400 border-cyan-500/50' : 'bg-slate-800 text-slate-500 border-slate-600'}`}>{perception.roi ? 'ON' : 'OFF'}</button>
                                </div>
                                <div className="text-[9px] text-slate-600">
                                    <RefreshCw className="w-3 h-3 inline-block mr-1" /> 自动重置
                                </div>
                            </div>
                            <div className="flex flex-col gap-2">
                                <div className="flex justify-between items-center">
                                    <span className="text-[10px] text-slate-400 flex items-center gap-1"><Layers className="w-3 h-3"/> 多目标追踪</span>
                                </div>
                                <button 
                                    onClick={() => updateSensor('perception', 'multiTarget', !perception.multiTarget)}
                                    className={`text-[9px] px-2 py-1 rounded border text-center transition-colors ${perception.multiTarget ? 'bg-purple-900/50 text-purple-400 border-purple-500/50' : 'bg-slate-800 text-slate-500 border-slate-600 hover:text-slate-300'}`}
                                >
                                    {perception.multiTarget ? 'MULTI-TRACK' : 'SINGLE'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* OBSTACLE AVOIDANCE */}
                <div className="bg-slate-800/30 border border-slate-700 rounded-xl overflow-hidden">
                    <div className="bg-slate-800/50 p-3 border-b border-slate-700 flex justify-between items-center">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-200 uppercase">
                            <ShieldAlert className="w-4 h-4 text-cyan-400" /> OBSTACLE AVOIDANCE (OBS)
                        </div>
                        <button className="text-slate-500 hover:text-white"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7"></path></svg></button>
                    </div>
                    <div className="p-4 space-y-4">
                        <ToggleSwitch 
                            label="避障系统 (AVOIDANCE)" 
                            checked={obs.enabled} 
                            onChange={(v: boolean) => updateSensor('obs', 'enabled', v)}
                            color="emerald"
                        />
                        <SensorSlider 
                            label={<><ShieldAlert className="w-3 h-3"/> 安全距离 (Safety Margin)</>}
                            value={obs.margin} min={5} max={50} unit="m" color="orange"
                            onChange={(v: number) => updateSensor('obs', 'margin', v)}
                        />
                    </div>
                </div>

                {/* IMAGE ENHANCEMENT */}
                <div className="bg-slate-800/30 border border-slate-700 rounded-xl overflow-hidden">
                    <div className="bg-slate-800/50 p-3 border-b border-slate-700 flex justify-between items-center">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-200 uppercase">
                            <EnhanceIcon className="w-4 h-4 text-cyan-400" /> 图像增强 (ENHANCEMENT)
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => {}} className="text-slate-500 hover:text-white"><RefreshCw className="w-3 h-3"/></button>
                            <button className="text-slate-500 hover:text-white"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7"></path></svg></button>
                        </div>
                    </div>
                    <div className="p-4 space-y-2">
                        <SensorSlider 
                            label={<><Sun className="w-3 h-3"/> 亮度 (BRIGHTNESS)</>}
                            value={isp.brightness} min={0} max={200} unit="%" color="yellow"
                            onChange={(v: number) => updateSensor('isp', 'brightness', v)}
                        />
                        <SensorSlider 
                            label={<><Aperture className="w-3 h-3"/> 对比度 (CONTRAST)</>}
                            value={isp.contrast} min={0} max={200} unit="%" color="cyan"
                            onChange={(v: number) => updateSensor('isp', 'contrast', v)}
                        />
                        <SensorSlider 
                            label={<><Droplet className="w-3 h-3"/> 饱和度 (SATURATION)</>}
                            value={isp.saturation} min={0} max={200} unit="%" color="purple"
                            onChange={(v: number) => updateSensor('isp', 'saturation', v)}
                        />
                        <SensorSlider 
                            label={<><Palette className="w-3 h-3"/> 色相 (HUE)</>}
                            value={isp.hue} min={-180} max={180} unit="°" color="pink"
                            onChange={(v: number) => updateSensor('isp', 'hue', v)}
                        />
                        <div className="h-px bg-slate-700/50 my-2"></div>
                        <SensorSlider 
                            label={<><Sliders className="w-3 h-3"/> 锐度 (SHARPNESS)</>}
                            value={isp.sharpness} min={0} max={100} unit="%" color="cyan"
                            onChange={(v: number) => updateSensor('isp', 'sharpness', v)}
                        />
                        <SensorSlider 
                            label={<><Focus className="w-3 h-3"/> 对焦 (FOCUS)</>}
                            value={isp.focus} min={0} max={100} unit="%" color="emerald"
                            onChange={(v: number) => updateSensor('isp', 'focus', v)}
                        />
                    </div>
                </div>

            </div>
        )}

      </div>

      {/* Control Footer */}
      <div className="p-4 border-t border-slate-800 bg-slate-900 flex gap-2">
          {session.status === MappingStatus.IDLE || session.status === MappingStatus.PAUSED ? (
               <button 
                  onClick={onStart}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-900/20"
               >
                   <Play className="w-4 h-4 fill-current" /> 
                   {session.status === MappingStatus.PAUSED ? '继续任务' : '开始测绘'}
               </button>
          ) : (
               <button 
                  onClick={onPause}
                  className="flex-1 py-3 bg-yellow-600 hover:bg-yellow-500 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-yellow-900/20"
               >
                   <Pause className="w-4 h-4 fill-current" /> 暂停
               </button>
          )}

          <button 
              onClick={onStop}
              className="px-4 py-3 bg-slate-800 hover:bg-red-900/50 hover:text-red-400 text-slate-300 rounded-lg font-bold flex items-center justify-center transition-all border border-slate-700"
          >
              <Square className="w-4 h-4 fill-current" />
          </button>
      </div>
    </div>
  );
};
