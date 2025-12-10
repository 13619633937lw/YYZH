
import React, { useState, useRef, useEffect } from 'react';
import { X, Network, Plus, Trash2, Edit3, LayoutGrid, Users, Crown, Zap, Move, CheckCircle2, Save, Download, RotateCcw, Magnet, Grid, Plane, Box } from 'lucide-react';
import { Drone, SwarmFormation, SwarmConfig, SwarmPreset, UavType } from '../types';
import { CoordinateService } from '../services/coordinateService';
import { StorageService } from '../services/storageService';

interface SwarmManagerProps {
  isOpen: boolean;
  onClose: () => void;
  drones: Drone[];
  onAddDrone: () => void;
  onRemoveDrone: (id: string) => void;
  formation: SwarmFormation;
  onFormationChange: (fmt: SwarmFormation) => void;
  swarmConfig: SwarmConfig;
  onConfigChange: (cfg: SwarmConfig) => void;
}

const FORMATION_OPTIONS = [
    { value: SwarmFormation.V_SHAPE, label: 'V型编队 (V-Shape)' },
    { value: SwarmFormation.LINE, label: '一字横队 (Line)' },
    { value: SwarmFormation.COLUMN, label: '纵队 (Column)' },
    { value: SwarmFormation.ECHELON, label: '梯队 (Echelon)' },
    { value: SwarmFormation.DELTA, label: '三角编队 (Delta)' },
    { value: SwarmFormation.DIAMOND, label: '菱形编队 (Diamond)' },
    { value: SwarmFormation.HEXAGON, label: '六边形编队 (Hexagon)' },
    { value: SwarmFormation.SQUARE, label: '方阵 (Square)' },
    { value: SwarmFormation.CIRCLE, label: '圆形围捕 (Circle)' },
    { value: SwarmFormation.T_SHAPE, label: 'T字战术 (T-Shape)' },
    { value: SwarmFormation.ARROW, label: '强攻箭头 (Arrow)' },
    { value: SwarmFormation.CUSTOM, label: '自定义战术 (Custom)' },
];

