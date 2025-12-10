
import React, { useState, useEffect } from 'react';
import { 
    Activity, Battery, Signal, Clock, AlertTriangle, CheckCircle2, 
    RefreshCw, Search, Filter, ShieldCheck, Download, UploadCloud,
    Crosshair, Trash2, Zap, Wifi
} from 'lucide-react';
import { DroneNode, DroneStatus, FleetSummary } from '../api_types';

// Mock Data Generator
const generateMockFleet = (count: number): DroneNode[] => {
    return Array.from({ length: count }).map((_, i) => {
        const id = (i + 1).toString().padStart(4, '0');
        const isOffline = Math.random() > 0.95;
        const isError = !isOffline && Math.random() > 0.98;
        const status: DroneStatus = isOffline ? 'OFFLINE' : isError ? 'ERROR' : Math.random() > 0.5 ? 'IDLE' : 'ARMED';
        
        return {
            id: `ds_${id}`,
            fleetId: 'fleet_alpha',
            hardwareMac: `00:1A:2B:3C:${id.slice(0,2)}:${id.slice(2)}`,
            callsign: `Alpha-${id}`,
            status: status,
            location: {
                lat: 40.057030 + (Math.random() - 0.5) * 0.001,
                lon: 116.294615 + (Math.random() - 0.5) * 0.001,
                alt: status === 'OFFLINE' ? 0 : 0.5
            },
            battery: isOffline ? 0 : Math.floor(85 + Math.random() * 15),
            // Initial uncalibrated state
            clockOffsetMs: Math.floor(Math.random() * 300 - 150), // +/- 150ms
            gpsVariance: 1.5 + Math.random() * 2.5, // 1.5m - 4.0m error
            signalDbm: -40 - Math.floor(Math.random() * 30),
            lastSeen: Date.now() - (isOffline ? 100000 : Math.floor(Math.random() * 100))
        };
    });
};

