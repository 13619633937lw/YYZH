
import { TelemetryData } from '../types';

/**
 * MAVLink Backend Simulator
 * 
 * In a real OpenHarmony NAPI implementation, this logic resides in C++ 
 * or a high-performance Worker thread to parse raw serial bytes.
 * 
 * This module simulates decoding MAVLink V2 packets into our TelemetryData structure.
 */

// Simulated Packet IDs
const MSG_ID_HEARTBEAT = 0;
const MSG_ID_ATTITUDE = 30;
const MSG_ID_GLOBAL_POSITION_INT = 33;
const MSG_ID_SYS_STATUS = 1;

export class MavlinkBackend {
    
    // Simulate parsing a raw buffer (Uint8Array)
    // Returns partial telemetry updates based on the packet type found
    public static parseBuffer(buffer: Uint8Array): Partial<TelemetryData> | null {
        // In real life: Check Magic byte (0xFD), Len, Seq, SysID, CompID, MsgID, Payload, CRC.
        // Here we simulate "decoding" by randomly generating jitter based on inputs to simulate parsing.
        
        // Mock logic: Assume buffer contains a specific message type based on first byte
        const msgId = buffer[0]; 

        switch (msgId) {
            case MSG_ID_ATTITUDE:
                return {
                    roll: (Math.random() - 0.5) * 5, // Simulated jitter from raw data
                    pitch: (Math.random() - 0.5) * 5,
                    yaw: Math.random() * 360
                };
            case MSG_ID_GLOBAL_POSITION_INT:
                // Decode Int32 lat/lon to float
                return {
                    altitude: 100 + Math.random() * 2,
                    speed: 15 + Math.random()
                };
            case MSG_ID_SYS_STATUS:
                return {
                    voltage: 24.5 + Math.random(),
                    current: 12.0 + Math.random() * 5,
                    battery: 85
                };
            default:
                return null;
        }
    }

    // Encoder: Convert command to binary for transmission
    public static encodeCommand(cmd: string, params: any): Uint8Array {
        // Mock encoding to byte stream
        console.log(`[BACKEND] Encoding MAVLink Command: ${cmd}`);
        return new Uint8Array([0xFD, 0x09, 0x00, 0x00, 0x01, 0x01, 0x4C, 0x00, 0x00]); // Dummy packet
    }
}
