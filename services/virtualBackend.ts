

import { 
    Drone, TelemetryData, Waypoint, SwarmFormation, SwarmConfig, 
    SimEnvironment, FlightMode, Obstacle,
    Px4Parameter, DroneSettings, ObstacleAvoidanceAlgorithm, SystemPerformance,
    CommanderState, ArmingState, EnergySource, UavType, PidGains, BatteryType, FuelType
} from '../types';
import { CoordinateService } from './coordinateService';

const PX4_DEFAULTS: Px4Parameter[] = [
    // --- COMMANDER ---
    { name: 'COM_LOW_BAT_ACT', value: 2, default: 2, min: 0, max: 3, type: 'INT', description: 'Action when battery is low (0:Warn, 2:RTL, 3:Land).', group: 'COMMANDER' },
    { name: 'COM_DISARM_LAND', value: 2.0, default: 2.0, min: 0, max: 10, type: 'FLOAT', description: 'Time to auto-disarm after landing (seconds).', group: 'COMMANDER' },
    { name: 'COM_RC_IN_MODE', value: 0, default: 0, min: 0, max: 3, type: 'INT', description: 'RC input mode (0:RC-only, 1:Joystick).', group: 'COMMANDER' },

    // --- BATTERY ---
    { name: 'BAT_CRIT_THR', value: 0.15, default: 0.15, min: 0.05, max: 0.25, type: 'FLOAT', description: 'Critical battery threshold (0.0-1.0). Triggers critical action.', group: 'BATTERY' },
    { name: 'BAT_LOW_THR', value: 0.20, default: 0.20, min: 0.10, max: 0.30, type: 'FLOAT', description: 'Low battery threshold (0.0-1.0). Triggers warning.', group: 'BATTERY' },
    { name: 'BAT_N_CELLS', value: 6, default: 6, min: 3, max: 12, type: 'INT', description: 'Number of battery cells in series.', group: 'BATTERY' },
    { name: 'BAT_V_EMPTY', value: 3.5, default: 3.5, min: 3.0, max: 3.7, type: 'FLOAT', description: 'Voltage per cell when empty.', group: 'BATTERY' },
    { name: 'BAT_V_CHARGED', value: 4.2, default: 4.2, min: 4.0, max: 4.3, type: 'FLOAT', description: 'Voltage per cell when fully charged.', group: 'BATTERY' },

    // --- MULTICOPTER ATTITUDE CONTROL (MC_ATT_CTRL) ---
    { name: 'MC_ROLL_P', value: 6.5, default: 6.5, min: 1.0, max: 12.0, type: 'FLOAT', description: 'Roll P gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_PITCH_P', value: 6.5, default: 6.5, min: 1.0, max: 12.0, type: 'FLOAT', description: 'Pitch P gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_YAW_P', value: 2.8, default: 2.8, min: 1.0, max: 5.0, type: 'FLOAT', description: 'Yaw P gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_ROLLRATE_P', value: 0.15, default: 0.15, min: 0.05, max: 0.3, type: 'FLOAT', description: 'Roll rate P gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_ROLLRATE_I', value: 0.05, default: 0.05, min: 0.0, max: 0.2, type: 'FLOAT', description: 'Roll rate I gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_ROLLRATE_D', value: 0.003, default: 0.003, min: 0.0, max: 0.01, type: 'FLOAT', description: 'Roll rate D gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_PITCHRATE_P', value: 0.15, default: 0.15, min: 0.05, max: 0.3, type: 'FLOAT', description: 'Pitch rate P gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_PITCHRATE_I', value: 0.05, default: 0.05, min: 0.0, max: 0.2, type: 'FLOAT', description: 'Pitch rate I gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_PITCHRATE_D', value: 0.003, default: 0.003, min: 0.0, max: 0.01, type: 'FLOAT', description: 'Pitch rate D gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_YAWRATE_P', value: 0.2, default: 0.2, min: 0.1, max: 0.5, type: 'FLOAT', description: 'Yaw rate P gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_YAWRATE_I', value: 0.1, default: 0.1, min: 0.0, max: 0.2, type: 'FLOAT', description: 'Yaw rate I gain.', group: 'MC_ATT_CTRL' },
    { name: 'MC_YAWRATE_D', value: 0.0, default: 0.0, min: 0.0, max: 0.01, type: 'FLOAT', description: 'Yaw rate D gain.', group: 'MC_ATT_CTRL' },

    // --- MULTICOPTER POSITION CONTROL (MC_POS_CTRL) ---
    { name: 'MPC_XY_VEL_MAX', value: 12.0, default: 12.0, min: 5.0, max: 20.0, type: 'FLOAT', description: 'Maximum horizontal velocity.', group: 'MC_POS_CTRL' },
    { name: 'MPC_Z_VEL_MAX_UP', value: 3.0, default: 3.0, min: 1.0, max: 8.0, type: 'FLOAT', description: 'Maximum ascent velocity.', group: 'MC_POS_CTRL' },
    { name: 'MPC_Z_VEL_MAX_DN', value: 1.0, default: 1.0, min: 0.5, max: 4.0, type: 'FLOAT', description: 'Maximum descent velocity.', group: 'MC_POS_CTRL' },
    { name: 'MPC_TILTMAX_AIR', value: 45.0, default: 45.0, min: 20.0, max: 60.0, type: 'FLOAT', description: 'Maximum tilt angle in air.', group: 'MC_POS_CTRL' },
    { name: 'MPC_XY_P', value: 0.95, default: 0.95, min: 0.5, max: 2.0, type: 'FLOAT', description: 'Position control P gain.', group: 'MC_POS_CTRL' },
    { name: 'MPC_Z_P', value: 1.0, default: 1.0, min: 0.5, max: 2.0, type: 'FLOAT', description: 'Altitude control P gain.', group: 'MC_POS_CTRL' },
    { name: 'MPC_Z_VEL_P', value: 0.2, default: 0.2, min: 0.1, max: 0.4, type: 'FLOAT', description: 'Altitude rate P gain.', group: 'MC_POS_CTRL' },
    { name: 'MPC_Z_VEL_I', value: 0.02, default: 0.02, min: 0.01, max: 0.1, type: 'FLOAT', description: 'Altitude rate I gain.', group: 'MC_POS_CTRL' },
    { name: 'MPC_Z_VEL_D', value: 0.0, default: 0.0, min: 0.0, max: 0.1, type: 'FLOAT', description: 'Altitude rate D gain.', group: 'MC_POS_CTRL' },

    // --- RETURN TO LAUNCH (RTL) ---
    { name: 'RTL_RETURN_ALT', value: 30.0, default: 30.0, min: 10.0, max: 150.0, type: 'FLOAT', description: 'Return to launch altitude.', group: 'RTL' },
    { name: 'RTL_DESCEND_ALT', value: 10.0, default: 10.0, min: 2.0, max: 30.0, type: 'FLOAT', description: 'Altitude to descend to before landing.', group: 'RTL' },
    { name: 'RTL_LAND_DELAY', value: 0.0, default: 0.0, min: 0.0, max: 30.0, type: 'FLOAT', description: 'Delay after descent before landing.', group: 'RTL' },

    // --- GPS / SENSORS ---
    { name: 'EKF2_GPS_CHECK', value: 1, default: 1, min: 0, max: 1, type: 'INT', description: 'Enable GPS quality checks.', group: 'EKF2' },
    { name: 'EKF2_AID_MASK', value: 1, default: 1, min: 1, max: 3, type: 'INT', description: 'Sensor fusion mask.', group: 'EKF2' },
    { name: 'SENS_BOARD_ROT', value: 0, default: 0, min: 0, max: 360, type: 'INT', description: 'Board rotation.', group: 'SENSORS' }
];

