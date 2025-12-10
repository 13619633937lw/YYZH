




import React, { useState, useRef, useEffect } from 'react';
import { 
    X, Shield, Activity, Settings, Cpu, Info, RefreshCw, AlertTriangle, 
    Compass, Move3d, Camera, Clock, Navigation, Database, ShieldCheck, 
    ShieldAlert, Cloud, Check, Link, Boxes, Zap, Brain, Crosshair, 
    Workflow, Plus, Trash2, ArrowRight, Save, Upload, Plane, Wind, 
    Lock, Unlock, Ruler, Radio, Sliders, Search, Play, FileJson, Layers,
    Edit3, RotateCcw, Filter, ChevronRight, Mountain, Orbit, Map as MapIcon, Download
} from 'lucide-react';
import { DroneSettings, FlightControlAlgorithm, EstimatorType, AlgorithmConfig, InspectionStrategy, AlgorithmModule, Px4Parameter, ObstacleAvoidanceAlgorithm } from '../types';
import { droneSdk } from '../services/droneSdk';
import { StorageService } from '../services/storageService';

interface SettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  settings: DroneSettings;
  onUpdate: (newSettings: DroneSettings) => void;
  nfzSyncStatus?: 'SYNCED' | 'SYNCING' | 'ERROR';
  onSyncNfz?: () => void;
  logoSrc: string;
  onLogoUpload: (file: File) => void;
  onLogoReset: () => void;
  
  // Algorithm Props
  algoConfig: AlgorithmConfig;
  onAlgoConfigUpdate: (cfg: AlgorithmConfig) => void;
  allStrategies: InspectionStrategy[];
  onStrategyAdd: (s: InspectionStrategy) => void;
  onStrategyDelete: (id: string) => void;
  
  // PX4 Params Prop
  px4Params: Px4Parameter[];
}

// ... helper components (SettingSlider, SettingToggle) ...
const SettingSlider: React.FC<{ 
  label: string; value: number; min: number; max: number; unit: string; 
  onChange: (val: number) => void; step?: number; description?: string; color?: string;
}> = ({ label, value, min, max, unit, onChange, step = 1, description, color = 'cyan' }) => {
  // Determine decimals based on step size
  const decimals = step < 1 ? (step < 0.1 ? (step < 0.01 ? 3 : 2) : 1) : 0;
  
  return (
    <div className="mb-5 p-3 bg-slate-900/30 border border-slate-800 rounded-lg">
      <div className="flex justify-between items-end mb-2">
        <div>
          <div className="text-sm font-bold text-slate-200">{label}</div>
          {description && <div className="text-[10px] text-slate-500 mt-0.5">{description}</div>}
        </div>
        <div className={`font-mono text-${color}-400 text-sm font-bold bg-slate-950 px-2 py-1 rounded border border-slate-800 min-w-[60px] text-right`}>
          {value.toFixed(decimals)}<span className="text-xs text-slate-500 ml-1">{unit}</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-[10px] font-mono text-slate-600 w-8 text-right">{min}</span>
        <input 
          type="range" 
          min={min} 
          max={max} 
          step={step}
          value={value} 
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className={`flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-${color}-500 hover:accent-${color}-400 transition-all`}
        />
        <span className="text-[10px] font-mono text-slate-600 w-8">{max}</span>
      </div>
    </div>
  );
};

const SettingToggle = ({ 
    label, checked, onChange, description, icon: Icon, color = 'emerald' 
}: { 
    label: string; checked: boolean; onChange: (val: boolean) => void; description?: string; icon?: any; color?: string 
}) => (
    <div className={`flex items-center justify-between p-3 bg-slate-900/30 border border-slate-800 rounded-lg transition-all ${checked ? `border-${color}-500/30 bg-${color}-900/10` : ''}`}>
        <div className="flex items-center gap-3">
            {Icon && <div className={`p-2 rounded-full ${checked ? `bg-${color}-500/20 text-${color}-400` : 'bg-slate-800 text-slate-500'}`}><Icon className="w-4 h-4" /></div>}
            <div>
                <div className={`text-sm font-bold ${checked ? 'text-white' : 'text-slate-400'}`}>{label}</div>
                {description && <div className="text-[10px] text-slate-500">{description}</div>}
            </div>
        </div>
        <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only peer" />
            <div className={`w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${checked ? `peer-checked:bg-${color}-500` : ''}`}></div>
        </label>
    </div>
);

