
import { HardwareBridge } from './hardwareBridge';
import { Drone, DroneSettings, FlightMode, Waypoint, SwarmFormation, SwarmConfig, SimEnvironment, PayloadData, Obstacle } from '../types';

export class DroneSdkService {
    private static instance: DroneSdkService;

    public static getInstance(): DroneSdkService {
        if (!DroneSdkService.instance) {
            DroneSdkService.instance = new DroneSdkService();
        }
        return DroneSdkService.instance;
    }

    // --- Connection Management ---
    public async connect(mode: 'SIMULATION' | 'HARDWARE', drones: Drone[]): Promise<boolean> {
        return HardwareBridge.connect(mode, drones);
    }

    public disconnect(): void {
        HardwareBridge.disconnect();
    }

    // --- Telemetry & Data Streams ---
    public onSwarmUpdate(callback: (drones: Drone[]) => void): void {
        HardwareBridge.onSwarmUpdate(callback);
    }

    public onSystemData(callback: (type: string, payload: any) => void): void {
        HardwareBridge.onSystemData(callback);
    }

    // --- Flight Control ---
    public takeoff(): void {
        HardwareBridge.sendCommand('MAV_CMD_NAV_TAKEOFF');
    }

    public land(): void {
        HardwareBridge.sendCommand('MAV_CMD_NAV_LAND');
    }

    public returnToLaunch(): void {
        HardwareBridge.sendCommand('MAV_CMD_NAV_RETURN_TO_LAUNCH');
    }

    public emergencyStop(): void {
        HardwareBridge.sendCommand('MAV_CMD_DO_FLIGHTTERMINATION');
    }

    public setFlightMode(mode: FlightMode): void {
        HardwareBridge.sendCommand('SET_MODE', mode);
    }

    // --- Mission & Navigation ---
    public uploadMission(waypoints: Waypoint[]): void {
        HardwareBridge.sendCommand('UPLOAD_MISSION', waypoints);
    }

    public startMission(isSwarm: boolean = false): void {
        const cmd = isSwarm ? "MAV_CMD_MISSION_START_SWARM" : "MAV_CMD_MISSION_START";
        HardwareBridge.sendCommand(cmd);
    }

    public pauseMission(): void {
        HardwareBridge.sendCommand('MAV_CMD_MISSION_PAUSE');
    }

    public updateSettings(settings: DroneSettings): void {
        HardwareBridge.sendCommand('UPDATE_SETTINGS', settings);
    }

    public updateObstacles(obstacles: Obstacle[]): void {
        HardwareBridge.sendCommand('UPDATE_OBSTACLES', obstacles);
    }

    public updateEnvironment(env: SimEnvironment): void {
        HardwareBridge.sendCommand('UPDATE_ENV', env);
    }

    // --- Swarm Management ---
    public setFormation(formation: SwarmFormation): void {
        HardwareBridge.sendCommand('SET_FORMATION', formation);
    }

    public setSwarmConfig(config: SwarmConfig): void {
        HardwareBridge.sendCommand('SET_SWARM_CONFIG', config);
    }

    public addDrone(drone: Drone): void {
        HardwareBridge.sendCommand('ADD_DRONE', drone);
    }

    public removeDrone(id: string): void {
        HardwareBridge.sendCommand('REMOVE_DRONE', id);
    }

    // --- Payload & Sensors ---
    public updatePayload(droneId: string | undefined, data: Partial<PayloadData>): void {
        HardwareBridge.sendCommand("PAYLOAD_UPDATE", { droneId, ...data });
    }

    public syncPayload(data: PayloadData): void {
        HardwareBridge.sendCommand("PAYLOAD_SYNC", data);
    }

    // --- System & Maintenance ---
    public setParam(name: string, value: number): void {
        HardwareBridge.sendCommand('PARAM_SET', { name, value });
    }

    public requestParams(): void {
        HardwareBridge.sendCommand('PARAM_REQUEST_LIST');
    }

    public rebootSystem(): void {
        HardwareBridge.sendCommand('MAV_CMD_PREFLIGHT_REBOOT_SHUTDOWN', {});
    }

    // --- Generic Command Passthrough ---
    public executeCommand(cmd: string, params: any = {}): void {
        HardwareBridge.sendCommand(cmd, params);
    }
}

export const droneSdk = DroneSdkService.getInstance();