interface PIDState {
    integralError: { x: number, y: number, z: number };
    lastError: { x: number, y: number, z: number };
}

// Optimized Spatial Hash for fast obstacle lookups
class SpatialHash {
    private cellSize: number;
    private map: Map<string, Obstacle[]> = new Map();

    constructor(cellSize: number = 10) { // 10% grid size (approx 100m)
        this.cellSize = cellSize;
    }

    private getKey(x: number, y: number): string {
        return `${Math.floor(x / this.cellSize)},${Math.floor(y / this.cellSize)}`;
    }

    public update(obstacles: Obstacle[]) {
        this.map.clear();
        obstacles.forEach(obs => {
            const minX = Math.floor((obs.x - obs.radius/10) / this.cellSize);
            const maxX = Math.floor((obs.x + obs.radius/10) / this.cellSize);
            const minY = Math.floor((obs.y - obs.radius/10) / this.cellSize);
            const maxY = Math.floor((obs.y + obs.radius/10) / this.cellSize);

            for (let x = minX; x <= maxX; x++) {
                for (let y = minY; y <= maxY; y++) {
                    const key = `${x},${y}`;
                    if (!this.map.has(key)) this.map.set(key, []);
                    this.map.get(key)?.push(obs);
                }
            }
        });
    }

    public query(x: number, y: number): Obstacle[] {
        const key = this.getKey(x, y);
        return this.map.get(key) || [];
    }
}

class PerformanceMonitor {
    private lastTick: number = 0;
    private deltas: number[] = [];
    private droppedFrames: number = 0;
    private maxDeltas: number = 60;
    private targetMs: number = 20;

    constructor() {
        this.lastTick = performance.now();
    }

    public tick(computeTime: number) {
        const now = performance.now();
        const delta = now - this.lastTick;
        this.lastTick = now;
        
        this.deltas.push(delta);
        if (this.deltas.length > this.maxDeltas) this.deltas.shift();

        if (delta > this.targetMs * 1.5) this.droppedFrames++;
    }

    public getMetrics(lastComputeTime: number): SystemPerformance {
        const avgDelta = this.deltas.reduce((a, b) => a + b, 0) / (this.deltas.length || 1);
        const fps = 1000 / avgDelta;
        
        const variance = this.deltas.reduce((a, b) => a + Math.pow(b - avgDelta, 2), 0) / (this.deltas.length || 1);
        const jitter = Math.sqrt(variance);

        const cpuLoad = (lastComputeTime / this.targetMs) * 100;

        return {
            fps: Math.round(fps),
            physicsLoopTimeMs: parseFloat(lastComputeTime.toFixed(2)),
            physicsJitterMs: parseFloat(jitter.toFixed(2)),
            cpuLoadPercent: parseFloat(cpuLoad.toFixed(1)),
            droppedFrames: this.droppedFrames,
            heapUsed: (performance as any).memory ? (performance as any).memory.usedJSHeapSize / 1024 / 1024 : undefined
        };
    }
}

class ParameterTable {
    private params: Map<string, Px4Parameter> = new Map();

    constructor() {
        PX4_DEFAULTS.forEach(p => this.params.set(p.name, { ...p }));
    }

    public get(name: string): number {
        return this.params.get(name)?.value || 0;
    }

    public set(name: string, value: number) {
        const param = this.params.get(name);
        if (param) {
            param.value = value;
        }
    }

    public getAll(): Px4Parameter[] {
        return Array.from(this.params.values());
    }
}

export class VirtualBackendService {
    private drones: Drone[] = [];
    private waypoints: Waypoint[] = [];
    private obstacles: Obstacle[] = [];
    private spatialHash = new SpatialHash(20);
    private settings: DroneSettings | null = null;
    private params: ParameterTable = new ParameterTable();
    private perfMonitor: PerformanceMonitor = new PerformanceMonitor();
    private lastComputeDuration: number = 0;
    
    private armingState: ArmingState = ArmingState.INIT;
    private commanderState: CommanderState = CommanderState.MAIN_STATE_MANUAL;
    
    private swarmFormation: SwarmFormation = SwarmFormation.V_SHAPE;
    private swarmConfig: SwarmConfig = { formationSpacing: 30, customOffsets: {} };
    private simEnv: SimEnvironment = {
        windSpeed: 2.0,
        windDirection: 90,
        timeOfDay: 14.5,
        physicsSpeed: 1,
        gpsGlitch: false,
        magInterference: false,
        lidarFailure: false,
        useRealSensors: false,
        infiniteBattery: false
    };

