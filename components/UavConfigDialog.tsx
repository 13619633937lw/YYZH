

import React, { useState, useEffect, useRef } from 'react';
import { 
    X, Plane, Rocket, Box, Battery, BatteryCharging, Zap, Gauge, Move3d, 
    Weight, Scale, CheckCircle2, Info, Wind, Droplet, Sliders, Activity, 
    Save, Download, Upload, Trash2, FolderOpen, Brain, ChevronDown, Feather, Truck, FastForward, Target
} from 'lucide-react';
import { UavType, EnergySource, BatteryType, FuelType, UavConfiguration, UavPreset, FrameClass } from '../types';
import { StorageService } from '../services/storageService';

interface UavConfigDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (config: UavConfiguration) => void;
}

const DEFAULT_PID = { p: 1.0, i: 0.0, d: 0.0 };

const INITIAL_CONFIG: UavConfiguration = {
    type: UavType.QUADCOPTER,
    frameClass: 'STANDARD',
    massEmpty: 1.5,
    massPayload: 0.5,
    propSize: 10,
    motorKv: 920,
    energySource: EnergySource.BATTERY,
    batteryType: BatteryType.LIPO,
    batteryCells: 6,
    batteryCapacity: 5000, // mAh
    batteryVoltage: 22.2, // 6S LiPo
    dischargeRate: 25, // C
    chargeEfficiency: 0.9,
    maxSpeed: 15,
    maxTilt: 35,
    dragCoefficient: 0.1,
    flightAlgorithm: 'PID',
    pidGains: {
        roll: { ...DEFAULT_PID, p: 6.0, d: 0.2 },
        pitch: { ...DEFAULT_PID, p: 6.0, d: 0.2 },
        yaw: { ...DEFAULT_PID, p: 2.8, i: 0.1 },
        vertical: { ...DEFAULT_PID, p: 3.0, i: 0.1 },
        posX: { ...DEFAULT_PID, p: 1.0 },
        posY: { ...DEFAULT_PID, p: 1.0 },
        posZ: { ...DEFAULT_PID, p: 1.0 },
        velX: { ...DEFAULT_PID, p: 2.0, i: 0.1 },
        velY: { ...DEFAULT_PID, p: 2.0, i: 0.1 },
        velZ: { ...DEFAULT_PID, p: 4.0, i: 0.2 }
    }
};

