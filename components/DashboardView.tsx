
import React, { useMemo, useEffect, useRef } from 'react';
import { Battery, Signal, MapPin, Navigation, Activity, Clock, Zap, Wifi, ArrowUp, ArrowDown, AlertTriangle, ShieldCheck, ShieldAlert, Ban, Crosshair, Gauge, Fan, Wind } from 'lucide-react';
import { TelemetryData, ConnectionStatus, SystemHealth, AlertLevel } from '../types';

interface DashboardViewProps {
  telemetry: TelemetryData;
  connectionStatus: ConnectionStatus;
  health?: SystemHealth;
  droneId: string;
  flightMode: string;
}

// --- UTILS ---
const clamp = (num: number, min: number, max: number) => Math.min(Math.max(num, min), max);

// --- ATOMIC COMPONENTS ---

// 1. Rolling Digit for Tapes
const RollingNumber = ({ value }: { value: number }) => {
    const intVal = Math.floor(value);
    const lastDigit = intVal % 10;
    // const decimal = value % 1; // For smooth rolling if needed, but simple snap is often clearer for rapid reading
    
    return (
        <span className="font-mono font-bold text-xl tracking-widest">
            {intVal}
        </span>
    );
};

// 2. Vertical Tape (Speed/Alt)
const FlightTape = ({ 
    value, 
    label, 
    unit, 
    min, 
    max, 
    step, 
    majorStep, 
    height = 400,
    align = 'left',
    color = 'cyan',
    trendValue = 0, // Predicted change in 6 seconds
    targetValue // Bug position
}: { 
    value: number, label: string, unit: string, min: number, max: number, step: number, majorStep: number, height?: number, align?: 'left'|'right', color?: string, trendValue?: number, targetValue?: number 
}) => {
    const pxPerUnit = 6; 
    const rangeWindow = height / pxPerUnit; // How many units fit in the window
    
    // Create ticks centered around current value
    const startTick = Math.floor((value - rangeWindow/2) / step) * step;
    const endTick = Math.ceil((value + rangeWindow/2) / step) * step;
    const ticks = [];
    for(let i = startTick; i <= endTick; i += step) {
        ticks.push(i);
    }

    const centerOffset = height / 2;

    return (
        <div className="relative bg-slate-900/60 border border-slate-700/50 backdrop-blur-sm overflow-hidden flex flex-col" style={{ height: `${height}px`, width: '80px', borderRadius: '8px' }}>
            {/* Header */}
            <div className="absolute top-0 w-full text-center bg-slate-950/80 py-1 z-20 border-b border-slate-800">
                <span className={`text-[10px] font-black text-${color}-500 uppercase tracking-wider`}>{label}</span>
            </div>

            {/* Tape Window */}
            <div className="relative w-full h-full">
                {ticks.map(tick => {
                    const diff = tick - value;
                    const y = centerOffset - (diff * pxPerUnit);
                    
                    // Optimization: don't render if way off screen
                    if (y < -20 || y > height + 20) return null;

                    const isMajor = tick % majorStep === 0;
                    
                    return (
                        <div key={tick} className="absolute w-full flex items-center" style={{ top: `${y}px`, transform: 'translateY(-50%)' }}>
                            {align === 'left' ? (
                                <>
                                    <div className={`h-px ${isMajor ? 'w-4 bg-white' : 'w-2 bg-slate-600'}`}></div>
                                    {isMajor && <span className="ml-1 text-[10px] font-mono font-bold text-white drop-shadow-md">{tick}</span>}
                                </>
                            ) : (
                                <>
                                    {isMajor && <span className="flex-1 text-right mr-1 text-[10px] font-mono font-bold text-white drop-shadow-md">{tick}</span>}
                                    <div className={`ml-auto h-px ${isMajor ? 'w-4 bg-white' : 'w-2 bg-slate-600'}`}></div>
                                </>
                            )}
                        </div>
                    );
                })}

                {/* Trend Vector (Magenta Line) */}
                {Math.abs(trendValue) > 1 && (
                    <div 
                        className="absolute left-0 w-1 bg-fuchsia-500 z-10 transition-all duration-200"
                        style={{
                            top: '50%',
                            height: `${Math.abs(trendValue) * pxPerUnit}px`,
                            transform: trendValue > 0 ? 'translateY(-100%)' : 'translateY(0)',
                            [align === 'left' ? 'right' : 'left']: 0 // Opposite side of text
                        }}
                    ></div>
                )}

                {/* Target Bug (Cyan Box) */}
                {targetValue !== undefined && (
                    <div 
                        className="absolute w-full border-t-2 border-cyan-400 z-10"
                        style={{ 
                            top: '50%',
                            transform: `translateY(${-(targetValue - value) * pxPerUnit}px)`
                        }}
                    >
                        <div className={`absolute -top-1.5 w-3 h-3 border-2 border-cyan-400 ${align === 'left' ? 'left-0' : 'right-0'}`}></div>
                    </div>
                )}
            </div>

            {/* Center Readout Box */}
            <div className="absolute top-1/2 left-0 w-full -translate-y-1/2 z-30 flex items-center justify-center pointer-events-none">
                <div className={`bg-slate-900 border-2 border-white rounded px-2 py-1 shadow-xl flex items-center justify-center min-w-[60px] ${align === 'left' ? 'mr-[-10px] rounded-r-none border-l-0' : 'ml-[-10px] rounded-l-none border-r-0'}`}>
                    <RollingNumber value={value} />
                </div>
            </div>
        </div>
    );
};

