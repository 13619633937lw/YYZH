
export interface SwarmNode {
    id: string;
    hwId: string;
    status: 'IDLE' | 'ARMED' | 'FLIGHT' | 'ERROR';
    battery: number;
    position: { x: number; y: number; z: number };
    lightColor: string; // Hex code
    signalStrength: number;
}

export interface LightShowFrame {
    timestamp: number; // ms offset
    nodes: {
        [id: string]: {
            pos: { x: number; y: number; z: number };
            color: string;
        }
    }
}

export interface LightShowProject {
    id: string;
    name: string;
    duration: number;
    droneCount: number;
    frames: LightShowFrame[];
    musicTrack?: string;
    lastModified: number;
}

export interface SwarmState {
    isActive: boolean;
    nodes: SwarmNode[];
    currentProject: LightShowProject | null;
    playbackTime: number;
    isPlaying: boolean;
    syncOffset: number; // NTP offset
}