    // Simulated Perception Targets with Velocity
    private mockTargets: any[] = [
        { id: 101, type: 'NEUTRAL', label: 'SUV', lat: 40.0575, lon: 116.2950, vx: 0.00001, vy: 0 },
        { id: 102, type: 'HOSTILE', label: 'Intruder', lat: 40.0565, lon: 116.2930, vx: 0, vy: 0.00001 },
        { id: 103, type: 'FRIENDLY', label: 'Team Alpha', lat: 40.0580, lon: 116.2980, vx: -0.00001, vy: -0.00001 }
    ];

    private loopInterval: any = null;
    private lastFrameTime: number = 0;
    private timeAccumulator: number = 0;
    private readonly FIXED_TIME_STEP = 0.02;
    
    private tickCount: number = 0;
    private readonly UI_UPDATE_RATE_DIVISOR = 5;
    
    private missionCurrentIndex: number = 0;
    private subscribers: ((drones: Drone[]) => void)[] = [];
    private systemDataSubscribers: ((type: string, payload: any) => void)[] = [];

    private swarmPidStates: Map<string, PIDState> = new Map();
    private batteryStates: Map<string, number> = new Map(); // Stores Remaining Capacity (mAh or mL)
    
    private rcOverrides: Map<string, number[]> = new Map();

    constructor(initialDrones: Drone[]) {
        this.drones = JSON.parse(JSON.stringify(initialDrones));
        
        this.drones.forEach(d => {
            this.swarmPidStates.set(d.id, {
                integralError: { x: 0, y: 0, z: 0 },
                lastError: { x: 0, y: 0, z: 0 }
            });
            if (d.config) {
                this.batteryStates.set(d.id, d.config.batteryCapacity);
            }
            d.telemetry.rc = {
                channels: [1500, 1500, 1000, 1500, 1000, 1000, 1000, 1000],
                rssi: 100,
                voltage: 7.4,
                protocol: 'CRSF',
                isConnected: true
            };
        });

        setTimeout(() => { this.armingState = ArmingState.STANDBY; }, 3000);
    }

    public start() {
        if (this.loopInterval) return;
        console.log("[PX4 SITL] Starting Firmware Simulation @ 50Hz");
        this.lastFrameTime = performance.now();
        this.loopInterval = setInterval(() => {
            this.loop();
        }, 16); 
    }

    public stop() {
        if (this.loopInterval) {
            clearInterval(this.loopInterval);
            this.loopInterval = null;
        }
    }

    public onUpdate(cb: (drones: Drone[]) => void) {
        this.subscribers.push(cb);
    }

    public onSystemData(cb: (type: string, payload: any) => void) {
        this.systemDataSubscribers.push(cb);
    }

    private emitUpdate() {
        if (this.tickCount % this.UI_UPDATE_RATE_DIVISOR !== 0) return;
        const stateSnapshot = JSON.parse(JSON.stringify(this.drones));
        this.subscribers.forEach(cb => cb(stateSnapshot));
    }

    private emitSystemData(type: string, payload: any) {
        this.systemDataSubscribers.forEach(cb => cb(type, payload));
    }

    private loop() {
        const loopStart = performance.now();
        const now = performance.now();
        let frameTime = (now - this.lastFrameTime) / 1000;
        if (frameTime > 0.25) frameTime = 0.25;
        this.lastFrameTime = now;

        this.timeAccumulator += frameTime * this.simEnv.physicsSpeed;

        while (this.timeAccumulator >= this.FIXED_TIME_STEP) {
            this.runPx4Modules(this.FIXED_TIME_STEP);
            this.timeAccumulator -= this.FIXED_TIME_STEP;
            this.tickCount++;
        }
        
        const loopEnd = performance.now();
        this.lastComputeDuration = loopEnd - loopStart;
        this.perfMonitor.tick(this.lastComputeDuration);

        const leader = this.drones.find(d => d.role === 'LEADER');
        if (leader) {
            leader.telemetry.sysPerformance = this.perfMonitor.getMetrics(this.lastComputeDuration);
        }

        this.emitUpdate();
    }

    private calculateAvoidance(pos: {x: number, y: number}, currentVel: {x: number, y: number}): {vx: number, vy: number, reason?: string} {
        let vx = 0;
        let vy = 0;
        
        // Return early if disabled
        if (this.settings && !this.settings.activeObstacleAvoidance) {
            return {vx: 0, vy: 0};
        }
        
        const params = this.settings?.avoidanceParams || { 
            detectionRadius: 20.0, 
            repulsiveGain: 5.0, 
            safetyMargin: 2.0, 
            predictionTime: 1.0 
        };

        let activeReason = undefined;

        // Optimization: Use squared distances
        // Map Scale: 100% = 1000m. 1 unit = 1%. 1% = 10m.
        const pctToMeters = 10.0;
        const metersToPct = 0.1;

        const detectRadPct = params.detectionRadius * metersToPct;
        const safetyPct = params.safetyMargin * metersToPct;
        
        const detectRadSq = detectRadPct * detectRadPct;

        // 1. Static Obstacles (Spatial Hash)
        const nearbyObstacles = this.spatialHash.query(pos.x, pos.y);
        
        for (const obs of nearbyObstacles) {
            const dx = pos.x - obs.x;
            const dy = pos.y - obs.y;
            const distSq = dx*dx + dy*dy;
            
            const obsRadPct = obs.radius * metersToPct;
            const effectiveRadPct = obsRadPct + safetyPct;
            const avoidThresholdPct = effectiveRadPct + detectRadPct;
            const avoidThresholdSq = avoidThresholdPct * avoidThresholdPct;

            if (distSq < avoidThresholdSq && distSq > 0.00001) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                
                // Exponential repulsion for smoother reaction near obstacles
                const penetration = Math.max(0, avoidThresholdPct - dist);
                const force = Math.pow(penetration / detectRadPct, 2) * params.repulsiveGain * 2.0;
                
                vx += nx * force;
                vy += ny * force;
                if (!activeReason) activeReason = `OBS: ${obs.type}`;
            }
        }

