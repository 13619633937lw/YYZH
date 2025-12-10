import { EventBus } from '../utils/EventBus';

/**
 * SkyGuardian Hardware Abstraction Layer (HAL) Bridge
 * 
 * This singleton acts as the communication pipe between the Web UI
 * and the OpenHarmony Native layer (hosting the MAVLink stack and NPU drivers).
 */

// Define global interface for OHOS injected object
declare global {
  interface Window {
    skyGuardianNative?: {
      postMessage: (json: string) => void;
    };
  }
}

export type BridgeMessageType = 
  | 'MAVLINK_TX'      // Send MAVLink command
  | 'MAVLINK_RX'      // Receive MAVLink data
  | 'SYSTEM_LOG'      // System logs
  | 'NPU_INFERENCE'   // Vision detection results
  | 'HARDWARE_STATUS'; // Battery, Signal, CPU temp

export interface BridgeMessage {
  type: BridgeMessageType;
  payload: any;
  timestamp?: number;
}

class OhosBridge {
  private static instance: OhosBridge;
  public events: EventBus;
  private isNativeAvailable: boolean;

  private constructor() {
    this.events = new EventBus();
    this.isNativeAvailable = typeof window !== 'undefined' && !!window.skyGuardianNative;

    if (typeof window !== 'undefined') {
      // Listen for messages FROM Native OHOS Layer
      // Native layer calls: webviewController.runJavaScript(`window.postMessage(...)`)
      window.addEventListener('message', this.handleNativeMessage.bind(this));
      
      console.log(`[Bridge] Initialized. Running in ${this.isNativeAvailable ? 'NATIVE (RK3588)' : 'BROWSER (Sim)'} mode.`);
    }
  }

  public static getInstance(): OhosBridge {
    if (!OhosBridge.instance) {
      OhosBridge.instance = new OhosBridge();
    }
    return OhosBridge.instance;
  }

  /**
   * Send data TO Native Layer (e.g., Arm Drone, Change Flight Mode)
   */
  public send(type: BridgeMessageType, payload: any): void {
    const message: BridgeMessage = {
      type,
      payload,
      timestamp: Date.now()
    };

    const json = JSON.stringify(message);

    if (this.isNativeAvailable) {
      try {
        window.skyGuardianNative?.postMessage(json);
      } catch (e) {
        console.error('[Bridge] Failed to post message to native:', e);
      }
    } else {
      // Dev Mode: Log to console
      if ((import.meta as any).env.DEV) {
        console.debug(`[Bridge TX] >>> ${type}`, payload);
      }
    }
  }

  /**
   * Handle incoming messages FROM Native Layer
   */
  private handleNativeMessage(event: MessageEvent) {
    try {
      // Expecting { type: string, payload: any } structure
      const { type, payload } = event.data;
      
      if (type) {
        this.events.emit(type, payload);
        
        // Dev logging for incoming MAVLink (sampled)
        if (!this.isNativeAvailable && type !== 'MAVLINK_RX') { 
             console.debug(`[Bridge RX] <<< ${type}`, payload);
        }
      }
    } catch (e) {
      console.error('[Bridge] Parse error:', e);
    }
  }
}

export const hardwareBridge = OhosBridge.getInstance();
