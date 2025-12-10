
// Domain Types for Drone Swarm Extension - Fleet Module

export type DroneStatus = 'OFFLINE' | 'IDLE' | 'ARMED' | 'AIRBORNE' | 'ERROR' | 'SYNCING';

export interface Fleet {
    id: string;
    name: string;
    ownerRefId: string;
    droneCount: number;
    isActive: boolean;
}

export interface DroneNode {
    id: string; // UUID
    fleetId: string;
    hardwareMac: string;
    callsign: string;
    status: DroneStatus;
    
    // Telemetry Snapshot
    location: {
        lat: number;
        lon: number;
        alt: number;
    };
    battery: number; // 0-100
    
    // Health Metrics
    clockOffsetMs: number;
    gpsVariance: number;
    signalDbm: number;
    
    lastSeen: number; // Timestamp
}

export interface TimeSyncResult {
    droneId: string;
    offsetMs: number;
    roundTripMs: number;
    status: 'SUCCESS' | 'TIMEOUT' | 'HIGH_JITTER';
}

export interface FleetSummary {
    total: number;
    online: number;
    airborne: number;
    errors: number;
    avgBattery: number;
    minBattery: number;
}