const STANDARD_MODULES: AlgorithmModule[] = [
    { id: 'scan_basic', name: '标准扫描线 (Scanline)', description: '基础往复式全覆盖扫描', promptFragment: 'Generate a standard boustrophedon path filling the polygon.' },
    { id: 'scan_cross', name: '双向网格 (Cross-Hatch)', description: '正交双向扫描，用于高精度三维建模', promptFragment: 'Generate a cross-hatch grid (0 and 90 deg) for 3D reconstruction.' },
    { id: 'perim_trace', name: '边界追踪 (Perimeter)', description: '仅沿区域边界飞行', promptFragment: 'Generate a path tracing the exact perimeter of the polygon.' },
    { id: 'spiral_in', name: '螺旋搜救 (Spiral In)', description: '由外向内螺旋缩小，适合SAR搜救', promptFragment: 'Generate a spiral path starting from perimeter moving towards center.' },
    { id: 'terrain_follow', name: '仿地飞行 (Terrain Follow)', description: '保持相对地面恒定高度(AGL)', promptFragment: 'Generate path points that adjust altitude based on terrain elevation data (DEM).' },
    { id: 'corridor', name: '线性廊道 (Corridor)', description: '沿管线/道路的长距离带状扫描', promptFragment: 'Generate a linear corridor scan along the central axis with defined width.' },
    { id: 'orbit_cyl', name: '柱状环绕 (Cylinder Orbit)', description: '针对塔台/风机的定点环绕', promptFragment: 'Generate a circular orbit path at constant altitude.' },
    { id: 'orbit_helix', name: '上升螺旋 (Ascending Helix)', description: '立体螺旋上升扫描', promptFragment: 'Generate a helical path spiraling upwards around the center.' },
    { id: 'wall_zigzag', name: '立面垂扫 (Vertical Facade)', description: '针对高层建筑的垂直往复扫描', promptFragment: 'Generate vertical up/down scanlines for facade inspection.' },
    { id: 'nbv_explore', name: '下一最佳视角 (NBV)', description: '基于信息增益的自主探索', promptFragment: 'Calculate Next-Best-View points to maximize unknown area coverage.' },
    { id: 'buffer_zone', name: '安全缓冲 (Safety Buffer)', description: '自动计算内缩安全边距', promptFragment: 'Calculate a safety buffer margin before generating path.' },
];

const AVOIDANCE_ALGOS = [
    { id: ObstacleAvoidanceAlgorithm.APF, name: 'APF 人工势场法', load: 15, desc: '基于引力/斥力场的快速反应式避障，计算量小，适合简单动态障碍。' },
    { id: ObstacleAvoidanceAlgorithm.VFH_PLUS, name: 'VFH+ 向量场直方图', load: 45, desc: '通过极坐标直方图分析障碍物密度，抗传感器噪声能力强。' },
    { id: ObstacleAvoidanceAlgorithm.DWA, name: 'DWA 动态窗口法', load: 60, desc: 'ROS 标配。在速度空间采样，考虑无人机动力学约束，轨迹更平滑。' },
    { id: ObstacleAvoidanceAlgorithm.TEB, name: 'TEB 时间弹性带', load: 85, desc: '多目标优化算法。同时优化路径长度、避障、速度和时间，生成极为平滑的轨迹。' },
    { id: ObstacleAvoidanceAlgorithm.EGO_PLANNER, name: 'EGO-Planner', load: 75, desc: '基于梯度的无欧氏距离场规划。无需构建ESDF地图，计算效率极高，适合密集障碍穿梭。' },
    { id: ObstacleAvoidanceAlgorithm.OCTOMAP_3D, name: '3D OctoMap Voxel', load: 90, desc: '基于八叉树的三维体素地图。提供全空间的环境感知，适合复杂立体环境。' },
    { id: ObstacleAvoidanceAlgorithm.RRT_STAR, name: 'RRT* 渐进最优树', load: 95, desc: '基于采样的全局规划算法。能找到理论最优解，适合迷宫或死胡同场景脱困。' }
];