export const FleetDashboard: React.FC = () => {
    const [drones, setDrones] = useState<DroneNode[]>([]);
    const [summary, setSummary] = useState<FleetSummary>({ total: 0, online: 0, airborne: 0, errors: 0, avgBattery: 0, minBattery: 0 });
    const [filter, setFilter] = useState<'ALL' | 'ONLINE' | 'ERROR' | 'LOW_BAT'>('ALL');
    const [search, setSearch] = useState('');
    
    // Calibration State
    const [alignState, setAlignState] = useState<'IDLE' | 'SYNC_TIME' | 'ALIGN_POS' | 'COMPLETE'>('IDLE');
    const [lastAlignTime, setLastAlignTime] = useState<Date | null>(null);

    // Initial Load
    useEffect(() => {
        const mockData = generateMockFleet(500); 
        setDrones(mockData);
    }, []);

    // Update summary whenever drones change
    useEffect(() => {
        const online = drones.filter(d => d.status !== 'OFFLINE');
        const batteries = online.map(d => d.battery);
        
        setSummary({
            total: drones.length,
            online: online.length,
            airborne: drones.filter(d => d.status === 'AIRBORNE').length,
            errors: drones.filter(d => d.status === 'ERROR').length,
            avgBattery: batteries.length ? Math.floor(batteries.reduce((a,b)=>a+b,0)/batteries.length) : 0,
            minBattery: batteries.length ? Math.min(...batteries) : 0
        });
    }, [drones]);

    // Alignment Simulation Logic
    const handleAutoAlign = () => {
        if (alignState !== 'IDLE' && alignState !== 'COMPLETE') return;
        
        // Stage 1: Time Sync (NTP)
        setAlignState('SYNC_TIME');
        
        setTimeout(() => {
            setDrones(prev => prev.map(d => {
                if (d.status === 'OFFLINE') return d;
                return {
                    ...d,
                    clockOffsetMs: Math.floor(Math.random() * 6 - 3) // Target < 5ms
                };
            }));

            // Stage 2: Position Align (RTK)
            setAlignState('ALIGN_POS');
            setTimeout(() => {
                setDrones(prev => prev.map(d => {
                    if (d.status === 'OFFLINE') return d;
                    return {
                        ...d,
                        gpsVariance: 0.02 + Math.random() * 0.08 // Target < 0.1m
                    };
                }));
                
                setAlignState('COMPLETE');
                setLastAlignTime(new Date());
                
                // Return to IDLE after showing success
                setTimeout(() => setAlignState('IDLE'), 3000);
            }, 2500);
        }, 2000);
    };

    const handleDelete = (id: string) => {
        if (id === 'ds_0001') {
            alert("Cannot delete Leader node.");
            return;
        }
        if (window.confirm(`Are you sure you want to remove node ${id}? This will disconnect telemetry.`)) {
            setDrones(prev => prev.filter(d => d.id !== id));
        }
    };

    const getStatusColor = (status: DroneStatus) => {
        switch(status) {
            case 'AIRBORNE': return 'text-cyan-400';
            case 'ARMED': return 'text-emerald-400';
            case 'IDLE': return 'text-slate-400';
            case 'ERROR': return 'text-red-500';
            case 'OFFLINE': return 'text-slate-600';
            default: return 'text-slate-500';
        }
    };

    const getStatusDot = (status: DroneStatus) => {
        switch(status) {
            case 'AIRBORNE': return 'bg-cyan-500 shadow-[0_0_8px_rgba(34,211,238,0.6)]';
            case 'ARMED': return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]';
            case 'IDLE': return 'bg-slate-400';
            case 'ERROR': return 'bg-red-500 animate-pulse';
            case 'OFFLINE': return 'bg-slate-700';
            default: return 'bg-slate-500';
        }
    };

    const getBatteryColor = (level: number) => {
        if (level > 50) return 'bg-emerald-500';
        if (level > 20) return 'bg-yellow-500';
        return 'bg-red-500';
    };

    const filteredDrones = drones.filter(d => {
        const matchesSearch = d.callsign.toLowerCase().includes(search.toLowerCase()) || 
                              d.hardwareMac.toLowerCase().includes(search.toLowerCase()) ||
                              d.id.toLowerCase().includes(search.toLowerCase());
        if (!matchesSearch) return false;

        if (filter === 'ALL') return true;
        if (filter === 'ONLINE') return d.status !== 'OFFLINE';
        if (filter === 'ERROR') return d.status === 'ERROR';
        if (filter === 'LOW_BAT') return d.battery < 30 && d.status !== 'OFFLINE';
        return true;
    });

    return (
        <div className="flex flex-col h-full bg-slate-900/50">
            {/* Toolbar */}
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm shrink-0">
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                        <input 
                            type="text" 
                            placeholder="Search ID / Callsign..." 
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg pl-9 pr-4 py-2 w-64 focus:border-cyan-500 outline-none transition-all placeholder:text-slate-600"
                        />
                    </div>
                    <div className="flex bg-slate-800 rounded-lg p-1 border border-slate-700">
                        {[
                            { id: 'ALL', label: 'ALL' },
                            { id: 'ONLINE', label: 'ONLINE' },
                            { id: 'ERROR', label: 'ERRORS' },
                            { id: 'LOW_BAT', label: 'LOW BAT' }
                        ].map(f => (
                            <button
                                key={f.id}
                                onClick={() => setFilter(f.id as any)}
                                className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${filter === f.id ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-right mr-4 hidden xl:block">
                        <div className="text-[10px] text-slate-500 font-bold uppercase">System Alignment</div>
                        <div className={`text-xs font-mono ${alignState === 'COMPLETE' || lastAlignTime ? 'text-emerald-400' : 'text-yellow-500'}`}>
                            {alignState === 'IDLE' ? (lastAlignTime ? `ALIGNED ${lastAlignTime.toLocaleTimeString()}` : 'UNCALIBRATED') :
                             alignState === 'SYNC_TIME' ? 'SYNCING CLOCKS...' :
                             alignState === 'ALIGN_POS' ? 'ALIGNING RTK...' : 'CALIBRATION COMPLETE'}
                        </div>
                    </div>
                    <button 
                        onClick={handleAutoAlign}
                        disabled={alignState !== 'IDLE' && alignState !== 'COMPLETE'}
                        className={`flex items-center gap-2 px-4 py-2 text-white text-xs font-bold rounded-lg transition-all shadow-lg disabled:opacity-50 ${alignState === 'COMPLETE' ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/20' : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-900/20'}`}
                    >
                        {alignState === 'IDLE' || alignState === 'COMPLETE' ? <Crosshair className="w-4 h-4" /> : <RefreshCw className="w-4 h-4 animate-spin" />}
                        {alignState === 'IDLE' || alignState === 'COMPLETE' ? 'ONE-CLICK ALIGN' : 'CALIBRATING...'}
                    </button>
                    <button className="p-2 text-slate-400 hover:text-emerald-400 bg-slate-800 border border-slate-700 rounded-lg transition-colors">
                        <UploadCloud className="w-4 h-4" />
                    </button>
                    <button className="p-2 text-slate-400 hover:text-cyan-400 bg-slate-800 border border-slate-700 rounded-lg transition-colors">
                        <Download className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Metrics Header */}
            <div className="grid grid-cols-6 gap-4 p-4 border-b border-slate-800 bg-slate-900/30 shrink-0">
                <MetricCard label="TOTAL NODES" value={summary.total} icon={Activity} color="text-slate-200" />
                <MetricCard label="ONLINE" value={summary.online} icon={Wifi} color="text-emerald-400" />
                <MetricCard label="AIRBORNE" value={summary.airborne} icon={UploadCloud} color="text-cyan-400" />
                <MetricCard label="ERRORS" value={summary.errors} icon={AlertTriangle} color="text-red-500" />
                <MetricCard label="AVG BATTERY" value={`${summary.avgBattery}%`} icon={Battery} color={summary.avgBattery > 50 ? 'text-emerald-400' : 'text-yellow-400'} />
                <MetricCard label="LOWEST BAT" value={`${summary.minBattery}%`} icon={Battery} color={summary.minBattery > 20 ? 'text-slate-400' : 'text-red-500'} />
            </div>

            {/* Data Table */}
            <div className="flex-1 overflow-auto custom-scrollbar p-4">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-900/90 backdrop-blur sticky top-0 z-10 text-[10px] font-bold text-slate-500 uppercase tracking-wider shadow-sm">
                        <tr>
                            <th className="p-3 border-b border-slate-700 rounded-tl-lg">ID / Callsign</th>
                            <th className="p-3 border-b border-slate-700">MAC Address</th>
                            <th className="p-3 border-b border-slate-700">Status</th>
                            <th className="p-3 border-b border-slate-700">Battery</th>
                            <th className="p-3 border-b border-slate-700">Signal (RSSI)</th>
                            <th className="p-3 border-b border-slate-700">Clock Offset</th>
                            <th className="p-3 border-b border-slate-700">GPS Variance</th>
                            <th className="p-3 border-b border-slate-700 text-right rounded-tr-lg">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="text-xs font-mono text-slate-300">
                        {filteredDrones.map(drone => (
                            <tr key={drone.id} className="border-b border-slate-800/50 hover:bg-slate-800/40 transition-colors group">
                                <td className="p-3 font-bold text-white">
                                    <div className="flex flex-col">
                                        <span>{drone.callsign}</span>
                                        <span className="text-[10px] text-slate-500 font-normal">{drone.id}</span>
                                    </div>
                                </td>
                                <td className="p-3 text-slate-500 font-mono">{drone.hardwareMac}</td>
                                <td className={`p-3`}>
                                    <div className="flex items-center gap-2">
                                        <div className={`w-2 h-2 rounded-full ${getStatusDot(drone.status)}`}></div>
                                        <span className={getStatusColor(drone.status)}>{drone.status}</span>
                                    </div>
                                </td>
                                <td className="p-3">
                                    <div className="flex items-center gap-2">
                                        <div className="w-16 h-2 bg-slate-700 rounded-full overflow-hidden">
                                            <div 
                                                className={`h-full ${getBatteryColor(drone.battery)}`} 
                                                style={{ width: `${drone.battery}%` }}
                                            ></div>
                                        </div>
                                        <span className="text-slate-400 w-8 text-right">{drone.battery}%</span>
                                    </div>
                                </td>
                                <td className="p-3">
                                    <div className="flex items-center gap-2">
                                        <Signal className={`w-3 h-3 ${drone.signalDbm > -60 ? 'text-emerald-500' : drone.signalDbm > -80 ? 'text-yellow-500' : 'text-red-500'}`} />
                                        <span>{drone.signalDbm} dBm</span>
                                    </div>
                                </td>
                                <td className={`p-3 font-mono ${Math.abs(drone.clockOffsetMs) > 10 ? 'text-red-400 font-bold' : 'text-emerald-400'}`}>
                                    {drone.clockOffsetMs > 0 ? '+' : ''}{drone.clockOffsetMs} ms
                                </td>
                                <td className={`p-3 font-mono ${drone.gpsVariance > 1.0 ? 'text-red-400 font-bold' : drone.gpsVariance > 0.5 ? 'text-yellow-400' : 'text-emerald-400'}`}>
                                    ±{drone.gpsVariance.toFixed(2)} m
                                </td>
                                <td className="p-3 text-right">
                                    <button 
                                        onClick={() => handleDelete(drone.id)}
                                        className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-900/20 rounded transition-colors opacity-0 group-hover:opacity-100"
                                        title="Remove Node"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                
                {filteredDrones.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                        <Filter className="w-10 h-10 mb-4 opacity-50" />
                        <p>No drones found matching criteria.</p>
                        {filter !== 'ALL' && <button onClick={() => setFilter('ALL')} className="mt-2 text-cyan-500 hover:underline text-xs">Clear Filters</button>}
                    </div>
                )}
            </div>
        </div>
    );
};

const MetricCard = ({ label, value, icon: Icon, color }: any) => (
    <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-3 flex flex-col justify-between h-20 hover:bg-slate-800/60 transition-colors">
        <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold text-slate-500">{label}</span>
            <Icon className="w-4 h-4 text-slate-600" />
        </div>
        <div className={`text-2xl font-mono font-bold ${color}`}>{value}</div>
    </div>
);