export const SwarmManager: React.FC<SwarmManagerProps> = ({ 
    isOpen, onClose, drones, onAddDrone, onRemoveDrone, 
    formation, onFormationChange, swarmConfig, onConfigChange 
}) => {
  const [activeTab, setActiveTab] = useState<'FLEET' | 'FORMATION'>('FLEET');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Local state for previewing changes before applying
  const [previewFormation, setPreviewFormation] = useState<SwarmFormation>(formation);
  const [previewConfig, setPreviewConfig] = useState<SwarmConfig>(swarmConfig);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Editor Tools
  const [snapToGrid, setSnapToGrid] = useState(true);

  // Custom Preset State
  const [savedPresets, setSavedPresets] = useState<SwarmPreset[]>([]);
  const [newPresetName, setNewPresetName] = useState('');

  // Interaction State for Custom Formation
  const [draggingDroneId, setDraggingDroneId] = useState<string | null>(null);

  // Sync state on open
  useEffect(() => {
      if (isOpen) {
          setPreviewFormation(formation);
          setPreviewConfig(swarmConfig);
          setHasUnsavedChanges(false);
          setSavedPresets(StorageService.loadSwarmPresets());
      }
  }, [isOpen, formation, swarmConfig]);

  // Initial Sync for Custom: Populate offsets if switching to custom
  useEffect(() => {
      if (previewFormation === SwarmFormation.CUSTOM && Object.keys(previewConfig.customOffsets).length === 0) {
          const newOffsets: Record<string, {x: number, y: number}> = {};
          drones.forEach((d, i) => {
              if (d.role !== 'LEADER') {
                   // Initialize CUSTOM from current config (e.g. Line) if empty
                   // Use spacing from config to generate default V-shape or Line if blank
                   if (i > 0) newOffsets[d.id] = { x: (i%2===0?1:-1)*Math.ceil(i/2)*previewConfig.formationSpacing, y: -Math.ceil(i/2)*previewConfig.formationSpacing };
              }
          });
          setPreviewConfig(prev => ({ ...prev, customOffsets: newOffsets }));
      }
  }, [previewFormation]);

  const handleApply = () => {
      onFormationChange(previewFormation);
      onConfigChange(previewConfig);
      setHasUnsavedChanges(false);
      onClose();
  };

  const handleFormationSelect = (fmt: SwarmFormation) => {
      setPreviewFormation(fmt);
      setHasUnsavedChanges(true);
  };

  const handleSpacingChange = (val: number) => {
      setPreviewConfig(prev => ({ ...prev, formationSpacing: val }));
      setHasUnsavedChanges(true);
  };

  // Custom Preset Management
  const handleSavePreset = () => {
      if (!newPresetName.trim()) return;
      const newPreset: SwarmPreset = {
          id: Date.now().toString(),
          name: newPresetName,
          offsets: JSON.parse(JSON.stringify(previewConfig.customOffsets))
      };
      const updated = [...savedPresets, newPreset];
      setSavedPresets(updated);
      StorageService.saveSwarmPresets(updated);
      setNewPresetName('');
  };

  const handleLoadPreset = (preset: SwarmPreset) => {
      setPreviewConfig(prev => ({ ...prev, customOffsets: preset.offsets }));
      setHasUnsavedChanges(true);
  };

  const handleDeletePreset = (id: string) => {
      const updated = savedPresets.filter(p => p.id !== id);
      setSavedPresets(updated);
      StorageService.saveSwarmPresets(updated);
  };

  const handleResetCustom = () => {
      const newOffsets: Record<string, {x: number, y: number}> = {};
      drones.forEach((d, i) => {
          if (d.role !== 'LEADER') {
               if (i > 0) newOffsets[d.id] = { x: (i%2===0?1:-1)*Math.ceil(i/2)*30, y: -Math.ceil(i/2)*30 };
          }
      });
      setPreviewConfig(prev => ({ ...prev, customOffsets: newOffsets }));
      setHasUnsavedChanges(true);
  };

  // Canvas Handlers for Dragging
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (previewFormation !== SwarmFormation.CUSTOM) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      const width = canvas.width;
      const height = canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const scale = 3; 

      // Hit test drones
      let hitId = null;
      for (let i = 0; i < drones.length; i++) {
          const drone = drones[i];
          if (drone.role === 'LEADER') continue; 

          const offset = CoordinateService.getSwarmOffset(i, previewFormation, previewConfig.formationSpacing, previewConfig.customOffsets, drone.id, drones.length);
          const px = cx + offset.x * scale;
          const py = cy - offset.y * scale; // Invert Y for screen

          const dist = Math.sqrt(Math.pow(mx - px, 2) + Math.pow(my - py, 2));
          if (dist < 15) { // Hit radius
              hitId = drone.id;
              break;
          }
      }

      if (hitId) {
          setDraggingDroneId(hitId);
      }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!draggingDroneId || previewFormation !== SwarmFormation.CUSTOM) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      const width = canvas.width;
      const height = canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const scale = 3; 

      // Absolute Position Calculation relative to Leader (cx, cy)
      // Screen X = cx + x * scale  =>  x = (Screen X - cx) / scale
      // Screen Y = cy - y * scale  =>  y = -(Screen Y - cy) / scale
      
      let targetX = (mx - cx) / scale;
      let targetY = -(my - cy) / scale;

      if (snapToGrid) {
          targetX = Math.round(targetX);
          targetY = Math.round(targetY);
      }

      setPreviewConfig(prev => ({
          ...prev,
          customOffsets: {
              ...prev.customOffsets,
              [draggingDroneId]: { x: targetX, y: targetY }
          }
      }));
      setHasUnsavedChanges(true);
  };

  const handleCanvasMouseUp = () => {
      setDraggingDroneId(null);
  };

  // Preview Renderer
  useEffect(() => {
    if (activeTab === 'FORMATION' && canvasRef.current) {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Canvas Setup
        const width = canvas.width = canvas.clientWidth;
        const height = canvas.height = canvas.clientHeight;
        const cx = width / 2;
        const cy = height / 2;
        const scale = 3; // Visual scale factor

        ctx.clearRect(0, 0, width, height);

        // Grid Background
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1;
        const gridSize = 10 * scale; // 10m grid lines
        // Center aligned grid
        const offsetX = cx % gridSize;
        const offsetY = cy % gridSize;
        
        for(let x=offsetX; x<width; x+=gridSize) { 
            ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,height); 
            ctx.strokeStyle = (Math.abs(x - cx) < 1) ? '#475569' : '#1e293b'; // Highlight axes
            ctx.stroke(); 
        }
        for(let y=offsetY; y<height; y+=gridSize) { 
            ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(width,y); 
            ctx.strokeStyle = (Math.abs(y - cy) < 1) ? '#475569' : '#1e293b';
            ctx.stroke(); 
        }

        // Origin Marker (Leader) - Draws an Arrow facing UP
        ctx.beginPath();
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx - 8, cy + 8);
        ctx.lineTo(cx, cy + 4);
        ctx.lineTo(cx + 8, cy + 8);
        ctx.closePath();
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        // Leader Text
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText("LEADER", cx, cy + 20);

        // Draw Drones
        drones.forEach((drone, index) => {
            if (drone.role === 'LEADER') return;

            const offset = CoordinateService.getSwarmOffset(index, previewFormation, previewConfig.formationSpacing, previewConfig.customOffsets, drone.id, drones.length);
            const px = cx + offset.x * scale;
            const py = cy - offset.y * scale; // Invert Y for screen display (Up is Forward)

            // Connection Line to Leader
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(px, py);
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.2)';
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Draw Drone Dot
            ctx.beginPath();
            ctx.arc(px, py, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#22d3ee'; // Cyan Follower
            ctx.fill();
            
            // Highlight dragging
            if (drone.id === draggingDroneId) {
                ctx.beginPath();
                ctx.arc(px, py, 12, 0, Math.PI * 2);
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.setLineDash([3,3]);
                ctx.stroke();
                ctx.setLineDash([]);
                
                // Show Coordinates relative to Leader
                const label = `X:${offset.x.toFixed(0)} Y:${offset.y.toFixed(0)}`;
                const textWidth = ctx.measureText(label).width;
                ctx.fillStyle = 'rgba(0,0,0,0.8)';
                ctx.fillRect(px - textWidth/2 - 4, py - 35, textWidth + 8, 16);
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 11px monospace';
                ctx.fillText(label, px, py - 23);
            }

            // Draw Label
            ctx.fillStyle = drone.id === draggingDroneId ? '#fff' : '#94a3b8';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(drone.id, px, py + 18);
            
            // Always show coords in Custom Mode for all drones lightly
            if (previewFormation === SwarmFormation.CUSTOM && drone.id !== draggingDroneId) {
                ctx.fillStyle = 'rgba(100, 116, 139, 0.5)';
                ctx.fillText(`${offset.x.toFixed(0)}, ${offset.y.toFixed(0)}`, px, py + 28);
            }
        });
    }
  }, [activeTab, previewFormation, previewConfig, drones, draggingDroneId, snapToGrid]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
        <div className="w-full max-w-5xl h-[80vh] bg-slate-950 border border-slate-700 rounded-xl shadow-2xl flex overflow-hidden">
            
            {/* Sidebar Navigation */}
            <div className="w-56 bg-slate-900 border-r border-slate-800 flex flex-col p-4">
                <div className="mb-6">
                    <h2 className="text-lg font-black text-white flex items-center gap-2"><Network className="w-5 h-5 text-cyan-500"/> 集群管理</h2>
                    <p className="text-[10px] text-slate-500 font-mono mt-1">SWARM TACTICAL CENTER</p>
                </div>
                
                <nav className="space-y-2">
                    <button 
                        onClick={() => setActiveTab('FLEET')}
                        className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${activeTab === 'FLEET' ? 'bg-cyan-900/30 text-cyan-400 border border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        <Users className="w-4 h-4" /> 节点编组
                    </button>
                    <button 
                        onClick={() => setActiveTab('FORMATION')}
                        className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition-colors ${activeTab === 'FORMATION' ? 'bg-cyan-900/30 text-cyan-400 border border-cyan-500/30' : 'text-slate-400 hover:bg-slate-800'}`}
                    >
                        <LayoutGrid className="w-4 h-4" /> 编队设计
                    </button>
                </nav>

                <div className="mt-auto p-4 bg-slate-800/50 rounded-lg border border-slate-700/50">
                    <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
                        <span>在线节点</span>
                        <span className="text-emerald-400 font-mono font-bold">{drones.length}</span>
                    </div>
                    <div className="w-full h-1 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (drones.length / 20) * 100)}%` }}></div>
                    </div>
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 flex flex-col relative bg-slate-950">
                <button onClick={onClose} className="absolute top-4 right-4 z-10 p-2 text-slate-500 hover:text-white rounded-full hover:bg-slate-800">
                    <X className="w-5 h-5" />
                </button>

                {activeTab === 'FLEET' && (
                    <div className="p-8 flex flex-col h-full overflow-hidden">
                        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                            <Users className="w-6 h-6 text-emerald-500" /> 机群节点列表 (Drone Fleet)
                        </h3>
                        
                        <div className="flex-1 overflow-y-auto pr-2 space-y-3">
                            {drones.map((drone) => (
                                <div key={drone.id} className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex items-center justify-between group hover:border-cyan-500/50 transition-colors">
                                    <div className="flex items-center gap-4">
                                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-lg ${drone.role === 'LEADER' ? 'bg-amber-500 text-slate-900' : 'bg-cyan-600 text-white'}`}>
                                            {drone.role === 'LEADER' ? <Crown className="w-6 h-6" /> : drone.config?.type === UavType.FIXED_WING ? <Plane className="w-5 h-5" /> : <Box className="w-5 h-5" />}
                                        </div>
                                        <div>
                                            <div className="text-white font-mono font-bold flex items-center gap-2">
                                                {drone.callsign}
                                                {drone.role === 'LEADER' && <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/30">LEADER</span>}
                                            </div>
                                            <div className="text-xs text-slate-500 font-mono flex gap-3 mt-1">
                                                <span className="flex items-center gap-1"><Zap className="w-3 h-3" /> {drone.telemetry.battery.toFixed(0)}%</span>
                                                {drone.config && <span className="text-slate-400">{(drone.config.massEmpty + drone.config.massPayload).toFixed(1)}kg | {drone.config.energySource}</span>}
                                                <span className="text-emerald-500">ONLINE</span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-2">
                                        <button className="p-2 text-slate-400 hover:text-cyan-400 hover:bg-slate-800 rounded transition-colors" title="编辑信息">
                                            <Edit3 className="w-4 h-4" />
                                        </button>
                                        {drone.role !== 'LEADER' && (
                                            <button 
                                                onClick={() => onRemoveDrone(drone.id)}
                                                className="p-2 text-slate-600 hover:text-red-400 hover:bg-red-900/20 rounded transition-colors"
                                                title="移除节点"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-800">
                            <button 
                                onClick={onAddDrone}
                                className="w-full py-3 rounded-lg border-2 border-dashed border-slate-700 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-900/10 transition-all flex items-center justify-center gap-2 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <Plus className="w-5 h-5" /> 添加新节点 (ADD NODE)
                            </button>
                            <p className="text-center text-[10px] text-slate-600 mt-2 font-mono">数量无限制 (Unlimited Swarm Size)</p>
                        </div>
                    </div>
                )}

                {activeTab === 'FORMATION' && (
                    <div className="flex h-full">
                        {/* Controls */}
                        <div className="w-80 p-6 border-r border-slate-800 flex flex-col gap-4 overflow-y-auto bg-slate-900/50">
                            <div>
                                <h4 className="text-sm font-bold text-slate-300 uppercase mb-3">选择阵型样式</h4>
                                <div className="space-y-1">
                                    {FORMATION_OPTIONS.map(opt => (
                                        <button 
                                            key={opt.value}
                                            onClick={() => handleFormationSelect(opt.value)}
                                            className={`w-full text-left px-3 py-2 rounded text-xs font-mono transition-all ${previewFormation === opt.value ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-900/20' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {previewFormation !== SwarmFormation.CUSTOM && (
                                <div className="bg-slate-800/50 p-4 rounded border border-slate-700">
                                    <h4 className="text-xs font-bold text-slate-300 uppercase mb-3">参数微调 (Parameters)</h4>
                                    <div className="mb-2">
                                        <div className="flex justify-between text-xs text-slate-400 mb-2">
                                            <span>编队间距 (Spacing)</span>
                                            <span className="text-cyan-400 font-mono">{previewConfig.formationSpacing}m</span>
                                        </div>
                                        <input 
                                            type="range" 
                                            min="5" max="100" step="1"
                                            value={previewConfig.formationSpacing}
                                            onChange={(e) => handleSpacingChange(parseInt(e.target.value))}
                                            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                                        />
                                    </div>
                                </div>
                            )}

                            {previewFormation === SwarmFormation.CUSTOM && (
                                <div className="space-y-4 animate-in fade-in">
                                    <div className="bg-slate-800/50 p-3 rounded border border-slate-700">
                                        <div className="flex items-center justify-between text-yellow-500 mb-2">
                                            <div className="flex items-center gap-2">
                                                <Edit3 className="w-4 h-4" />
                                                <span className="font-bold text-xs uppercase">编辑器 (Editor)</span>
                                            </div>
                                            <button onClick={handleResetCustom} title="Reset" className="p-1 hover:text-white"><RotateCcw className="w-3 h-3" /></button>
                                        </div>
                                        
                                        {/* Editor Toolbar */}
                                        <div className="flex gap-2 mb-3">
                                            <button 
                                                onClick={() => setSnapToGrid(!snapToGrid)}
                                                className={`flex-1 py-1.5 rounded text-[10px] font-bold border flex items-center justify-center gap-1 transition-all ${snapToGrid ? 'bg-cyan-900/30 text-cyan-400 border-cyan-500/50' : 'bg-slate-800 text-slate-500 border-slate-700'}`}
                                                title="Snap to Grid"
                                            >
                                                <Magnet className="w-3 h-3" /> 对齐
                                            </button>
                                            <div className="flex-1 py-1.5 rounded text-[10px] font-bold border flex items-center justify-center gap-1 bg-slate-800 text-slate-500 border-slate-700 cursor-default opacity-50">
                                                <Grid className="w-3 h-3" /> 网格
                                            </div>
                                        </div>

                                        <p className="text-[10px] text-slate-400 leading-relaxed mb-1">
                                            在右侧画布拖动节点以调整位置。
                                        </p>
                                    </div>

                                    {/* Preset Management */}
                                    <div className="border-t border-slate-800 pt-4">
                                        <h4 className="text-xs font-bold text-slate-300 uppercase mb-2">保存预设 (Save Preset)</h4>
                                        <div className="flex gap-2 mb-3">
                                            <input 
                                                type="text" 
                                                value={newPresetName}
                                                onChange={(e) => setNewPresetName(e.target.value)}
                                                placeholder="Preset Name..." 
                                                className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 text-xs text-white focus:border-cyan-500 outline-none"
                                            />
                                            <button 
                                                onClick={handleSavePreset}
                                                disabled={!newPresetName.trim()}
                                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded text-xs"
                                            >
                                                <Save className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <div className="space-y-1 max-h-32 overflow-y-auto pr-1 custom-scrollbar">
                                            {savedPresets.length === 0 && <div className="text-[10px] text-slate-600 italic">No saved presets.</div>}
                                            {savedPresets.map(preset => (
                                                <div key={preset.id} className="flex items-center justify-between bg-slate-900 border border-slate-800 p-2 rounded hover:bg-slate-800 transition-colors group">
                                                    <span className="text-xs text-slate-300 font-mono truncate max-w-[120px]">{preset.name}</span>
                                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button onClick={() => handleLoadPreset(preset)} className="p-1 hover:text-cyan-400" title="Load"><Download className="w-3 h-3" /></button>
                                                        <button onClick={() => handleDeletePreset(preset.id)} className="p-1 hover:text-red-400" title="Delete"><Trash2 className="w-3 h-3" /></button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="mt-auto border-t border-slate-700 pt-4">
                                {hasUnsavedChanges && (
                                    <div className="text-[10px] text-yellow-400 mb-2 flex items-center gap-1 animate-pulse justify-center">
                                        <CheckCircle2 className="w-3 h-3" />
                                        PREVIEWING CHANGES
                                    </div>
                                )}
                                <button 
                                    onClick={handleApply}
                                    className={`w-full py-3 rounded-lg font-bold flex items-center justify-center gap-2 uppercase tracking-wider text-xs transition-all ${
                                        hasUnsavedChanges 
                                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/30' 
                                        : 'bg-slate-800 text-slate-500'
                                    }`}
                                >
                                    {hasUnsavedChanges ? '应用新阵型 (APPLY)' : '当前已生效'}
                                </button>
                            </div>
                        </div>

                        {/* Preview */}
                        <div className="flex-1 bg-slate-950 relative flex flex-col">
                            <div className="absolute top-4 left-4 z-10 bg-slate-900/80 backdrop-blur px-3 py-1 rounded border border-slate-700 text-xs text-slate-400 font-mono pointer-events-none">
                                EDITOR VIEW (Top-Down)
                            </div>
                            <canvas 
                                ref={canvasRef} 
                                className={`w-full h-full ${previewFormation === SwarmFormation.CUSTOM ? 'cursor-move' : 'cursor-default'}`}
                                onMouseDown={handleCanvasMouseDown}
                                onMouseMove={handleCanvasMouseMove}
                                onMouseUp={handleCanvasMouseUp}
                                onMouseLeave={handleCanvasMouseUp}
                            />
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
};