        // 2. Dynamic Targets (CPA - Closest Point of Approach)
        for (const target of this.mockTargets) {
            const targetPct = CoordinateService.geoToPct(target.lat, target.lon);
            const dx = pos.x - targetPct.x;
            const dy = pos.y - targetPct.y;
            
            // Fast reject (e.g. > 500m)
            if (Math.abs(dx) > 50 || Math.abs(dy) > 50) continue;

            const distSq = dx*dx + dy*dy;
            const activeZoneSq = 2500; // 50%^2
            if (distSq > activeZoneSq) continue;

            // Target Velocity (approx convert lat/lon delta to %)
            const targetVxPct = target.vx * 10000; 
            const targetVyPct = target.vy * 10000;

            // Relative Velocity (Drone - Target)
            const relVx = currentVel.x - targetVxPct;
            const relVy = currentVel.y - targetVyPct;
            const relSpeedSq = relVx*relVx + relVy*relVy;

            // CPA Calculation
            let t_cpa = 0;
            if (relSpeedSq > 1e-7) {
                t_cpa = -(dx * relVx + dy * relVy) / relSpeedSq;
            }

            // Check if collision is in future within prediction horizon
            if (t_cpa > 0 && t_cpa < params.predictionTime) {
                // Position at CPA
                const cpaX = dx + relVx * t_cpa;
                const cpaY = dy + relVy * t_cpa;
                const distCpaSq = cpaX*cpaX + cpaY*cpaY;
                
                const targetRadPct = 2.0; 
                const minDistPct = targetRadPct + safetyPct;
                const minDistSq = minDistPct * minDistPct;

                if (distCpaSq < minDistSq) {
                    // Collision Imminent!
                    const relSpeed = Math.sqrt(relSpeedSq);
                    const rvx = relVx / relSpeed;
                    const rvy = relVy / relSpeed;
                    
                    // Perpendicular vector (Left or Right?)
                    const cross = dx * relVy - dy * relVx;
                    let avoidX, avoidY;
                    if (cross > 0) {
                        avoidX = -rvy; avoidY = rvx;
                    } else {
                        avoidX = rvy; avoidY = -rvx;
                    }

                    // Urgency factor
                    const urgency = 1.0 - (t_cpa / params.predictionTime);
                    const force = params.repulsiveGain * 4.0 * urgency;

                    vx += avoidX * force;
                    vy += avoidY * force;
                    
                    if (!activeReason) activeReason = `DYN: ${target.label}`;
                }
            } else if (distSq < detectRadSq) {
                // Fallback: If very close, standard repulsion
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                const force = ((detectRadPct - dist) / detectRadPct) * params.repulsiveGain;
                vx += nx * force;
                vy += ny * force;
            }
        }

