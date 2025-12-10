
import { TelemetryData, Drone } from '../types';
import { VirtualBackendService } from './virtualBackend';

// Define the interface for OpenHarmony WebView JavaScript Bridge
declare global {
  interface Window {
    ohosBackend?: {
      postMessage: (msg: string) => void;
    };
  }
}

type TelemetryCallback = (data: Partial<TelemetryData>) => void;
type SwarmUpdateCallback = (drones: Drone[]) => void;
type SystemDataCallback = (type: string, payload: any) => void;

class HardwareBridgeService {
  private subscribers: TelemetryCallback[] = [];
  private swarmSubscribers: SwarmUpdateCallback[] = [];
  private systemDataSubscribers: SystemDataCallback[] = [];
  private isConnected: boolean = false;
  private virtualBackend: VirtualBackendService | null = null;
  private mode: 'SIMULATION' | 'HARDWARE' = 'SIMULATION';

  constructor() {
    // Listen for messages from OpenHarmony Native side
    if (typeof window !== 'undefined') {
      window.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'MAVLINK_MSG') {
          this.handleIncomingData(event.data.payload);
        }
      });
    }
  }

  /**
   * Connect to physical link (Serial/UDP) or Start Simulation
   */
  public connect(connectionString: string, initialDrones?: Drone[]): Promise<boolean> {
    return new Promise((resolve) => {
      console.log(`[HAL] Connecting to ${connectionString}...`);
      
      if (connectionString === 'SIMULATION' && initialDrones) {
          this.mode = 'SIMULATION';
          this.virtualBackend = new VirtualBackendService(initialDrones);
          this.virtualBackend.onUpdate((drones) => {
              this.swarmSubscribers.forEach(cb => cb(drones));
              // Also pipe leader telemetry to legacy subscribers if needed
              const leader = drones.find(d => d.role === 'LEADER');
              if (leader) this.handleIncomingData(leader.telemetry);
          });
          this.virtualBackend.onSystemData((type, payload) => {
              this.systemDataSubscribers.forEach(cb => cb(type, payload));
          });
          this.virtualBackend.start();
          this.isConnected = true;
          resolve(true);
      } else {
          this.mode = 'HARDWARE';
          // Simulate hardware handshake for demo purposes
          // In real OHOS app, this calls window.ohosBackend.postMessage('CONNECT:' + connectionString)
          setTimeout(() => {
            this.isConnected = true;
            resolve(true);
          }, 1500);
      }
    });
  }

  public disconnect() {
    if (this.virtualBackend) {
        this.virtualBackend.stop();
        this.virtualBackend = null;
    }
    this.isConnected = false;
  }

  /**
   * Send command to Drone
   */
  public sendCommand(cmd: string, params: any = {}) {
    if (!this.isConnected) {
      console.warn('[HAL] Cannot send command: Hardware disconnected');
      return;
    }
    
    if (this.mode === 'SIMULATION' && this.virtualBackend) {
        this.virtualBackend.handleCommand(cmd, params);
    } else {
        const packet = JSON.stringify({ cmd, params, timestamp: Date.now() });
        // In production, send to OHOS Native Side
        if (window.ohosBackend) {
            window.ohosBackend.postMessage(packet);
        } else {
            console.log(`[HAL-HARDWARE] TX >> ${packet}`);
        }
    }
  }

  public onTelemetry(cb: TelemetryCallback) {
    this.subscribers.push(cb);
  }

  public onSwarmUpdate(cb: SwarmUpdateCallback) {
      this.swarmSubscribers.push(cb);
  }

  public onSystemData(cb: SystemDataCallback) {
      this.systemDataSubscribers.push(cb);
  }

  private handleIncomingData(raw: any) {
    // Parse MAVLink JSON wrapper here
    const parsed: Partial<TelemetryData> = raw; 
    this.subscribers.forEach(cb => cb(parsed));
  }
}

export const HardwareBridge = new HardwareBridgeService();