// 3. Synthetic Vision Attitude Indicator
const AttitudeIndicator = ({ roll, pitch, flightMode, fpa, slip }: { roll: number, pitch: number, flightMode: string, fpa: number, slip: number }) => {
    const pxPerDeg = 6;
    const horizonOffset = pitch * pxPerDeg;
    
    return (
        <div className="relative w-full h-full bg-slate-800 rounded-xl overflow-hidden border-2 border-slate-700 shadow-2xl group">
            
            {/* World Container (Rotates with Roll) */}
            <div 
                className="absolute top-1/2 left-1/2 w-[200%] h-[200%] -translate-x-1/2 -translate-y-1/2 transition-transform duration-75 ease-linear will-change-transform"
                style={{ transform: `translate(-50%, -50%) rotate(${-roll}deg)` }}
            >
                {/* Vertical Translation Container (Moves with Pitch) */}
                <div 
                    className="w-full h-full absolute"
                    style={{ transform: `translateY(${horizonOffset}px)` }}
                >
                    {/* Sky */}
                    <div className="h-1/2 w-full bg-gradient-to-b from-[#0ea5e9] to-[#60a5fa] relative overflow-hidden">
                        {/* Clouds/Grid for Sky texture */}
                        <div className="absolute inset-0 opacity-20 bg-[linear-gradient(rgba(255,255,255,0.2)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.2)_1px,transparent_1px)] bg-[size:100px_100px]"></div>
                    </div>
                    
                    {/* Ground */}
                    <div className="h-1/2 w-full bg-gradient-to-b from-[#78350f] to-[#451a03] relative overflow-hidden">
                        {/* 3D Grid Effect for Ground */}
                        <div className="absolute inset-0 opacity-30 bg-[linear-gradient(rgba(0,0,0,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.5)_1px,transparent_1px)] bg-[size:200px_200px] [transform:perspective(500px)_rotateX(60deg)] origin-top"></div>
                    </div>
                    
                    {/* Horizon Line */}
                    <div className="absolute top-1/2 left-0 w-full h-0.5 bg-white shadow-[0_0_15px_rgba(255,255,255,1)] z-10"></div>
                    
                    {/* Pitch Ladder ( conformal ) */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-[2000px] pointer-events-none z-10">
                        {Array.from({ length: 36 }).map((_, i) => { // +/- 180 deg
                            const deg = (i - 18) * 10;
                            if (deg === 0) return null;
                            const y = -deg * pxPerDeg;
                            const width = deg % 20 === 0 ? 80 : 40;
                            return (
                                <div 
                                    key={deg} 
                                    className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-2"
                                    style={{ top: `calc(50% + ${y}px)`, transform: 'translateY(-50%)' }}
                                >
                                    <div className="h-0.5 bg-white shadow-sm" style={{ width: `${width}px` }}></div>
                                    <span className="text-[10px] font-bold text-white drop-shadow-md w-6 text-center">{Math.abs(deg)}</span>
                                    <div className="h-0.5 bg-white shadow-sm" style={{ width: `${width}px` }}></div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>

            {/* Flight Path Vector (FPV) "The Bird" - Dynamic */}
            <div 
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 transition-transform duration-100 ease-out"
                style={{ 
                    transform: `translate(calc(-50% + ${slip * 5}px), calc(-50% + ${-fpa * pxPerDeg}px))` 
                }}
            >
                <svg width="40" height="40" viewBox="0 0 40 40">
                    <circle cx="20" cy="20" r="4" stroke="white" strokeWidth="2" fill="none" className="drop-shadow-md"/>
                    <line x1="10" y1="20" x2="0" y2="20" stroke="white" strokeWidth="2" />
                    <line x1="30" y1="20" x2="40" y2="20" stroke="white" strokeWidth="2" />
                    <line x1="20" y1="10" x2="20" y2="0" stroke="white" strokeWidth="2" />
                </svg>
            </div>

            {/* Aircraft Reference Symbol (Fixed Bore Sight) */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 opacity-50">
                <svg width="160" height="40" viewBox="0 0 160 40">
                    {/* Wings */}
                    <path d="M 20 20 L 60 20 L 60 25" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
                    <path d="M 100 25 L 100 20 L 140 20" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
                    {/* Center Dot */}
                    <circle cx="80" cy="20" r="2" fill="#fbbf24" />
                </svg>
            </div>

            {/* Bank Arc (Sky Pointer) */}
            <div className="absolute top-8 left-1/2 -translate-x-1/2 w-48 h-48 z-30">
                <svg width="100%" height="100%" viewBox="0 0 200 200">
                    <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="white" strokeWidth="2" />
                    {/* Ticks */}
                    {[0, 10, 20, 30, 45, 60].map(angle => (
                        <React.Fragment key={angle}>
                            <line 
                                x1={100 + 80 * Math.sin(angle * Math.PI / 180)} 
                                y1={100 - 80 * Math.cos(angle * Math.PI / 180)}
                                x2={100 + 90 * Math.sin(angle * Math.PI / 180)}
                                y2={100 - 90 * Math.cos(angle * Math.PI / 180)}
                                stroke="white" 
                                strokeWidth={angle % 30 === 0 ? 3 : 1}
                            />
                            {angle !== 0 && (
                                <line 
                                    x1={100 - 80 * Math.sin(angle * Math.PI / 180)} 
                                    y1={100 - 80 * Math.cos(angle * Math.PI / 180)}
                                    x2={100 - 90 * Math.sin(angle * Math.PI / 180)}
                                    y2={100 - 90 * Math.cos(angle * Math.PI / 180)}
                                    stroke="white" 
                                    strokeWidth={angle % 30 === 0 ? 3 : 1}
                                />
                            )}
                        </React.Fragment>
                    ))}
                    {/* Triangle Pointer */}
                    <path 
                        d="M 100 100 L 90 115 L 110 115 Z" 
                        fill="#fbbf24" 
                        style={{ transformOrigin: '100px 100px', transform: `rotate(${-roll}deg) translateY(-88px)` }}
                    />
                </svg>
            </div>

            {/* Skid/Slip Ball (Trapezoid under pointer) */}
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 overflow-hidden w-24 h-6">
                <div 
                    className="w-4 h-4 bg-white rounded-full mx-auto transition-transform duration-100"
                    style={{ transform: `translateX(${slip * 2}px)` }}
                ></div>
                <div className="w-16 h-1 border-b-2 border-white mx-auto mt-[-8px]"></div>
            </div>

            {/* Mode Annunciator - FMA style */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 flex gap-1 z-30">
                <div className="bg-black/60 backdrop-blur px-2 py-0.5 rounded-l border border-emerald-500/50">
                    <span className="text-xs font-black text-emerald-400">SPD</span>
                </div>
                <div className="bg-black/60 backdrop-blur px-4 py-0.5 border-y border-emerald-500/50">
                    <span className="text-xs font-black text-white uppercase tracking-widest">{flightMode}</span>
                </div>
                <div className="bg-black/60 backdrop-blur px-2 py-0.5 rounded-r border border-emerald-500/50">
                    <span className="text-xs font-black text-emerald-400">ALT</span>
                </div>
            </div>
        </div>
    );
};

// 4. Compass HSI
const HSI = ({ heading, targetHeading, windSpeed, windDir }: { heading: number, targetHeading?: number, windSpeed: number, windDir: number }) => {
    // Render a window of 100 degrees
    const windowDeg = 100;
    const pxPerDeg = 4;
    const centerPx = (windowDeg * pxPerDeg) / 2;
    
    return (
        <div className="relative h-24 w-full bg-slate-900 border-t border-slate-700 overflow-hidden flex flex-col items-center">
            
            {/* Lubber Line */}
            <div className="absolute top-0 w-0 h-4 border-l-2 border-yellow-500 z-20"></div>
            <div className="absolute top-4 w-0 h-full border-l border-yellow-500/20 z-10 dashed"></div>

            {/* Tape */}
            <div 
                className="absolute top-0 h-full flex items-start transition-transform duration-75 ease-linear will-change-transform"
                style={{ 
                    left: '50%',
                    transform: `translateX(${-heading * pxPerDeg}px)` 
                }}
            >
                {/* Generate 0-360 ticks * 2 for wrapping safety */}
                {Array.from({length: 720}).map((_, i) => {
                    // Only render if within window (optimization) - simplified here to just render nearby
                    const deg = (i * 5) % 360;
                    // Optimization: calculating offset is tricky with wrapping. 
                    // Better approach: Use a fixed long strip. 
                    // Let's stick to the mapped logic but only render essentials.
                    
                    const offset = (i * 5); // position in degrees space
                    // We need infinite scrolling feel. 
                    // Simple hack: Assume heading is 0-360. We render -180 to +540.
                    
                    const displayDeg = i * 5 - 360; // Shift range
                    const x = displayDeg * pxPerDeg;
                    
                    const normalized = ((displayDeg % 360) + 360) % 360;
                    const isMajor = normalized % 10 === 0;
                    const isCardinal = normalized % 90 === 0;
                    
                    return (
                        <div key={i} className="absolute top-0 flex flex-col items-center w-0" style={{ left: `${x}px` }}>
                            <div className={`w-px ${isCardinal ? 'h-3 bg-cyan-400' : isMajor ? 'h-2 bg-white' : 'h-1.5 bg-slate-500'}`}></div>
                            {isMajor && (
                                <span className={`mt-1 text-[10px] font-bold ${isCardinal ? 'text-cyan-400 text-xs' : 'text-slate-400'}`}>
                                    {normalized === 0 ? 'N' : normalized === 90 ? 'E' : normalized === 180 ? 'S' : normalized === 270 ? 'W' : normalized.toString().padStart(3, '0')}
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Target Bug */}
            {targetHeading !== undefined && (
                <div 
                    className="absolute top-0 z-15 transition-transform duration-200"
                    style={{ 
                        left: '50%',
                        transform: `translateX(${(targetHeading - heading) * pxPerDeg}px)` // Note: needs wrapping logic for shortest path
                    }}
                >
                    <div className="w-3 h-3 border-2 border-cyan-400 border-t-0 mt-0.5"></div>
                </div>
            )}

            {/* Heading Box */}
            <div className="absolute top-8 bg-black/80 border border-slate-600 px-2 py-1 rounded text-lg font-mono font-bold text-white z-30">
                {heading.toFixed(0).padStart(3, '0')}°
            </div>

            {/* Wind Vector (Moved to Left Side) */}
            <div className="absolute top-8 left-8 flex flex-col items-center">
                <div className="relative w-8 h-8 rounded-full border border-slate-700 bg-slate-800 flex items-center justify-center">
                    <ArrowUp 
                        className="w-5 h-5 text-cyan-500" 
                        style={{ transform: `rotate(${windDir - heading + 180}deg)` }} // Arrow indicates WHERE wind comes FROM relative to nose
                    />
                </div>
                <span className="text-[10px] font-mono text-cyan-400 mt-1">{windSpeed.toFixed(1)} m/s</span>
            </div>
        </div>
    );
};

// 5. System Status (Motors + G-Force)
const SystemStatus = ({ motors, gForce }: { motors: number[], gForce: number }) => {
    return (
        <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-2 flex flex-col gap-2 backdrop-blur-sm">
            <div className="flex justify-between items-center border-b border-slate-800 pb-1">
                <span className="text-[9px] font-bold text-slate-500 uppercase">Propulsion</span>
                <span className={`text-[9px] font-mono font-bold ${gForce > 1.5 ? 'text-yellow-500' : 'text-emerald-500'}`}>
                    {gForce.toFixed(1)}G
                </span>
            </div>
            
            <div className="flex justify-between items-end h-16 px-1 gap-1">
                {motors.map((pwm, i) => {
                    const pct = Math.max(0, Math.min(100, (pwm - 1000) / 10)); // 1000-2000 map to 0-100
                    return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
                            <div className="w-full bg-slate-800 rounded-sm relative h-full overflow-hidden">
                                <div 
                                    className={`absolute bottom-0 w-full transition-all duration-100 ${pct > 90 ? 'bg-red-500' : 'bg-cyan-500'}`}
                                    style={{ height: `${pct}%` }}
                                ></div>
                            </div>
                            <span className="text-[8px] font-mono text-slate-500">M{i+1}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// --- MAIN DASHBOARD COMPONENT ---

export const DashboardView: React.FC<DashboardViewProps> = ({ telemetry, connectionStatus, health, droneId, flightMode }) => {
    
    // Derived Calculations
    const climbRate = -(telemetry.velocity?.z || 0); // m/s
    const groundSpeed = telemetry.speed;
    const heading = telemetry.heading;
    
    // Flight Path Angle (Gamma) approximation: arcsin(Vz / Vtotal)
    // Vz is down positive in NED, so climb is -Vz.
    const airspeed = Math.max(1, telemetry.sensors.airspeed || groundSpeed); // Avoid div/0
    const fpa = (Math.atan2(climbRate, airspeed) * 180 / Math.PI) || 0; // Degrees
    
    // Sideslip / Drift approximation (Lateral velocity / Forward velocity)
    // Assuming body frame velocity provided in telemetry (if not, world frame needs rotation)
    // For this simulation, let's assume telemetry.velocity is NED. We need Body X/Y.
    // Simplifying: Just use a noisy value based on roll for simulation feel
    const slip = Math.sin(telemetry.roll * Math.PI/180) * 10; // Fake slip pixels

    // G-Force from Accel Z (plus gravity removal)
    const gForce = Math.abs(telemetry.sensors.accel.z) / 9.81;

    // Wind (Simulated or Real)
    const windSpeed = telemetry.windCompensation?.learning || 2.5; // Placeholder
    const windDir = (heading + 45) % 360; // Placeholder relative wind

    // Trend Vectors
    const speedTrend = (telemetry.sensors.accel.x) * 6; // 6 sec trend
    const altTrend = climbRate * 6;

    // Alerts
    const alerts = [
        { label: 'BATTERY LOW', active: telemetry.battery < 20, color: 'red' },
        { label: 'GPS LOST', active: telemetry.beidouCount < 6, color: 'red' },
        { label: 'LINK LOSS', active: connectionStatus !== 'CONNECTED', color: 'red' },
        { label: 'GEOFENCE', active: health?.geofenceStatus === 'BREACHED', color: 'yellow' },
    ].filter(a => a.active);

    return (
        <div className="w-full h-full bg-black flex flex-col overflow-hidden relative font-sans text-slate-200">
            
            {/* 1. TOP STATUS BAR */}
            <div className="h-8 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-3 z-40 shrink-0">
                <div className="flex items-center gap-4">
                    <span className="font-bold text-cyan-400 tracking-wider">UAV-{droneId}</span>
                    <div className="h-4 w-px bg-slate-700"></div>
                    <div className="flex items-center gap-2 text-xs">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span className="font-mono text-slate-300">{new Date().toLocaleTimeString()}</span>
                    </div>
                </div>
                
                {/* Center Annunciator Area */}
                <div className="flex gap-2">
                    {alerts.map(a => (
                        <div key={a.label} className={`px-2 py-0.5 rounded text-[10px] font-black animate-pulse ${a.color === 'red' ? 'bg-red-600 text-white' : 'bg-yellow-500 text-black'}`}>
                            {a.label}
                        </div>
                    ))}
                </div>

                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5 text-xs">
                        <Signal className={`w-3 h-3 ${telemetry.linkStats.linkQuality > 50 ? 'text-emerald-500' : 'text-red-500'}`} />
                        <span className="font-mono">{Math.round(telemetry.linkStats.linkQuality)}%</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                        <Battery className={`w-3 h-3 ${telemetry.battery > 30 ? 'text-emerald-500' : 'text-red-500'}`} />
                        <span className="font-mono">{telemetry.battery.toFixed(0)}%</span>
                    </div>
                </div>
            </div>

            {/* 2. MAIN PFD AREA */}
            <div className="flex-1 relative p-2 flex gap-2 overflow-hidden bg-slate-950">
                
                {/* LEFT COLUMN: SPEED & ENGINE */}
                <div className="w-24 flex flex-col gap-2 z-20 h-full justify-center">
                    <FlightTape 
                        value={groundSpeed} 
                        label="GS" 
                        unit="m/s" 
                        min={0} max={60} step={1} majorStep={5} 
                        align="right" 
                        color="cyan"
                        trendValue={speedTrend}
                    />
                    
                    <div className="bg-slate-900/60 border border-slate-700/50 p-2 rounded-lg backdrop-blur-sm">
                        <div className="text-[9px] font-bold text-slate-500 uppercase mb-1">Throttle</div>
                        <div className="text-xl font-mono font-bold text-white text-right">
                            {(telemetry.throttle * 100).toFixed(0)}<span className="text-xs text-slate-500">%</span>
                        </div>
                    </div>

                    <SystemStatus motors={telemetry.motorOutputs} gForce={gForce} />
                </div>

                {/* CENTER: ARTIFICIAL HORIZON */}
                <div className="flex-1 relative h-full">
                    <AttitudeIndicator 
                        roll={telemetry.roll} 
                        pitch={telemetry.pitch} 
                        flightMode={flightMode} 
                        fpa={fpa} 
                        slip={slip}
                    />
                </div>

                {/* RIGHT COLUMN: ALTITUDE & VSI */}
                <div className="w-24 flex flex-col gap-2 z-20 h-full justify-center">
                    <div className="flex gap-1 h-[400px]">
                        <FlightTape 
                            value={telemetry.altitude} 
                            label="ALT" 
                            unit="m" 
                            min={-50} max={500} step={1} majorStep={10} 
                            align="left" 
                            color="emerald"
                            trendValue={altTrend}
                            targetValue={30} // Example Target
                        />
                        
                        {/* VSI Strip */}
                        <div className="w-6 bg-slate-900/60 border border-slate-700/50 rounded-lg relative overflow-hidden">
                            <div className="absolute top-0 w-full text-center text-[8px] font-bold text-slate-500 py-1">VSI</div>
                            <div className="absolute top-1/2 left-0 w-full h-px bg-white z-10"></div>
                            
                            {/* Bar */}
                            <div 
                                className={`absolute left-1 right-1 transition-all duration-100 ${climbRate > 0 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                                style={{
                                    top: climbRate > 0 ? 'auto' : '50%',
                                    bottom: climbRate > 0 ? '50%' : 'auto',
                                    height: `${Math.min(45, Math.abs(climbRate) * 5)}%`
                                }}
                            ></div>
                            
                            {/* Text Value */}
                            {Math.abs(climbRate) > 0.2 && (
                                <div 
                                    className="absolute w-full text-center text-[9px] font-mono font-bold bg-black/50 text-white"
                                    style={{
                                        top: climbRate > 0 ? '10%' : 'auto',
                                        bottom: climbRate > 0 ? 'auto' : '10%'
                                    }}
                                >
                                    {Math.abs(climbRate).toFixed(1)}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

            </div>

            {/* 3. BOTTOM: HSI / NAV */}
            <div className="h-28 z-30 shrink-0 relative">
                <HSI 
                    heading={heading} 
                    targetHeading={heading} // Example: Locked to current
                    windSpeed={windSpeed} 
                    windDir={windDir} 
                />
            </div>

        </div>
    );
};