export const SettingsDialog: React.FC<SettingsDialogProps> = ({ 
    isOpen, onClose, settings, onUpdate, nfzSyncStatus = 'SYNCED', onSyncNfz,
    logoSrc, onLogoUpload, onLogoReset,
    algoConfig, onAlgoConfigUpdate, allStrategies, onStrategyAdd, onStrategyDelete,
    px4Params
}) => {
  const [activeTab, setActiveTab] = useState<'SAFETY' | 'CONTROL' | 'PX4_PARAMS' | 'ALGORITHMS' | 'PAYLOAD' | 'ABOUT'>('SAFETY');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  
  // Custom Strategy Editor State
  const [isEditingStrategy, setIsEditingStrategy] = useState(false);
  const [newStratName, setNewStratName] = useState('');
  const [newStratDesc, setNewStratDesc] = useState('');
  const [newStratType, setNewStratType] = useState<'AREA'|'FACADE'|'ORBIT'>('AREA');
  const [selectedModules, setSelectedModules] = useState<AlgorithmModule[]>([]);

  // Search State
  const [paramSearch, setParamSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');

  if (!isOpen) return null;

  const updateSetting = (key: keyof DroneSettings, value: any) => {
    onUpdate({ ...settings, [key]: value });
  };

  const updateAvoidanceParam = (key: string, value: number) => {
      onUpdate({
          ...settings,
          avoidanceParams: {
              ...settings.avoidanceParams,
              [key]: value
          } as any
      });
  };

  const updatePx4Param = (name: string, val: number) => {
      droneSdk.setParam(name, val);
  };

  const handleSaveStrategy = () => {
      if (!newStratName || selectedModules.length === 0) return;
      const newStrat: InspectionStrategy = {
          id: `custom_${Date.now()}`,
          name: newStratName,
          description: newStratDesc || `Custom strategy with ${selectedModules.length} modules.`,
          targetType: newStratType,
          modules: selectedModules,
          isCustom: true
      };
      onStrategyAdd(newStrat);
      setIsEditingStrategy(false);
      setNewStratName('');
      setNewStratDesc('');
      setSelectedModules([]);
  };

  const addModule = (mod: AlgorithmModule) => {
      setSelectedModules(prev => [...prev, mod]);
  };

  const removeModule = (index: number) => {
      setSelectedModules(prev => prev.filter((_, i) => i !== index));
  };

  const handleExportSystem = () => {
      const json = StorageService.exportSystemConfig();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `skyguardian_system_backup_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
  };

  const handleImportSystem = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
          try {
              const data = JSON.parse(ev.target?.result as string);
              if (data.version && data.settings) {
                  // Apply imported data
                  // In a real app, this would trigger multiple updates via parent
                  // For now, we simulate a success message as this requires App.tsx coordination
                  alert("Configuration loaded. Please reload the application to apply changes.");
                  // Force write to storage
                  if(data.settings) StorageService.saveSettings(data.settings);
                  if(data.waypoints) StorageService.saveMission(data.waypoints);
                  if(data.customStrategies) StorageService.saveCustomStrategies(data.customStrategies);
                  if(data.algoConfig) StorageService.saveAlgoConfig(data.algoConfig);
                  if(data.swarmPresets) StorageService.saveSwarmPresets(data.swarmPresets);
                  if(data.uavPresets) StorageService.saveUavPresets(data.uavPresets);
                  
                  window.location.reload();
              } else {
                  alert("Invalid backup file format.");
              }
          } catch (err) {
              console.error(err);
              alert("Failed to parse configuration file.");
          }
      };
      reader.readAsText(file);
      e.target.value = '';
  };

  const filteredParams = px4Params.filter(p => {
      const matchSearch = p.name.includes(paramSearch.toUpperCase()) || p.description.toLowerCase().includes(paramSearch.toLowerCase());
      const matchGroup = selectedGroup === 'ALL' || p.group === selectedGroup;
      return matchSearch && matchGroup;
  });

  const uniqueGroups = ['ALL', ...new Set(px4Params.map(p => p.group))].sort();

  const getParamVal = (name: string) => px4Params.find(p => p.name === name)?.value || 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 p-4">
      <div className="w-full max-w-5xl h-[85vh] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl flex flex-col md:flex-row overflow-hidden">
        
        {/* Sidebar Tabs */}
        <div className="w-full md:w-48 bg-slate-950 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col shrink-0">
            <div className="p-4 md:p-5 border-b border-slate-800 mb-2 flex items-center justify-between md:block">
                <h2 className="text-lg font-black tracking-wider text-white flex items-center gap-2">
                    <Settings className="w-5 h-5 text-cyan-500" />
                    设置
                </h2>
                <button onClick={onClose} className="md:hidden p-1 text-slate-400">
                    <X className="w-6 h-6" />
                </button>
            </div>
            
            <nav className="flex md:flex-col overflow-x-auto md:overflow-x-visible p-2 space-x-2 md:space-x-0 md:space-y-1 no-scrollbar">
                <button onClick={() => setActiveTab('SAFETY')} className={`flex-shrink-0 w-auto md:w-full flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'SAFETY' ? 'bg-slate-800 text-cyan-400 shadow-lg shadow-cyan-900/10' : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}`}>
                    <Shield className="w-4 h-4" /> 安全
                </button>
                <button onClick={() => setActiveTab('CONTROL')} className={`flex-shrink-0 w-auto md:w-full flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'CONTROL' ? 'bg-slate-800 text-cyan-400 shadow-lg shadow-cyan-900/10' : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}`}>
                    <Activity className="w-4 h-4" /> 飞控
                </button>
                <button onClick={() => setActiveTab('PX4_PARAMS')} className={`flex-shrink-0 w-auto md:w-full flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'PX4_PARAMS' ? 'bg-slate-800 text-cyan-400 shadow-lg shadow-cyan-900/10' : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}`}>
                    <Sliders className="w-4 h-4" /> PX4 参数
                </button>
                <button onClick={() => setActiveTab('ALGORITHMS')} className={`flex-shrink-0 w-auto md:w-full flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'ALGORITHMS' ? 'bg-slate-800 text-cyan-400 shadow-lg shadow-cyan-900/10' : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}`}>
                    <Workflow className="w-4 h-4" /> 算法库
                </button>
                <button onClick={() => setActiveTab('PAYLOAD')} className={`flex-shrink-0 w-auto md:w-full flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'PAYLOAD' ? 'bg-slate-800 text-cyan-400 shadow-lg shadow-cyan-900/10' : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}`}>
                    <Camera className="w-4 h-4" /> 载荷
                </button>
                <button onClick={() => setActiveTab('ABOUT')} className={`flex-shrink-0 w-auto md:w-full flex items-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeTab === 'ABOUT' ? 'bg-slate-800 text-cyan-400 shadow-lg shadow-cyan-900/10' : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'}`}>
                    <Info className="w-4 h-4" /> 关于
                </button>
            </nav>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col bg-slate-900/50 relative overflow-hidden">
            <div className="absolute top-4 right-4 z-10 hidden md:block">
                <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
                    <X className="w-5 h-5" />
                </button>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col">
                
                {/* SAFETY TAB */}
                {activeTab === 'SAFETY' && (
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar animate-in slide-in-from-right-4 duration-300 space-y-6">
                        {/* ... safety content ... */}
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-emerald-900/30 rounded-lg text-emerald-400"><Shield className="w-6 h-6"/></div>
                            <div>
                                <h3 className="text-lg font-bold text-white">飞行安全保护</h3>
                                <p className="text-xs text-slate-500">Safety Protocols & Limits</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <SettingToggle label="电子围栏 (Geofence)" checked={settings.enableGeofence} onChange={(v) => updateSetting('enableGeofence', v)} description="限制飞行器在指定半径内飞行" icon={ShieldCheck} color="cyan" />
                            <SettingToggle label="禁飞区避让 (NFZ)" checked={settings.enableNfzAvoidance} onChange={(v) => updateSetting('enableNfzAvoidance', v)} description="自动绕行机场及军事管理区" icon={ShieldAlert} color="red" />
                            <SettingToggle label="主动避障 (Obstacle Avoidance)" checked={settings.activeObstacleAvoidance} onChange={(v) => updateSetting('activeObstacleAvoidance', v)} description="利用激光雷达和视觉传感器自动避障" icon={Move3d} color="yellow" />
                            <SettingToggle label="故障保护 (Failsafe)" checked={settings.enableFailsafe} onChange={(v) => updateSetting('enableFailsafe', v)} description="失联或低电量时自动返航" icon={RefreshCw} color="purple" />
                        </div>
                        <div className="h-px bg-slate-800 my-4"></div>
                        <div className="space-y-2">
                            <h4 className="text-xs font-bold text-slate-400 uppercase mb-4">限制参数 (LIMITS)</h4>
                            <SettingSlider label="返航高度 (RTH Altitude)" value={settings.rthHeight} min={20} max={200} unit="m" onChange={(v) => updateSetting('rthHeight', v)} description="触发返航时的最小安全高度" />
                            <SettingSlider label="最大飞行高度 (Max Height)" value={settings.maxHeight} min={20} max={500} unit="m" onChange={(v) => updateSetting('maxHeight', v)} color="orange" />
                            <SettingSlider label="最大飞行距离 (Max Distance)" value={settings.maxDistance} min={100} max={5000} unit="m" step={100} onChange={(v) => updateSetting('maxDistance', v)} color="emerald" />
                        </div>
                    </div>
                )}

                {/* PX4 PARAMETERS TAB */}
                {activeTab === 'PX4_PARAMS' && (
                    <div className="flex h-full animate-in slide-in-from-right-4 duration-300">
                        {/* Group Sidebar */}
                        <div className="w-48 bg-slate-900 border-r border-slate-800 overflow-y-auto custom-scrollbar p-2 shrink-0">
                            <div className="text-[10px] font-bold text-slate-500 uppercase mb-2 px-2">Parameter Groups</div>
                            <div className="space-y-1">
                                {uniqueGroups.map(group => (
                                    <button
                                        key={group}
                                        onClick={() => setSelectedGroup(group)}
                                        className={`w-full text-left px-3 py-2 rounded text-xs font-mono transition-colors flex justify-between items-center ${
                                            selectedGroup === group 
                                            ? 'bg-cyan-900/30 text-cyan-400 border border-cyan-500/30' 
                                            : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                                        }`}
                                    >
                                        {group}
                                        {selectedGroup === group && <ChevronRight className="w-3 h-3" />}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Parameter List */}
                        <div className="flex-1 flex flex-col min-w-0">
                            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
                                <div>
                                    <h3 className="text-lg font-bold text-white flex items-center gap-2"><Sliders className="w-5 h-5 text-orange-500" /> {selectedGroup} PARAMS</h3>
                                    <p className="text-[10px] text-slate-500 mt-0.5">Direct Flight Controller Tuning</p>
                                </div>
                                <div className="relative">
                                    <input 
                                        type="text" 
                                        value={paramSearch} 
                                        onChange={(e) => setParamSearch(e.target.value)} 
                                        placeholder="Search parameters..." 
                                        className="bg-slate-800 border border-slate-700 rounded-lg py-1.5 pl-8 pr-3 text-xs text-white focus:border-cyan-500 w-56 outline-none transition-colors" 
                                    />
                                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                                </div>
                            </div>
                            
                            <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-slate-900/20">
                                <div className="grid grid-cols-1 gap-3">
                                    {filteredParams.map(param => (
                                        <div key={param.name} className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-3 hover:border-slate-600 transition-colors flex items-center justify-between group">
                                            <div className="flex-1 mr-4">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-sm font-bold font-mono text-cyan-400">{param.name}</span>
                                                    {param.value !== param.default && (
                                                        <span className="text-[9px] bg-yellow-900/30 text-yellow-500 px-1.5 py-0.5 rounded border border-yellow-500/30">MODIFIED</span>
                                                    )}
                                                </div>
                                                <div className="text-[10px] text-slate-400">{param.description}</div>
                                            </div>
                                            
                                            <div className="flex items-center gap-3">
                                                <div className="flex flex-col items-end gap-1">
                                                    <div className="flex items-center bg-slate-900 border border-slate-700 rounded-md overflow-hidden focus-within:border-cyan-500 transition-colors">
                                                        <input 
                                                            type="number" 
                                                            value={param.value} 
                                                            step={param.type === 'FLOAT' ? 0.01 : 1} 
                                                            min={param.min} 
                                                            max={param.max} 
                                                            onChange={(e) => updatePx4Param(param.name, parseFloat(e.target.value))}
                                                            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                                                            className="w-20 bg-transparent text-right px-2 py-1 text-sm font-mono text-white outline-none" 
                                                        />
                                                    </div>
                                                    <div className="text-[9px] text-slate-600 font-mono">
                                                        DEF: {param.default} | [{param.min}, {param.max}]
                                                    </div>
                                                </div>
                                                
                                                <button 
                                                    onClick={() => updatePx4Param(param.name, param.default)}
                                                    className="p-1.5 text-slate-500 hover:text-white hover:bg-slate-700 rounded transition-colors opacity-0 group-hover:opacity-100"
                                                    title="Reset to Default"
                                                >
                                                    <RotateCcw className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    
                                    {filteredParams.length === 0 && (
                                        <div className="text-center py-10 text-slate-500">
                                            <Filter className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                            <p className="text-xs">No parameters found matching your criteria.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ALGORITHMS TAB - Using Algorithm Props and Settings */}
                {activeTab === 'ALGORITHMS' && (
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar animate-in slide-in-from-right-4 duration-300">
                        {!isEditingStrategy ? (
                            <>
                                {/* ... algorithm selection ... */}
                                <div className="flex justify-between items-center mb-6">
                                    <div>
                                        <h3 className="text-lg font-bold text-white flex items-center gap-2"><Workflow className="w-6 h-6 text-indigo-500" /> AI 路径算法库</h3>
                                        <p className="text-xs text-slate-500 mt-1">Algorithm Library & Strategy Composition</p>
                                    </div>
                                    <button onClick={() => setIsEditingStrategy(true)} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-bold flex items-center gap-1 shadow-lg"><Plus className="w-3 h-3" /> 创建组合 (Create)</button>
                                </div>
                                <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 mb-6">
                                    <div className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2"><Move3d className="w-4 h-4 text-orange-500" /> 避障核心 (Obstacle Avoidance Kernel)</div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {AVOIDANCE_ALGOS.map(algo => (
                                            <div key={algo.id} onClick={() => updateSetting('obstacleAvoidanceAlgo', algo.id)} className={`p-3 rounded border cursor-pointer transition-all ${settings.obstacleAvoidanceAlgo === algo.id ? 'bg-orange-900/20 border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.15)]' : 'bg-slate-800/50 border-slate-700 hover:bg-slate-800'}`}>
                                                <div className="flex justify-between items-center mb-1"><span className={`font-bold text-sm ${settings.obstacleAvoidanceAlgo === algo.id ? 'text-orange-400' : 'text-slate-300'}`}>{algo.name}</span>{settings.obstacleAvoidanceAlgo === algo.id && <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>}</div>
                                                <div className="text-[10px] text-slate-500 mb-2 leading-relaxed">{algo.desc}</div>
                                                <div className="flex items-center gap-2"><div className="text-[9px] font-mono text-slate-600 uppercase">Compute Load</div><div className="flex-1 h-1 bg-slate-900 rounded-full overflow-hidden"><div className={`h-full ${algo.load > 80 ? 'bg-red-500' : algo.load > 50 ? 'bg-yellow-500' : 'bg-emerald-500'}`} style={{width: `${algo.load}%`}}></div></div></div>
                                            </div>
                                        ))}
                                    </div>
                                    {/* Obstacle Avoidance Parameters Tuning */}
                                    <div className="mt-6 bg-slate-900 border border-slate-700 rounded-lg p-4">
                                        <div className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                            <Sliders className="w-4 h-4 text-cyan-500" /> 算法参数调优 (Algorithm Tuning)
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <SettingSlider 
                                                label="探测半径 (Detection Radius)" 
                                                value={settings.avoidanceParams?.detectionRadius || 20} 
                                                min={5} max={50} unit="m" 
                                                onChange={(v) => updateAvoidanceParam('detectionRadius', v)} 
                                                color="cyan"
                                            />
                                            <SettingSlider 
                                                label="斥力增益 (Repulsive Gain)" 
                                                value={settings.avoidanceParams?.repulsiveGain || 5.0} 
                                                min={1.0} max={20.0} unit="" step={0.5}
                                                onChange={(v) => updateAvoidanceParam('repulsiveGain', v)} 
                                                color="orange"
                                            />
                                            <SettingSlider 
                                                label="安全边距 (Safety Margin)" 
                                                value={settings.avoidanceParams?.safetyMargin || 2.0} 
                                                min={0.5} max={10.0} unit="m" step={0.5}
                                                onChange={(v) => updateAvoidanceParam('safetyMargin', v)} 
                                                color="emerald"
                                            />
                                            <SettingSlider 
                                                label="动态预测 (Prediction)" 
                                                value={settings.avoidanceParams?.predictionTime || 1.0} 
                                                min={0.1} max={5.0} unit="s" step={0.1}
                                                onChange={(v) => updateAvoidanceParam('predictionTime', v)} 
                                                color="purple"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-2"><Layers className="w-4 h-4 text-indigo-500" /> 巡检策略 (Inspection Strategies)</div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {allStrategies.map(strategy => (
                                        <div key={strategy.id} className="bg-slate-900 border border-slate-800 rounded-lg p-4 group hover:border-indigo-500/50 transition-colors">
                                            <div className="flex justify-between items-start mb-2">
                                                <div>
                                                    <div className="font-bold text-white flex items-center gap-2">
                                                        {strategy.name}
                                                        {strategy.isCustom && <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">CUSTOM</span>}
                                                    </div>
                                                    <div className="text-[10px] font-mono text-cyan-400 mt-0.5 uppercase flex items-center gap-1">
                                                        {strategy.targetType === 'AREA' && <MapIcon className="w-3 h-3"/>}
                                                        {strategy.targetType === 'ORBIT' && <Orbit className="w-3 h-3"/>}
                                                        {strategy.targetType === 'FACADE' && <Mountain className="w-3 h-3"/>}
                                                        {strategy.targetType} MODE
                                                    </div>
                                                </div>
                                                {strategy.isCustom && <button onClick={() => onStrategyDelete(strategy.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-900/20 rounded transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>}
                                            </div>
                                            <p className="text-xs text-slate-400 line-clamp-2 mb-3 leading-relaxed">{strategy.description}</p>
                                            <div className="flex flex-wrap gap-1">{strategy.modules.map((mod, i) => <span key={i} className="text-[9px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700">{mod.name}</span>)}</div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                                {/* ... strategy editor (reusing existing jsx) ... */}
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-base font-bold text-white flex items-center gap-2"><Edit3 className="w-4 h-4 text-emerald-400" /> 编辑策略 (Strategy Editor)</h3>
                                    <div className="flex gap-2">
                                        <button onClick={() => setIsEditingStrategy(false)} className="px-3 py-1.5 bg-slate-800 text-slate-300 hover:bg-slate-700 rounded text-xs">取消</button>
                                        <button onClick={handleSaveStrategy} disabled={!newStratName || selectedModules.length === 0} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded text-xs font-bold flex items-center gap-1"><Save className="w-3 h-3" /> 保存</button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-3 gap-6">
                                    <div className="col-span-1 space-y-4">
                                        <div><label className="text-[10px] text-slate-500 font-bold uppercase mb-1 block">策略名称</label><input type="text" value={newStratName} onChange={(e) => setNewStratName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-2 text-xs text-white focus:border-emerald-500 outline-none" placeholder="e.g. Spiral Inspection" /></div>
                                        <div><label className="text-[10px] text-slate-500 font-bold uppercase mb-1 block">适用类型</label><select value={newStratType} onChange={(e) => setNewStratType(e.target.value as any)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-2 text-xs text-white focus:border-emerald-500 outline-none"><option value="AREA">区域覆盖 (AREA)</option><option value="FACADE">立面扫描 (FACADE)</option><option value="ORBIT">定点环绕 (ORBIT)</option></select></div>
                                        <div><label className="text-[10px] text-slate-500 font-bold uppercase mb-1 block">描述</label><textarea value={newStratDesc} onChange={(e) => setNewStratDesc(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-2 text-xs text-white focus:border-emerald-500 outline-none h-24 resize-none" placeholder="Describe the logic..." /></div>
                                    </div>
                                    <div className="col-span-1 border-r border-l border-slate-800 px-4 flex flex-col">
                                        <div className="text-[10px] text-slate-500 font-bold uppercase mb-2">可用模块 (Modules)</div>
                                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar max-h-[400px]">
                                            {STANDARD_MODULES.map(mod => (
                                                <div key={mod.id} className="bg-slate-800/50 p-2 rounded border border-slate-700/50 hover:bg-slate-800 hover:border-emerald-500/30 cursor-pointer group" onClick={() => addModule(mod)}>
                                                    <div className="flex justify-between items-center"><span className="text-xs font-bold text-slate-300">{mod.name}</span><Plus className="w-3 h-3 text-emerald-500 opacity-0 group-hover:opacity-100" /></div>
                                                    <div className="text-[9px] text-slate-500 mt-1">{mod.description}</div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="col-span-1 flex flex-col">
                                        <div className="text-[10px] text-slate-500 font-bold uppercase mb-2">执行流水线 (Pipeline)</div>
                                        <div className="flex-1 bg-slate-950 rounded border border-slate-800 p-2 overflow-y-auto custom-scrollbar max-h-[400px] space-y-1">
                                            {selectedModules.length === 0 && <div className="text-center text-[10px] text-slate-600 mt-4">Empty Pipeline</div>}
                                            {selectedModules.map((mod, i) => (
                                                <div key={i} className="flex items-center gap-2">
                                                    <div className="flex-1 bg-slate-800 p-2 rounded border border-slate-700 flex justify-between items-center"><div className="flex items-center gap-2"><span className="text-[9px] font-mono text-emerald-500 bg-emerald-900/20 px-1 rounded">{i+1}</span><span className="text-xs text-white">{mod.name}</span></div><button onClick={() => removeModule(i)} className="text-slate-500 hover:text-red-400"><X className="w-3 h-3"/></button></div>
                                                    {i < selectedModules.length - 1 && <div className="w-px h-2 bg-slate-600 mx-auto my-0.5"></div>}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* CONTROL TAB */}
                {activeTab === 'CONTROL' && (
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar animate-in slide-in-from-right-4 duration-300 space-y-6">
                         <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-cyan-900/30 rounded-lg text-cyan-400"><Activity className="w-6 h-6"/></div>
                            <div>
                                <h3 className="text-lg font-bold text-white">飞控参数设置</h3>
                                <p className="text-xs text-slate-500">Attitude Control & Dynamics</p>
                            </div>
                        </div>
                        <div className="space-y-4">
                            <h4 className="text-xs font-bold text-slate-400 uppercase">PID 增益 (PID Gains)</h4>
                            <SettingSlider label="横滚 P (Roll Gain)" value={getParamVal('MC_ROLL_P')} min={1} max={12} unit="" step={0.1} onChange={(v) => updatePx4Param('MC_ROLL_P', v)} color="cyan" />
                            <SettingSlider label="俯仰 P (Pitch Gain)" value={getParamVal('MC_PITCH_P')} min={1} max={12} unit="" step={0.1} onChange={(v) => updatePx4Param('MC_PITCH_P', v)} color="cyan" />
                            <SettingSlider label="偏航 P (Yaw Gain)" value={getParamVal('MC_YAW_P')} min={1} max={5} unit="" step={0.1} onChange={(v) => updatePx4Param('MC_YAW_P', v)} color="emerald" />
                        </div>
                        <div className="h-px bg-slate-800 my-4"></div>
                        <div className="space-y-4">
                            <h4 className="text-xs font-bold text-slate-400 uppercase">动力学限制 (Dynamics)</h4>
                            <SettingSlider label="最大倾角 (Max Tilt)" value={getParamVal('MPC_TILTMAX_AIR')} min={20} max={60} unit="°" onChange={(v) => updatePx4Param('MPC_TILTMAX_AIR', v)} color="orange" />
                            <SettingSlider label="上升速度 (Max Ascent)" value={getParamVal('MPC_Z_VEL_MAX_UP')} min={1} max={8} unit="m/s" onChange={(v) => updatePx4Param('MPC_Z_VEL_MAX_UP', v)} color="purple" />
                        </div>
                    </div>
                )}
                
                {/* PAYLOAD TAB */}
                {activeTab === 'PAYLOAD' && (
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar animate-in slide-in-from-right-4 duration-300 space-y-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-purple-900/30 rounded-lg text-purple-400"><Camera className="w-6 h-6"/></div>
                            <div>
                                <h3 className="text-lg font-bold text-white">载荷与触发控制</h3>
                                <p className="text-xs text-slate-500">Payload & Trigger Settings</p>
                            </div>
                        </div>
                        <SettingSlider label="定时拍照间隔" value={settings.triggerIntervalTime} min={2} max={60} unit="s" onChange={(v) => updateSetting('triggerIntervalTime', v)} color="purple" />
                    </div>
                )}

                {/* ABOUT TAB */}
                {activeTab === 'ABOUT' && (
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar animate-in slide-in-from-right-4 duration-300 flex flex-col items-center justify-center h-full pb-16">
                        <div className="relative group">
                            <div className="relative cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                <img src={logoSrc} className="w-32 h-32 rounded-2xl mb-6 object-contain bg-slate-800/50 border-2 border-slate-700 shadow-2xl" />
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl mb-6 pointer-events-none">
                                    <span className="text-xs font-bold text-white">点击更换 (Change)</span>
                                </div>
                            </div>
                            {/* Reset Button - Only show if current logo is a data URL (custom) */}
                            {logoSrc.startsWith('data:') && (
                                <>
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); onLogoReset(); }}
                                        className="absolute -top-2 -right-2 bg-slate-800 text-slate-400 hover:text-white hover:bg-red-600 p-1.5 rounded-full border border-slate-600 shadow-lg transition-colors z-10"
                                        title="恢复默认 (Reset)"
                                    >
                                        <RotateCcw className="w-3 h-3" />
                                    </button>
                                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-emerald-900/30 text-emerald-400 text-[9px] px-2 py-0.5 rounded-full border border-emerald-500/30 whitespace-nowrap">
                                        <Check className="w-2.5 h-2.5" /> Auto-Saved
                                    </div>
                                </>
                            )}
                            <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => e.target.files && e.target.files[0] && onLogoUpload(e.target.files[0])} />
                        </div>
                        <h2 className="text-3xl font-black text-white tracking-widest mb-2">云翼<span className="text-cyan-500">智航</span> GCS</h2>
                        <div className="flex items-center gap-3 text-sm text-slate-400 font-mono mb-8"><span className="px-2 py-1 bg-slate-800 rounded border border-slate-700">v2.4.0-Release</span></div>
                        
                        {/* System Backup Actions */}
                        <div className="w-full max-w-sm border-t border-slate-800 pt-6">
                            <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 text-center">系统配置备份 (System Config Backup)</h4>
                            <div className="flex gap-3">
                                <button 
                                    onClick={handleExportSystem}
                                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg border border-slate-700 flex items-center justify-center gap-2 transition-all"
                                >
                                    <Download className="w-4 h-4" /> 导出配置 (EXPORT)
                                </button>
                                <label className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg border border-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer">
                                    <Upload className="w-4 h-4" /> 导入配置 (IMPORT)
                                    <input type="file" ref={backupInputRef} className="hidden" accept=".json" onChange={handleImportSystem} />
                                </label>
                            </div>
                            <p className="text-[10px] text-slate-600 text-center mt-2">
                                Includes: Settings, Custom Strategies, Presets, Algorithm Configs.
                            </p>
                        </div>
                    </div>
                )}

            </div>
        </div>
      </div>
    </div>
  );
};