export const UavConfigDialog: React.FC<UavConfigDialogProps> = ({ isOpen, onClose, onConfirm }) => {
    const [config, setConfig] = useState<UavConfiguration>(INITIAL_CONFIG);
    const [activeTab, setActiveTab] = useState<'BASIC' | 'POWER' | 'CONTROL' | 'PRESETS'>('BASIC');
    const [presets, setPresets] = useState<UavPreset[]>([]);
    const [presetName, setPresetName] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen) {
            setPresets(StorageService.loadUavPresets());
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const totalMass = config.massEmpty + config.massPayload;
    
    // Dynamic Labels based on Energy Source
    const getCapacityLabel = () => {
        if (config.energySource === EnergySource.BATTERY) return "电池容量 (Capacity)";
        if (config.energySource === EnergySource.HYDROGEN) return "气瓶容积 (Tank Volume)";
        return "油箱容积 (Fuel Volume)";
    };

    const getCapacityUnit = () => {
        if (config.energySource === EnergySource.BATTERY) return "mAh";
        if (config.energySource === EnergySource.HYDROGEN) return "L (35MPa)";
        return "mL";
    };

    const getRateLabel = () => {
        if (config.energySource === EnergySource.BATTERY) return "放电倍率 (C-Rating)";
        return "最大流速 (Max Flow)";
    };

    const getRateUnit = () => {
        if (config.energySource === EnergySource.BATTERY) return "C";
        if (config.energySource === EnergySource.HYDROGEN) return "L/min";
        return "mL/min";
    };

    // Estimate flight time based on source type energy density
    const calculateEstFlightTime = () => {
        const gravity = 9.81;
        const thrust = totalMass * gravity;
        // Approximation: Power = Thrust^1.5 * efficiency_const
        // Battery: P = VI. Capacity in Ah. Time = Ah / I.
        // Fuel/H2: Higher energy density but different efficiency.
        
        let energyFactor = 1.0;
        let basePower = (Math.pow(thrust, 1.5) * 2.5); 

        if (config.energySource === EnergySource.BATTERY) {
            // Adjust based on chemistry density
            if (config.batteryType === BatteryType.LIION) energyFactor = 1.3; // Higher density
            if (config.batteryType === BatteryType.SOLID_STATE) energyFactor = 1.8; // Very high density
            
            const capacityAh = config.batteryCapacity / 1000;
            const currentHover = basePower / config.batteryVoltage;
            const timeHours = (capacityAh * energyFactor) / currentHover;
            return Math.max(0, Math.round(timeHours * 60));
        } 
        else if (config.energySource === EnergySource.HYDROGEN) {
            // H2: ~120 min flight for standard industrial drone (approx)
            // Scale based on "capacity" (L) vs weight
            // Standard: 3L tank for 5kg drone = 90 mins.
            // Simplified linear model
            const volumeL = config.batteryCapacity; // Interpreted as Liters
            const consumptionLPerMin = (basePower / 500) * 0.05; // Dummy consumption model
            return Math.max(0, Math.round(volumeL / consumptionLPerMin));
        }
        else { // FUEL
            // Fuel: ~45 min for small tank
            const volumeMl = config.batteryCapacity; // mL
            // Burn rate depends on Fuel Type roughly
            let efficiencyMod = 1.0;
            if (config.fuelType === FuelType.HEAVY_OIL) efficiencyMod = 1.2;
            
            const consumptionMlPerMin = ((basePower / 300) * 5) / efficiencyMod; // Dummy model
            return Math.max(0, Math.round(volumeMl / consumptionMlPerMin));
        }
    };

    const handleConfirm = () => {
        onConfirm(config);
    };

    const updateConfig = (key: keyof UavConfiguration, value: any) => {
        setConfig(prev => ({ ...prev, [key]: value }));
    };

    // Helper to calculate voltage based on type and cells
    const calculateVoltage = (type: BatteryType, cells: number) => {
        let cellVolts = 3.7;
        switch (type) {
            case BatteryType.LIPO: cellVolts = 3.7; break;
            case BatteryType.LIION: cellVolts = 3.6; break;
            case BatteryType.LIHV: cellVolts = 3.8; break;
            case BatteryType.SOLID_STATE: cellVolts = 3.8; break;
        }
        return parseFloat((cellVolts * cells).toFixed(1));
    };

    // Auto-apply defaults when frame class changes
    const applyClassDefaults = (cls: FrameClass, type: UavType) => {
        let updates: Partial<UavConfiguration> = { frameClass: cls };
        
        if (type === UavType.QUADCOPTER || type === UavType.HEXACOPTER) {
            switch (cls) {
                case 'LIGHT': // Racing / Micro
                    updates = { ...updates, massEmpty: 0.3, massPayload: 0.1, maxSpeed: 35, propSize: 5, motorKv: 2300, batteryCapacity: 1300, batteryCells: 6 };
                    break;
                case 'STANDARD': // Camera Drone
                    updates = { ...updates, massEmpty: 1.2, massPayload: 0.5, maxSpeed: 15, propSize: 9, motorKv: 920, batteryCapacity: 5000, batteryCells: 4 };
                    break;
                case 'HEAVY': // Industrial / Agri
                    updates = { ...updates, massEmpty: 8.0, massPayload: 5.0, maxSpeed: 10, propSize: 22, motorKv: 180, batteryCapacity: 22000, batteryCells: 12 };
                    break;
                case 'PERFORMANCE': // Cinema Heavy Lift
                    updates = { ...updates, massEmpty: 3.0, massPayload: 2.0, maxSpeed: 25, propSize: 15, motorKv: 400, batteryCapacity: 10000, batteryCells: 8 };
                    break;
            }
        } else { // Wing / VTOL
            switch (cls) {
                case 'LIGHT': // Hand Launch
                    updates = { ...updates, massEmpty: 0.8, massPayload: 0.2, maxSpeed: 18, wingspan: 800, wingArea: 12, batteryCapacity: 3000, batteryCells: 3 };
                    break;
                case 'STANDARD': // Survey
                    updates = { ...updates, massEmpty: 2.5, massPayload: 0.8, maxSpeed: 22, wingspan: 1600, wingArea: 35, batteryCapacity: 10000, batteryCells: 6 };
                    break;
                case 'HEAVY': // Cargo
                    updates = { ...updates, massEmpty: 12.0, massPayload: 6.0, maxSpeed: 28, wingspan: 3200, wingArea: 90, batteryCapacity: 30000, batteryCells: 12 };
                    break;
                case 'PERFORMANCE': // Fast Wing
                    updates = { ...updates, massEmpty: 1.5, massPayload: 0.5, maxSpeed: 45, wingspan: 1200, wingArea: 20, batteryCapacity: 5000, batteryCells: 6 };
                    break;
            }
        }
        
        // Recalculate voltage based on new cells
        const battType = config.batteryType || BatteryType.LIPO;
        if (updates.batteryCells) {
            updates.batteryVoltage = calculateVoltage(battType, updates.batteryCells);
        }

        setConfig(prev => ({ ...prev, ...updates }));
    };

    const updateBatteryType = (type: BatteryType) => {
        let newC = 25;
        const currentCells = config.batteryCells || 6;
        
        switch (type) {
            case BatteryType.LIPO: newC = 35; break;
            case BatteryType.LIION: newC = 5; break; // Endurance cells low C
            case BatteryType.LIHV: newC = 40; break;
            case BatteryType.SOLID_STATE: newC = 15; break;
        }
        
        const newVolts = calculateVoltage(type, currentCells);
        
        setConfig(prev => ({ 
            ...prev, 
            batteryType: type, 
            dischargeRate: newC,
            batteryVoltage: newVolts
        }));
    };

    const updateCells = (cells: number) => {
        const type = config.batteryType || BatteryType.LIPO;
        const newVolts = calculateVoltage(type, cells);
        setConfig(prev => ({ ...prev, batteryCells: cells, batteryVoltage: newVolts }));
    };

    const updateFuelType = (type: FuelType) => {
        setConfig(prev => ({ ...prev, fuelType: type }));
    };

    const updatePid = (axis: keyof typeof config.pidGains, term: 'p'|'i'|'d', val: number) => {
        setConfig(prev => ({
            ...prev,
            pidGains: {
                ...prev.pidGains,
                [axis]: { ...prev.pidGains[axis], [term]: val }
            }
        }));
    };

    const savePreset = () => {
        if (!presetName.trim()) return;
        const newPreset: UavPreset = {
            id: Date.now().toString(),
            name: presetName,
            config: { ...config },
            lastModified: Date.now()
        };
        const updated = [...presets, newPreset];
        setPresets(updated);
        StorageService.saveUavPresets(updated);
        setPresetName('');
    };

    const loadPreset = (preset: UavPreset) => {
        setConfig(preset.config);
        alert(`Loaded configuration: ${preset.name}`);
    };

    const deletePreset = (id: string) => {
        const updated = presets.filter(p => p.id !== id);
        setPresets(updated);
        StorageService.saveUavPresets(updated);
    };

    const exportPreset = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(config));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "uav_config.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    };

    const importPreset = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const imported = JSON.parse(event.target?.result as string);
                // Validate minimally
                if (imported.type && imported.pidGains) {
                    setConfig(imported);
                    alert("Configuration imported successfully.");
                } else {
                    alert("Invalid configuration file.");
                }
            } catch (err) {
                alert("Failed to parse JSON.");
            }
        };
        reader.readAsText(file);
    };

    const isMultirotor = config.type === UavType.QUADCOPTER || config.type === UavType.HEXACOPTER;

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-200 p-4">
            <div className="w-full max-w-5xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex overflow-hidden h-[85vh]">
                
                {/* Left Navigation */}
                <div className="w-64 bg-slate-950 p-4 border-r border-slate-800 flex flex-col gap-2">
                    <div className="mb-6 px-2">
                        <h2 className="text-xl font-black text-white flex items-center gap-2">
                            <Rocket className="w-6 h-6 text-cyan-500" /> UAV 配置
                        </h2>
                        <p className="text-[10px] text-slate-500 font-mono mt-1">ADVANCED CONFIGURATOR</p>
                    </div>

                    <button onClick={() => setActiveTab('BASIC')} className={`text-left px-4 py-3 rounded-xl flex items-center gap-3 transition-all ${activeTab === 'BASIC' ? 'bg-cyan-900/30 text-cyan-400 border border-cyan-500/30' : 'text-slate-400 hover:bg-slate-900 hover:text-white'}`}>
                        <Box className="w-4 h-4" /> 基础构型 (Airframe)
                    </button>
                    <button onClick={() => setActiveTab('POWER')} className={`text-left px-4 py-3 rounded-xl flex items-center gap-3 transition-all ${activeTab === 'POWER' ? 'bg-emerald-900/30 text-emerald-400 border border-emerald-500/30' : 'text-slate-400 hover:bg-slate-900 hover:text-white'}`}>
                        <Zap className="w-4 h-4" /> 动力能源 (Power)
                    </button>
                    <button onClick={() => setActiveTab('CONTROL')} className={`text-left px-4 py-3 rounded-xl flex items-center gap-3 transition-all ${activeTab === 'CONTROL' ? 'bg-purple-900/30 text-purple-400 border border-purple-500/30' : 'text-slate-400 hover:bg-slate-900 hover:text-white'}`}>
                        <Sliders className="w-4 h-4" /> 飞控算法 (Control)
                    </button>
                    <button onClick={() => setActiveTab('PRESETS')} className={`text-left px-4 py-3 rounded-xl flex items-center gap-3 transition-all ${activeTab === 'PRESETS' ? 'bg-amber-900/30 text-amber-400 border border-amber-500/30' : 'text-slate-400 hover:bg-slate-900 hover:text-white'}`}>
                        <FolderOpen className="w-4 h-4" /> 预设管理 (Presets)
                    </button>

                    <div className="mt-auto p-4 bg-slate-900 rounded-xl border border-slate-800">
                        <div className="text-[10px] text-slate-500 uppercase mb-2">性能概览</div>
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-xs text-slate-400">总重 (MTOW)</span>
                            <span className="text-white font-mono font-bold">{totalMass.toFixed(2)} kg</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-slate-400">预计续航</span>
                            <span className="text-emerald-400 font-mono font-bold">{calculateEstFlightTime()} min</span>
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col bg-slate-900/50">
                    
                    {/* Header Toolbar */}
                    <div className="p-4 border-b border-slate-800 flex justify-end">
                        <button onClick={onClose} className="p-2 text-slate-500 hover:text-white rounded-full hover:bg-slate-800">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        
                        {/* BASIC TAB */}
                        {activeTab === 'BASIC' && (
                            <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                                <div>
                                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Plane className="w-5 h-5 text-cyan-500"/> 构型选择 (Type Selection)</h3>
                                    <div className="grid grid-cols-4 gap-4">
                                        {[
                                            { id: UavType.QUADCOPTER, icon: Box, label: '四旋翼' },
                                            { id: UavType.HEXACOPTER, icon: Box, label: '六旋翼' },
                                            { id: UavType.FIXED_WING, icon: Plane, label: '固定翼' },
                                            { id: UavType.VTOL, icon: Rocket, label: 'VTOL' },
                                        ].map((item) => (
                                            <button
                                                key={item.id}
                                                onClick={() => { updateConfig('type', item.id); applyClassDefaults(config.frameClass, item.id); }}
                                                className={`p-4 rounded-xl border flex flex-col items-center gap-3 transition-all ${
                                                    config.type === item.id 
                                                    ? 'bg-cyan-900/20 border-cyan-500 text-cyan-400 shadow-lg shadow-cyan-900/10' 
                                                    : 'bg-slate-900 border-slate-700 text-slate-500 hover:bg-slate-800'
                                                }`}
                                            >
                                                <item.icon className="w-8 h-8" />
                                                <span className="text-xs font-bold">{item.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Class Selector */}
                                <div>
                                    <h3 className="text-sm font-bold text-slate-300 mb-3 flex items-center gap-2">规格等级 (Class & Specs)</h3>
                                    <div className="grid grid-cols-4 gap-2 mb-6">
                                        {[
                                            { id: 'LIGHT', icon: Feather, label: '轻型 (Light)' },
                                            { id: 'STANDARD', icon: Target, label: '标准 (Standard)' },
                                            { id: 'HEAVY', icon: Truck, label: '重载 (Heavy)' },
                                            { id: 'PERFORMANCE', icon: FastForward, label: '高性能 (Perf)' },
                                        ].map((item) => (
                                            <button
                                                key={item.id}
                                                onClick={() => applyClassDefaults(item.id as FrameClass, config.type)}
                                                className={`py-3 px-2 rounded-lg border flex flex-col items-center gap-2 transition-all ${
                                                    config.frameClass === item.id 
                                                    ? 'bg-indigo-900/30 border-indigo-500 text-indigo-400' 
                                                    : 'bg-slate-800/50 border-slate-700 text-slate-500 hover:bg-slate-800'
                                                }`}
                                            >
                                                <item.icon className="w-4 h-4" />
                                                <span className="text-[10px] font-bold">{item.label}</span>
                                            </button>
                                        ))}
                                    </div>

                                    {/* Detailed Params Input */}
                                    <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4 grid grid-cols-2 gap-4">
                                        {isMultirotor ? (
                                            <>
                                                <div>
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">桨叶尺寸 (Prop Size)</label>
                                                    <div className="flex items-center gap-2">
                                                        <input type="number" value={config.propSize || 0} onChange={(e) => updateConfig('propSize', parseFloat(e.target.value))} className="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-xs text-white w-20" />
                                                        <span className="text-xs text-slate-400">inch</span>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">电机 KV 值</label>
                                                    <div className="flex items-center gap-2">
                                                        <input type="number" value={config.motorKv || 0} onChange={(e) => updateConfig('motorKv', parseFloat(e.target.value))} className="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-xs text-white w-20" />
                                                        <span className="text-xs text-slate-400">rpm/v</span>
                                                    </div>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div>
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">翼展 (Wingspan)</label>
                                                    <div className="flex items-center gap-2">
                                                        <input type="number" value={config.wingspan || 0} onChange={(e) => updateConfig('wingspan', parseFloat(e.target.value))} className="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-xs text-white w-20" />
                                                        <span className="text-xs text-slate-400">mm</span>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block">机翼面积 (Wing Area)</label>
                                                    <div className="flex items-center gap-2">
                                                        <input type="number" value={config.wingArea || 0} onChange={(e) => updateConfig('wingArea', parseFloat(e.target.value))} className="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-xs text-white w-20" />
                                                        <span className="text-xs text-slate-400">dm²</span>
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="bg-slate-800/30 p-6 rounded-xl border border-slate-700">
                                    <h4 className="text-sm font-bold text-slate-300 mb-4">物理属性 (Physical Properties)</h4>
                                    <div className="grid grid-cols-2 gap-8">
                                        <div className="space-y-4">
                                            <div>
                                                <div className="flex justify-between text-xs mb-2">
                                                    <span className="text-slate-400">空机质量 (Empty Mass)</span>
                                                    <span className="text-white font-mono">{config.massEmpty.toFixed(1)} kg</span>
                                                </div>
                                                <input type="range" min="0.1" max="20" step="0.1" value={config.massEmpty} onChange={(e) => updateConfig('massEmpty', parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500" />
                                            </div>
                                            <div>
                                                <div className="flex justify-between text-xs mb-2">
                                                    <span className="text-slate-400">有效载荷 (Payload)</span>
                                                    <span className="text-white font-mono">{config.massPayload.toFixed(1)} kg</span>
                                                </div>
                                                <input type="range" min="0" max="10" step="0.1" value={config.massPayload} onChange={(e) => updateConfig('massPayload', parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500" />
                                            </div>
                                        </div>
                                        <div className="space-y-4">
                                            <div>
                                                <div className="flex justify-between text-xs mb-2">
                                                    <span className="text-slate-400">最大航速 (Max Speed)</span>
                                                    <span className="text-white font-mono">{config.maxSpeed} m/s</span>
                                                </div>
                                                <input type="range" min="5" max="60" step="1" value={config.maxSpeed} onChange={(e) => updateConfig('maxSpeed', parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500" />
                                            </div>
                                            <div>
                                                <div className="flex justify-between text-xs mb-2">
                                                    <span className="text-slate-400">空气阻力系数 (Drag Coeff)</span>
                                                    <span className="text-white font-mono">{config.dragCoefficient.toFixed(2)}</span>
                                                </div>
                                                <input type="range" min="0.01" max="0.5" step="0.01" value={config.dragCoefficient} onChange={(e) => updateConfig('dragCoefficient', parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* POWER TAB */}
                        {activeTab === 'POWER' && (
                            <div className="space-y-8 animate-in fade-in slide-in-from-right-4">
                                <div className="grid grid-cols-3 gap-4">
                                    {[
                                        { id: EnergySource.BATTERY, icon: Battery, label: '电化学电池 (Electric)', desc: 'Standard LiPo/LiIon' },
                                        { id: EnergySource.HYDROGEN, icon: Droplet, label: '氢燃料电池 (Hydrogen)', desc: 'High Endurance H2' },
                                        { id: EnergySource.FUEL, icon: Zap, label: '燃油发动机 (Fuel)', desc: 'Hybrid Generator' },
                                    ].map((item) => (
                                        <button
                                            key={item.id}
                                            onClick={() => updateConfig('energySource', item.id)}
                                            className={`p-4 rounded-xl border flex items-center gap-4 transition-all text-left ${
                                                config.energySource === item.id 
                                                ? 'bg-emerald-900/20 border-emerald-500 text-emerald-400' 
                                                : 'bg-slate-900 border-slate-700 text-slate-500 hover:bg-slate-800'
                                            }`}
                                        >
                                            <div className={`p-3 rounded-full ${config.energySource === item.id ? 'bg-emerald-500/20' : 'bg-slate-800'}`}>
                                                <item.icon className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-sm">{item.label}</div>
                                                <div className="text-[10px] opacity-70">{item.desc}</div>
                                            </div>
                                        </button>
                                    ))}
                                </div>

                                <div className="bg-slate-800/30 p-6 rounded-xl border border-slate-700 space-y-6">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2"><BatteryCharging className="w-4 h-4 text-emerald-500"/> 能源配置详解</h4>
                                        
                                        {/* Battery Type Selector */}
                                        {config.energySource === EnergySource.BATTERY && (
                                            <div className="relative group">
                                                <button className="flex items-center gap-2 bg-slate-900 border border-slate-600 rounded px-3 py-1 text-xs text-white hover:border-emerald-500">
                                                    {config.batteryType === BatteryType.LIPO ? 'Li-Po (Standard)' : 
                                                     config.batteryType === BatteryType.LIION ? 'Li-Ion (Endurance)' :
                                                     config.batteryType === BatteryType.LIHV ? 'Li-HV (High Voltage)' : 'Solid State (Adv)'}
                                                    <ChevronDown className="w-3 h-3" />
                                                </button>
                                                <div className="absolute right-0 top-full mt-1 w-48 bg-slate-900 border border-slate-700 rounded shadow-xl hidden group-hover:block z-10">
                                                    {[
                                                        { id: BatteryType.LIPO, label: 'Li-Po (Standard)' },
                                                        { id: BatteryType.LIHV, label: 'Li-HV (High Volt)' },
                                                        { id: BatteryType.LIION, label: 'Li-Ion (Endurance)' },
                                                        { id: BatteryType.SOLID_STATE, label: 'Solid State' },
                                                    ].map(bat => (
                                                        <button 
                                                            key={bat.id}
                                                            onClick={() => updateBatteryType(bat.id)}
                                                            className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white block"
                                                        >
                                                            {bat.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Fuel Type Selector */}
                                        {config.energySource === EnergySource.FUEL && (
                                            <div className="relative group">
                                                <button className="flex items-center gap-2 bg-slate-900 border border-slate-600 rounded px-3 py-1 text-xs text-white hover:border-emerald-500">
                                                    {config.fuelType || 'Select Fuel...'}
                                                    <ChevronDown className="w-3 h-3" />
                                                </button>
                                                <div className="absolute right-0 top-full mt-1 w-48 bg-slate-900 border border-slate-700 rounded shadow-xl hidden group-hover:block z-10">
                                                    {[
                                                        { id: FuelType.GASOLINE, label: '95# Gasoline' },
                                                        { id: FuelType.HEAVY_OIL, label: 'Heavy Oil (Jet)' },
                                                        { id: FuelType.METHANOL, label: 'Methanol' },
                                                    ].map(fuel => (
                                                        <button 
                                                            key={fuel.id}
                                                            onClick={() => updateFuelType(fuel.id)}
                                                            className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white block"
                                                        >
                                                            {fuel.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    
                                    <div className="grid grid-cols-2 gap-8">
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">{getCapacityLabel()}</label>
                                            <div className="flex items-center gap-4">
                                                <input 
                                                    type="number" 
                                                    value={config.batteryCapacity} 
                                                    onChange={(e) => updateConfig('batteryCapacity', parseFloat(e.target.value))}
                                                    className="bg-slate-900 border border-slate-600 rounded px-3 py-2 text-white font-mono text-sm w-32 focus:border-emerald-500 outline-none"
                                                />
                                                <span className="text-sm text-slate-400">{getCapacityUnit()}</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 mt-2">
                                                {config.energySource === EnergySource.BATTERY ? '决定最大飞行时间 (Max Flight Time)。' : '燃料总量，直接影响滞空时间。'}
                                            </p>
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">{config.energySource === EnergySource.BATTERY ? '标称电压 (Nominal)' : '输出电压 (Output V)'}</label>
                                            <div className="flex items-center gap-4">
                                                <input 
                                                    type="number" 
                                                    value={config.batteryVoltage} 
                                                    onChange={(e) => updateConfig('batteryVoltage', parseFloat(e.target.value))}
                                                    className="bg-slate-900 border border-slate-600 rounded px-3 py-2 text-white font-mono text-sm w-32 focus:border-emerald-500 outline-none"
                                                />
                                                <span className="text-sm text-slate-400">V</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 mt-2">系统总线电压 (System Bus Voltage)。</p>
                                        </div>
                                        
                                        {/* Dynamic Slider based on source */}
                                        {config.energySource === EnergySource.BATTERY && (
                                            <div>
                                                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">电芯串数 (Cells: {config.batteryCells || 6}S)</label>
                                                <div className="flex items-center gap-4">
                                                    <input 
                                                        type="range" min="3" max="14" step="1"
                                                        value={config.batteryCells || 6} 
                                                        onChange={(e) => updateCells(parseInt(e.target.value))}
                                                        className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                                    />
                                                    <span className="text-sm font-mono text-emerald-400 w-8 text-right">{config.batteryCells || 6}S</span>
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">{getRateLabel()}</label>
                                            <div className="flex items-center gap-4">
                                                <input 
                                                    type="number" 
                                                    value={config.dischargeRate} 
                                                    onChange={(e) => updateConfig('dischargeRate', parseFloat(e.target.value))}
                                                    className="bg-slate-900 border border-slate-600 rounded px-3 py-2 text-white font-mono text-sm w-32 focus:border-emerald-500 outline-none"
                                                />
                                                <span className="text-sm text-slate-400">{getRateUnit()}</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 mt-2">限制最大功率输出。</p>
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">能量转换效率 (Efficiency)</label>
                                            <div className="flex items-center gap-4">
                                                <input 
                                                    type="range" min="0.3" max="1.0" step="0.01"
                                                    value={config.chargeEfficiency} 
                                                    onChange={(e) => updateConfig('chargeEfficiency', parseFloat(e.target.value))}
                                                    className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                                />
                                                <span className="text-sm font-mono text-emerald-400 w-12 text-right">{(config.chargeEfficiency * 100).toFixed(0)}%</span>
                                            </div>
                                            <p className="text-[10px] text-slate-500 mt-2">
                                                {config.energySource === EnergySource.FUEL ? '燃油发电机转化效率。' : 'ESC/Motor 电能转化效率。'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* CONTROL TAB */}
                        {activeTab === 'CONTROL' && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                                <div className="flex p-1 bg-slate-800 rounded-lg mb-6">
                                    <button 
                                        onClick={() => updateConfig('flightAlgorithm', 'PID')}
                                        className={`flex-1 py-2 rounded text-xs font-bold transition-all ${config.flightAlgorithm === 'PID' ? 'bg-slate-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                                    >
                                        PID 经典控制
                                    </button>
                                    <button 
                                        onClick={() => updateConfig('flightAlgorithm', 'AI_ADAPTIVE')}
                                        className={`flex-1 py-2 rounded text-xs font-bold transition-all ${config.flightAlgorithm === 'AI_ADAPTIVE' ? 'bg-purple-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                                    >
                                        AI 自适应神经控制 (Adaptive)
                                    </button>
                                </div>

                                {config.flightAlgorithm === 'AI_ADAPTIVE' ? (
                                    <div className="bg-purple-900/10 border border-purple-500/30 rounded-xl p-6 text-center">
                                        <Brain className="w-12 h-12 text-purple-500 mx-auto mb-4 animate-pulse" />
                                        <h4 className="text-lg font-bold text-purple-200 mb-2">Neural Adaptive Controller Active</h4>
                                        <p className="text-sm text-purple-300/70 max-w-md mx-auto">
                                            系统将实时监控飞行状态误差，并动态调整控制增益。无需手动整定 PID 参数。
                                            <br/><br/>
                                            适用于变负载、强风干扰等非线性场景。
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        {/* Attitude Control Section */}
                                        <div className="bg-slate-800/30 border border-slate-700 rounded-xl p-4">
                                            <div className="text-xs font-bold text-cyan-400 uppercase mb-4 flex items-center gap-2">
                                                <Activity className="w-3 h-3" /> 姿态控制 (Attitude Control)
                                            </div>
                                            <div className="grid grid-cols-3 gap-4">
                                                {['roll', 'pitch', 'yaw'].map((axis) => (
                                                    <div key={axis} className="space-y-3">
                                                        <div className="text-[10px] font-bold text-slate-500 uppercase">{axis} Axis</div>
                                                        {(['p', 'i', 'd'] as const).map(term => (
                                                            <div key={term} className="flex items-center gap-2">
                                                                <span className="text-[10px] font-mono w-4 uppercase text-slate-500">{term}</span>
                                                                <input 
                                                                    type="range" 
                                                                    min="0" max={term === 'd' ? 0.5 : (term === 'i' ? 2 : 10)} step="0.01"
                                                                    value={config.pidGains[axis as keyof typeof config.pidGains][term]}
                                                                    onChange={(e) => updatePid(axis as any, term, parseFloat(e.target.value))}
                                                                    className="flex-1 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                                                                />
                                                                <span className="text-[10px] font-mono w-8 text-right text-white">
                                                                    {config.pidGains[axis as keyof typeof config.pidGains][term].toFixed(2)}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Position Control Section */}
                                        <div className="bg-slate-800/30 border border-slate-700 rounded-xl p-4">
                                            <div className="text-xs font-bold text-emerald-400 uppercase mb-4 flex items-center gap-2">
                                                <Move3d className="w-3 h-3" /> 位置控制 (Position Control)
                                            </div>
                                            
                                            {/* Position Loop */}
                                            <div className="mb-4">
                                                <div className="text-[10px] font-bold text-slate-400 uppercase mb-2 border-b border-slate-700 pb-1">Position Loop (P-Only)</div>
                                                <div className="grid grid-cols-3 gap-4">
                                                    {['posX', 'posY', 'posZ'].map((axis) => (
                                                        <div key={axis} className="space-y-2">
                                                            <div className="text-[10px] text-slate-500 uppercase">{axis.replace('pos', 'Pos ')}</div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[10px] font-mono w-4 uppercase text-slate-500">P</span>
                                                                <input 
                                                                    type="range" min="0" max="5" step="0.1"
                                                                    value={config.pidGains[axis as keyof typeof config.pidGains]['p']}
                                                                    onChange={(e) => updatePid(axis as any, 'p', parseFloat(e.target.value))}
                                                                    className="flex-1 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                                                />
                                                                <span className="text-[10px] font-mono w-8 text-right text-white">
                                                                    {config.pidGains[axis as keyof typeof config.pidGains]['p'].toFixed(1)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Velocity Loop */}
                                            <div>
                                                <div className="text-[10px] font-bold text-slate-400 uppercase mb-2 border-b border-slate-700 pb-1">Velocity Loop (PID)</div>
                                                <div className="grid grid-cols-3 gap-4">
                                                    {['velX', 'velY', 'velZ'].map((axis) => (
                                                        <div key={axis} className="space-y-2">
                                                            <div className="text-[10px] text-slate-500 uppercase">{axis.replace('vel', 'Vel ')}</div>
                                                            {(['p', 'i', 'd'] as const).map(term => (
                                                                <div key={term} className="flex items-center gap-2">
                                                                    <span className="text-[10px] font-mono w-4 uppercase text-slate-500">{term}</span>
                                                                    <input 
                                                                        type="range" min="0" max={term === 'd' ? 0.5 : 8} step="0.01"
                                                                        value={config.pidGains[axis as keyof typeof config.pidGains][term]}
                                                                        onChange={(e) => updatePid(axis as any, term, parseFloat(e.target.value))}
                                                                        className="flex-1 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                                                    />
                                                                    <span className="text-[10px] font-mono w-8 text-right text-white">
                                                                        {config.pidGains[axis as keyof typeof config.pidGains][term].toFixed(2)}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* PRESETS TAB */}
                        {activeTab === 'PRESETS' && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700 flex gap-2">
                                    <input 
                                        type="text" 
                                        value={presetName}
                                        onChange={(e) => setPresetName(e.target.value)}
                                        placeholder="Preset Name..."
                                        className="flex-1 bg-slate-900 border border-slate-600 rounded px-3 text-sm text-white focus:border-amber-500 outline-none"
                                    />
                                    <button onClick={savePreset} disabled={!presetName} className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded font-bold text-xs flex items-center gap-2 transition-all">
                                        <Save className="w-4 h-4" /> 保存当前配置
                                    </button>
                                </div>

                                <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                                    {presets.map(preset => (
                                        <div key={preset.id} className="bg-slate-900 border border-slate-800 p-3 rounded-lg flex justify-between items-center group hover:border-slate-600 transition-colors">
                                            <div>
                                                <div className="font-bold text-sm text-slate-200">{preset.name}</div>
                                                <div className="text-[10px] text-slate-500 font-mono">
                                                    {preset.config.type} | {(preset.config.massEmpty + preset.config.massPayload).toFixed(1)}kg | {preset.config.energySource}
                                                </div>
                                            </div>
                                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => loadPreset(preset)} className="p-1.5 hover:bg-slate-800 rounded text-cyan-400" title="Load"><Upload className="w-4 h-4"/></button>
                                                <button onClick={() => deletePreset(preset.id)} className="p-1.5 hover:bg-slate-800 rounded text-red-400" title="Delete"><Trash2 className="w-4 h-4"/></button>
                                            </div>
                                        </div>
                                    ))}
                                    {presets.length === 0 && <div className="text-center text-slate-600 py-4 text-xs">暂无保存的预设配置</div>}
                                </div>

                                <div className="border-t border-slate-800 pt-4 flex justify-between">
                                    <button onClick={exportPreset} className="text-xs text-slate-400 hover:text-white flex items-center gap-2"><Download className="w-4 h-4"/> 导出 JSON</button>
                                    <label className="text-xs text-slate-400 hover:text-white flex items-center gap-2 cursor-pointer">
                                        <Upload className="w-4 h-4"/> 导入 JSON
                                        <input type="file" className="hidden" accept=".json" onChange={importPreset} />
                                    </label>
                                </div>
                            </div>
                        )}

                    </div>

                    {/* Footer Actions */}
                    <div className="p-6 border-t border-slate-800 bg-slate-900/80 flex gap-4">
                        <button 
                            onClick={onClose}
                            className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg transition-all"
                        >
                            取消 (CANCEL)
                        </button>
                        <button 
                            onClick={handleConfirm}
                            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition-all shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2"
                        >
                            <CheckCircle2 className="w-5 h-5" /> 确认并创建 (CREATE)
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};