        return {vx, vy, reason: activeReason};
    }

    private updatePerception(leader: Drone, dt: number) {
        // Move Targets based on their velocity
        this.mockTargets.forEach(t => {
            t.lat += t.vx;
            t.lon += t.vy;
            // Bounds check
            if (Math.abs(t.lat - 40.057030) > 0.01) t.vx *= -1;
            if (Math.abs(t.lon - 116.294615) > 0.01) t.vy *= -1;
        });

        const leaderLat = leader.telemetry.latitude;
        const leaderLon = leader.telemetry.longitude;
        const leaderHeading = leader.telemetry.heading;

        leader.telemetry.aiTargets = this.mockTargets.map(t => {
            const dLat = (t.lat - leaderLat) * 111320;
            const dLon = (t.lon - leaderLon) * 111320 * Math.cos(leaderLat * Math.PI / 180);
            const dist = Math.sqrt(dLat*dLat + dLon*dLon);

            const bearing = Math.atan2(dLon, dLat) * 180 / Math.PI;
            let relBearing = bearing - leaderHeading;
            if (relBearing < -180) relBearing += 360;
            if (relBearing > 180) relBearing -= 360;

            let screenX = 50 + (relBearing / 45) * 50;
            let screenY = 50 + (leader.telemetry.pitch / 30) * 50; 

            return {
                id: t.id,
                type: t.type,
                label: t.label,
                geo: { lat: t.lat, lon: t.lon },
                distance: dist,
                confidence: 0.85 + Math.random() * 0.1,
                x: screenX,
                y: screenY,
                w: Math.max(5, 500 / Math.max(10, dist)),
                h: Math.max(5, 1000 / Math.max(10, dist))
            };
        });
    }

    private runPx4Modules(dt: number) {
        if (this.armingState === ArmingState.BOOTING) {
            this.runBootLogic(dt);
            return;
        }
        
        this.drones.forEach(d => {
            const override = this.rcOverrides.get(d.id);
            if (override) {
                d.telemetry.rc.channels = [...override];
                d.telemetry.rc.protocol = 'VIRTUAL';
            } else {
                d.telemetry.rc.channels = d.telemetry.rc.channels.map((val, i) => {
                    const noise = (Math.random() - 0.5) * 2;
                    if (i === 2 && val < 1010) return val;
                    return Math.max(1000, Math.min(2000, Math.round(val + noise)));
                });
                d.telemetry.rc.protocol = 'CRSF';
            }
            d.telemetry.rc.rssi = Math.max(0, Math.min(100, d.telemetry.rc.rssi + (Math.random() - 0.5)));
        });

        this.runCommander(dt);
        const navSetpoint = this.runNavigator(dt);
        const attSetpoint = this.runMcPosControl(dt, navSetpoint);
        this.runPhysics(dt, attSetpoint);
    }

    private runBootLogic(dt: number) {
        this.drones.forEach(d => {
            d.health.px4 = 'BOOTING';
            d.telemetry.rtkStatus = 'NONE';
            d.health.bds = 'SEARCHING';
        });
    }

    private runCommander(dt: number) {
        const leader = this.drones.find(d => d.role === 'LEADER');
        if (!leader) return;

        const batLevel = leader.telemetry.battery / 100.0;
        const critThr = this.params.get('BAT_CRIT_THR');
        
        if (this.armingState === ArmingState.ARMED) {
            if (batLevel < critThr) {
                const action = this.params.get('COM_LOW_BAT_ACT');
                if (action === 2 && this.commanderState !== CommanderState.MAIN_STATE_AUTO_RTL) {
                    console.warn("[PX4] CRITICAL BATTERY -> RTL");
                    this.commanderState = CommanderState.MAIN_STATE_AUTO_RTL;
                } else if (action === 3 && this.commanderState !== CommanderState.MAIN_STATE_AUTO_LAND) {
                    console.warn("[PX4] CRITICAL BATTERY -> LAND");
                    this.commanderState = CommanderState.MAIN_STATE_AUTO_LAND;
                }
            }
        }
    }

    private runNavigator(dt: number): { x: number, y: number, z: number, yaw?: number } {
        const leader = this.drones.find(d => d.role === 'LEADER');
        if (!leader) return { x:0, y:0, z:0 };

        const pos = leader.position;
        const alt = leader.telemetry.altitude;
        
        let setpoint: { x: number, y: number, z: number, yaw?: number } = { x: pos.x, y: pos.y, z: alt, yaw: leader.telemetry.heading };

        if (this.commanderState === CommanderState.MAIN_STATE_AUTO_MISSION && this.waypoints.length > 0) {
            const wp = this.waypoints[this.missionCurrentIndex];
            setpoint = { x: wp.x, y: wp.y, z: wp.alt || this.params.get('RTL_RETURN_ALT'), yaw: undefined };
            const dx = wp.x - pos.x;
            const dy = wp.y - pos.y;
            const dist = Math.sqrt(dx*dx + dy*dy);
            if (dist < 2.0) {
                if (this.missionCurrentIndex < this.waypoints.length - 1) {
                    this.missionCurrentIndex++;
                } else {
                    this.commanderState = CommanderState.MAIN_STATE_AUTO_LOITER;
                }
            }
        }
        else if (this.commanderState === CommanderState.MAIN_STATE_AUTO_RTL) {
            const rtlAlt = this.params.get('RTL_RETURN_ALT');
            const homeX = 50; const homeY = 50;
            const dx = homeX - pos.x; const dy = homeY - pos.y;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (alt < rtlAlt - 1.0) {
                setpoint = { x: pos.x, y: pos.y, z: rtlAlt };
            } else if (dist > 1.0) {
                setpoint = { x: homeX, y: homeY, z: rtlAlt };
            } else {
                setpoint = { x: homeX, y: homeY, z: 0 };
                if (alt < 0.2) {
                    this.armingState = ArmingState.STANDBY;
                    this.commanderState = CommanderState.MAIN_STATE_MANUAL;
                }
            }
        }
        else if (this.commanderState === CommanderState.MAIN_STATE_AUTO_LAND) {
            setpoint = { x: pos.x, y: pos.y, z: 0 };
            if (alt < 0.2) {
                this.armingState = ArmingState.STANDBY;
                this.commanderState = CommanderState.MAIN_STATE_MANUAL;
            }
        }
        else if (this.commanderState === CommanderState.MAIN_STATE_AUTO_LOITER) {
            setpoint = { x: pos.x, y: pos.y, z: alt };
        }

        return setpoint;
    }

    private runMcPosControl(dt: number, setpoint: {x:number, y:number, z:number, yaw?:number}) {
        const leader = this.drones.find(d => d.role === 'LEADER');
        if (!leader) return { ax: 0, ay: 0, az: 0, yaw: 0 };

        const config = leader.config;
        const maxVelXY = config?.maxSpeed || this.params.get('MPC_XY_VEL_MAX');
        const maxVelUp = this.params.get('MPC_Z_VEL_MAX_UP');
        const maxVelDn = this.params.get('MPC_Z_VEL_MAX_DN');

        const pos = leader.position;
        const alt = leader.telemetry.altitude;

        const errX = setpoint.x - pos.x;
        const errY = setpoint.y - pos.y;
        const errZ = setpoint.z - alt;

        let P_gain_xy = this.params.get('MPC_XY_P') || 1.0;
        let P_gain_z = this.params.get('MPC_Z_P') || 1.0;

        if (config && config.flightAlgorithm === 'AI_ADAPTIVE') {
            const errorMag = Math.sqrt(errX*errX + errY*errY);
            if (errorMag > 5.0) P_gain_xy = 1.5; 
            if (Math.abs(errZ) > 3.0) P_gain_z = 2.0;
        }

        let targetVelX = errX * P_gain_xy;
        let targetVelY = errY * P_gain_xy;
        let targetVelZ = errZ * P_gain_z;

        const vel = leader.telemetry.velocity || { x: 0, y: 0, z: 0 };
        // Pass current velocity for predictive avoidance
        const avoid = this.calculateAvoidance(pos, vel);
        
        targetVelX += avoid.vx;
        targetVelY += avoid.vy;

        const speedXY = Math.sqrt(targetVelX**2 + targetVelY**2);
        if (speedXY > maxVelXY) {
            targetVelX = (targetVelX / speedXY) * maxVelXY;
            targetVelY = (targetVelY / speedXY) * maxVelXY;
        }
        targetVelZ = Math.max(-maxVelDn, Math.min(maxVelUp, targetVelZ));

        const accP = 2.0;
        
        const ax = (targetVelX - vel.x) * accP;
        const ay = (targetVelY - vel.y) * accP;
        const az = (targetVelZ - vel.z) * accP;

        let targetYaw = leader.telemetry.heading;
        if (setpoint.yaw !== undefined) targetYaw = setpoint.yaw;
        else if (speedXY > 1.0) {
            targetYaw = (Math.atan2(targetVelY, targetVelX) * 180 / Math.PI + 360) % 360; 
        }

        return { ax, ay, az, yaw: targetYaw };
    }

    private runPhysics(dt: number, input: {ax:number, ay:number, az:number, yaw:number}) {
        const leader = this.drones.find(d => d.role === 'LEADER');
        if (!leader) return;

        if (this.armingState !== ArmingState.ARMED) {
            input.ax = 0; input.ay = 0; input.az = 0;
        }

        let { ax, ay, az, yaw } = input;
        
        if (isNaN(ax) || isNaN(ay) || isNaN(az)) {
            ax = 0; ay = 0; az = 0;
        }

        // --- PHYSICS & ENERGY MODEL ---
        const vel = { ...(leader.telemetry.velocity || { x: 0, y: 0, z: 0 }) };
        const pos = { ...leader.position };
        let alt = leader.telemetry.altitude;

        const dragCoeff = leader.config?.dragCoefficient || 0.1;
        const airSpeedSq = vel.x*vel.x + vel.y*vel.y;
        const dragForce = airSpeedSq * dragCoeff; 
        if (airSpeedSq > 0.1) {
            const speed = Math.sqrt(airSpeedSq);
            ax -= (vel.x / speed) * dragForce;
            ay -= (vel.y / speed) * dragForce;
        }

        if (alt > 1) {
            const windRad = (this.simEnv.windDirection * Math.PI) / 180;
            const wMag = this.simEnv.windSpeed * 0.5;
            ax += -Math.sin(windRad) * wMag * 0.5;
            ay += Math.cos(windRad) * wMag * 0.5;
        }

        vel.x += ax * dt;
        vel.y += ay * dt;
        vel.z += az * dt;

        if (this.armingState !== ArmingState.ARMED) {
            vel.x *= 0.8; vel.y *= 0.8; vel.z = 0; alt = 0;
        }

        pos.x += vel.x * dt * 0.5;
        pos.y += vel.y * dt * 0.5;
        alt += vel.z * dt;

        if (alt < 0) { alt = 0; vel.z = 0; }

        let heading = leader.telemetry.heading;
        let diff = yaw - heading;
        if (diff > 180) diff -= 360;
        if (diff < -180) diff += 360;
        const yawRate = 90;
        const step = yawRate * dt;
        if (Math.abs(diff) < step) heading = yaw;
        else heading += Math.sign(diff) * step;
        heading = (heading + 360) % 360;

        // ENERGY MODEL START
        let mass = 1.5; 
        if (leader.config) mass = leader.config.massEmpty + leader.config.massPayload;
        
        // --- NEW LOGIC: Dynamic Mass for Fuel ---
        if (leader.config && leader.config.energySource === EnergySource.FUEL) {
             const currentFuelLiters = (this.batteryStates.get(leader.id) || 0) / 1000;
             let fuelDensity = 0.74; // Default Gasoline
             if (leader.config.fuelType === FuelType.HEAVY_OIL) fuelDensity = 0.85;
             if (leader.config.fuelType === FuelType.METHANOL) fuelDensity = 0.79;
             
             const fuelMass = currentFuelLiters * fuelDensity; // Use density from FuelType
             mass += fuelMass;
        }
        // ----------------------------------------
        
        const g = 9.81;
        const verticalForce = mass * (Math.abs(az) + g);
        const horizontalForce = mass * Math.sqrt(ax*ax + ay*ay);
        const totalThrust = Math.sqrt(verticalForce**2 + horizontalForce**2);

        let voltage = 22.2; 
        let capacity = 5000;
        let efficiency = 0.8; 
        let energySource = EnergySource.BATTERY;
        
        if (leader.config) {
            voltage = leader.config.batteryVoltage;
            capacity = leader.config.batteryCapacity;
            efficiency = leader.config.chargeEfficiency;
            energySource = leader.config.energySource;
        }

        const kProp = 0.8;
        const pThrust = (Math.pow(totalThrust, 1.5) * kProp) / efficiency;
        const pDrag = dragForce * Math.sqrt(airSpeedSq);
        const pAvionics = 10.0;
        
        const pTotal = pThrust + pDrag + pAvionics;
        const currentAmps = pTotal / voltage; 
        
        let remainingAh = this.batteryStates.get(leader.id) || capacity;
        
        // Simulating Fuel Burn vs Battery Drain
        if (!this.simEnv.infiniteBattery) {
            if (energySource === EnergySource.BATTERY) {
                // Standard Amp-hour depletion
                const consumedmAh = (currentAmps * (dt / 3600)) * 1000;
                remainingAh = Math.max(0, remainingAh - consumedmAh);
                
                // Simulate voltage sag based on Chemistry
                let sagFactor = 0.05;
                if (leader.config?.batteryType === BatteryType.LIION) sagFactor = 0.08; // Higher internal resistance
                if (leader.config?.batteryType === BatteryType.SOLID_STATE) sagFactor = 0.02; // Very stable
                
                const sag = currentAmps * sagFactor; 
                // Drop voltage slightly as capacity reduces
                const dischargeDrop = (1 - (remainingAh / capacity)) * (voltage * 0.15); 
                voltage = voltage - dischargeDrop - sag;
            } else {
                // Fuel/Hydrogen: Mass reduces over time
                // Assume 'capacity' is Volume (mL or L). 
                // Consumption Rate proportional to Power.
                // Arbitrary constant: 1000W = 50ml/min for gas? Let's say 0.05 units per Watt-second
                const consumedVol = (pTotal * dt) * 0.005; // Tuned for simulation feel
                remainingAh = Math.max(0, remainingAh - consumedVol);
                
                // For fuel, voltage remains generated/regulated constant
            }
            this.batteryStates.set(leader.id, remainingAh);
        } else {
            remainingAh = capacity;
        }
        
        const batteryPercent = (remainingAh / capacity) * 100;
        // ENERGY MODEL END

        const avoidanceCheck = this.calculateAvoidance(pos, vel);
        const avoidanceActive = this.settings?.activeObstacleAvoidance && (Math.abs(avoidanceCheck.vx) > 0.1 || Math.abs(avoidanceCheck.vy) > 0.1);
        
        let aiReason = undefined;
        let aiDecision = leader.telemetry.aiDecision;

        if (avoidanceActive) {
            aiDecision = 'OBSTACLE_AVOIDANCE';
            aiReason = avoidanceCheck.reason;
        } else if (this.simEnv.windSpeed > 10) {
            aiDecision = 'WIND_STABILIZATION';
            aiReason = `GUST ${this.simEnv.windSpeed}m/s`;
        } else {
            if (aiDecision === 'OBSTACLE_AVOIDANCE' || aiDecision === 'WIND_STABILIZATION') {
                aiDecision = 'IDLE';
            }
        }

        const baseLatency = 15;
        const jitter = Math.random() * 15;
        const latencyMs = baseLatency + jitter;
        
        this.updatePerception(leader, dt);

        const updatedLeader: Drone = {
            ...leader,
            health: { 
                ...leader.health, 
                px4: 'OK',
                latency: latencyMs
            },
            position: { x: pos.x, y: pos.y },
            telemetry: {
                ...leader.telemetry,
                timestamp: Date.now(),
                altitude: alt,
                speed: Math.sqrt(vel.x**2 + vel.y**2),
                heading: heading,
                velocity: vel,
                battery: batteryPercent,
                voltage: voltage,
                current: currentAmps,
                remainingTime: (remainingAh / 1000) / (currentAmps || 0.1) * 3600,
                navState: CommanderState[this.commanderState],
                armingState: ArmingState[this.armingState],
                roll: -ax * 2,
                pitch: ay * 2,
                yaw: heading,
                aiDecision: aiDecision,
                aiDecisionReason: aiReason,
                linkStats: {
                    ...leader.telemetry.linkStats,
                    latencyMicroseconds: Math.floor(latencyMs * 1000),
                    linkQuality: Math.min(100, Math.max(0, 100 - (latencyMs / 10))),
                    rssi: -40 - Math.random() * 5,
                    uplinkRate: 15 + (Math.random() - 0.5) * 2,
                    downlinkRate: 45 + (Math.random() - 0.5) * 5
                },
                sensors: {
                    accel: { x: ax + (Math.random()-0.5)*0.2, y: ay + (Math.random()-0.5)*0.2, z: az - g + (Math.random()-0.5)*0.2 },
                    gyro: { x: (Math.random()-0.5)*0.1, y: (Math.random()-0.5)*0.1, z: (Math.random()-0.5)*0.1 }, 
                    mag: { x: 30 + (Math.random()-0.5), y: (Math.random()-0.5), z: 40 + (Math.random()-0.5) },
                    baro: { pressure: 1013 - alt/8, altitude: alt + (Math.random()-0.5)*0.5, temp: 35 },
                    airspeed: Math.sqrt(vel.x**2 + vel.y**2) + (Math.random()-0.5),
                    vibration: Math.random() * 2
                },
                ekfVariance: {
                    pos: 0.05 + Math.random() * 0.01,
                    vel: 0.02 + Math.random() * 0.01,
                    att: 0.01 + Math.random() * 0.005,
                    mag: 0.03 + Math.random() * 0.01
                },
                ekfState: {
                    biasAccel: { x: (Math.random()-0.5)*0.01, y: (Math.random()-0.5)*0.01, z: (Math.random()-0.5)*0.01 },
                    biasGyro: { x: (Math.random()-0.5)*0.001, y: (Math.random()-0.5)*0.001, z: (Math.random()-0.5)*0.001 },
                    innovation: Math.random() * 0.1,
                    sinsDrift: Math.random() * 0.2
                }
            }
        };

        this.drones = this.drones.map((d, index) => {
            if (d.role === 'LEADER') return updatedLeader;
            d.health.px4 = 'OK';
            d.health.latency = latencyMs + (Math.random() * 5);
            return this.updateFollower(d, updatedLeader, dt, index);
        });
    }

    private updateFollower(follower: Drone, leader: Drone, dt: number, index: number): Drone {
        const offset = CoordinateService.getSwarmOffset(
            index, 
            this.swarmFormation, 
            this.swarmConfig.formationSpacing, 
            this.swarmConfig.customOffsets, 
            follower.id,
            this.drones.length
        );
        
        const hdgRad = leader.telemetry.heading * Math.PI / 180;
        const targetX = leader.position.x + (offset.x * Math.cos(hdgRad) + offset.y * Math.sin(hdgRad)) * 0.1;
        const targetY = leader.position.y + (-offset.x * Math.sin(hdgRad) + offset.y * Math.cos(hdgRad)) * 0.1;

        let pid = this.swarmPidStates.get(follower.id);
        if (!pid) {
            pid = { integralError: {x:0, y:0, z:0}, lastError: {x:0, y:0, z:0} };
            this.swarmPidStates.set(follower.id, pid);
        }

        const kP = 2.0;
        const kI = 0.1; 
        const iLimit = 5.0; 

        const errX = targetX - follower.position.x;
        const errY = targetY - follower.position.y;
        
        pid.integralError.x += errX * dt;
        pid.integralError.y += errY * dt;
        pid.integralError.x = Math.max(-iLimit, Math.min(iLimit, pid.integralError.x));
        pid.integralError.y = Math.max(-iLimit, Math.min(iLimit, pid.integralError.y));

        let velX = errX * kP + pid.integralError.x * kI;
        let velY = errY * kP + pid.integralError.y * kI;

        const vel = follower.telemetry.velocity || {x:0,y:0,z:0};
        const avoid = this.calculateAvoidance(follower.position, vel);
        velX += avoid.vx;
        velY += avoid.vy;

        if (this.armingState !== ArmingState.ARMED) {
            velX *= 0.5;
            velY *= 0.5;
            pid.integralError.x = 0;
            pid.integralError.y = 0;
        }

        const newX = follower.position.x + velX * dt;
        const newY = follower.position.y + velY * dt;

        let bat = follower.telemetry.battery;
        if (!this.simEnv.infiniteBattery) {
             bat = Math.max(0, bat - 0.005);
        }

        const hopLatency = follower.health.latency || 20;

        let aiDecision = 'IDLE';
        let aiReason = undefined;
        if (Math.abs(avoid.vx) > 5 || Math.abs(avoid.vy) > 5) {
            aiDecision = 'OBSTACLE_AVOIDANCE';
            aiReason = avoid.reason;
        }

        return {
            ...follower,
            health: { ...follower.health, px4: 'OK' },
            position: { x: newX, y: newY },
            telemetry: {
                ...follower.telemetry,
                altitude: leader.telemetry.altitude,
                heading: leader.telemetry.heading,
                velocity: { x: velX, y: velY, z: 0 },
                battery: bat,
                voltage: leader.telemetry.voltage, 
                current: leader.telemetry.current, 
                aiDecision: aiDecision,
                aiDecisionReason: aiReason,
                linkStats: {
                    ...follower.telemetry.linkStats,
                    latencyMicroseconds: Math.floor(hopLatency * 1000),
                    linkQuality: Math.min(100, Math.max(0, 100 - (hopLatency / 10))),
                    rssi: -45 - Math.random() * 10
                }
            }
        };
    }

    private syncSettingsToParams() {
        if (!this.settings) return;
        this.params.set('RTL_RETURN_ALT', this.settings.rthHeight);
        this.params.set('MPC_TILTMAX_AIR', this.settings.maxTiltAngle);
    }

    public handleCommand(cmd: string, params: any = {}) {
        if (this.armingState === ArmingState.BOOTING) return;

        switch (cmd) {
            case 'MAV_CMD_PREFLIGHT_REBOOT_SHUTDOWN':
                this.armingState = ArmingState.BOOTING;
                this.commanderState = CommanderState.MAIN_STATE_MANUAL;
                this.drones.forEach(d => {
                    d.telemetry.altitude = 0;
                    d.telemetry.velocity = {x:0, y:0, z:0};
                    d.telemetry.speed = 0;
                });
                setTimeout(() => {
                    this.armingState = ArmingState.STANDBY;
                }, 3000);
                break;
            case 'MAV_CMD_NAV_TAKEOFF':
                if (this.armingState === ArmingState.STANDBY) {
                    this.armingState = ArmingState.ARMED;
                    this.commanderState = CommanderState.MAIN_STATE_AUTO_MISSION;
                    this.drones.forEach(d => d.telemetry.altitude = 2); 
                }
                break;
            case 'MAV_CMD_NAV_LAND':
                if (this.armingState === ArmingState.ARMED) this.commanderState = CommanderState.MAIN_STATE_AUTO_LAND;
                break;
            case 'MAV_CMD_NAV_RETURN_TO_LAUNCH':
                this.commanderState = CommanderState.MAIN_STATE_AUTO_RTL;
                break;
            case 'MAV_CMD_MISSION_START':
            case 'MAV_CMD_MISSION_START_SWARM':
                this.armingState = ArmingState.ARMED;
                this.commanderState = CommanderState.MAIN_STATE_AUTO_MISSION;
                this.missionCurrentIndex = 0;
                break;
            case 'MAV_CMD_MISSION_PAUSE':
                this.commanderState = CommanderState.MAIN_STATE_AUTO_LOITER;
                break;
            case 'SET_MODE':
                if (params === FlightMode.MANUAL) this.commanderState = CommanderState.MAIN_STATE_MANUAL;
                if (params === FlightMode.ALT_HOLD) this.commanderState = CommanderState.MAIN_STATE_ALTCTL;
                if (params === FlightMode.POS_HOLD) this.commanderState = CommanderState.MAIN_STATE_POSCTL;
                if (params === FlightMode.AUTO_MISSION) this.commanderState = CommanderState.MAIN_STATE_AUTO_MISSION;
                if (params === FlightMode.RTL) this.commanderState = CommanderState.MAIN_STATE_AUTO_RTL;
                if (params === FlightMode.LAND) this.commanderState = CommanderState.MAIN_STATE_AUTO_LAND;
                break;
            case 'UPLOAD_MISSION':
                this.waypoints = params;
                break;
            case 'UPDATE_ENV':
                this.simEnv = { ...this.simEnv, ...params };
                break;
            case 'SET_FORMATION':
                this.swarmFormation = params;
                break;
            case 'SET_SWARM_CONFIG':
                this.swarmConfig = params;
                break;
            case 'ADD_DRONE':
                const droneToAdd = JSON.parse(JSON.stringify(params));
                this.drones.push(droneToAdd);
                this.swarmPidStates.set(droneToAdd.id, { integralError: {x:0,y:0,z:0}, lastError: {x:0,y:0,z:0} });
                if (droneToAdd.config) {
                    this.batteryStates.set(droneToAdd.id, droneToAdd.config.batteryCapacity);
                }
                break;
            case 'REMOVE_DRONE':
                const idToRemove = params as string;
                this.drones = this.drones.filter(d => d.id !== idToRemove);
                break;
            case 'PARAM_SET':
                this.params.set(params.name, params.value);
                this.emitSystemData('PARAMS', this.params.getAll());
                break;
            case 'PARAM_REQUEST_LIST':
                this.emitSystemData('PARAMS', this.params.getAll());
                break;
            case 'UPDATE_OBSTACLES':
                this.obstacles = params;
                this.spatialHash.update(this.obstacles);
                break;
            case 'UPDATE_SETTINGS':
                this.settings = params;
                this.syncSettingsToParams();
                break;
            case 'PAYLOAD_UPDATE': {
                const targetId = params.droneId;
                const droneToUpdate = targetId ? this.drones.find(d => d.id === targetId) : this.drones.find(d => d.role === 'LEADER');
                if (droneToUpdate) {
                    const { droneId, ...payloadData } = params;
                    droneToUpdate.telemetry.payload = { ...droneToUpdate.telemetry.payload, ...payloadData };
                }
                break;
            }
            case 'PAYLOAD_SYNC': {
                this.drones.forEach(d => {
                    d.telemetry.payload = { ...d.telemetry.payload, ...params };
                });
                break;
            }
            case 'RC_OVERRIDE': {
                const { droneId, channels, active } = params;
                const target = droneId ? this.drones.find(d => d.id === droneId) : this.drones.find(d => d.role === 'LEADER');
                if (target) {
                    if (active) {
                        this.rcOverrides.set(target.id, channels);
                    } else {
                        this.rcOverrides.delete(target.id);
                    }
                }
                break;
            }
        }
    }
    
    public getParams() {
        return this.params.getAll();
    }
}