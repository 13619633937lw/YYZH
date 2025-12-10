
# 🚀 SkyGuardian Flight Control System - Industrial Deployment Guide

**Target Hardware**: Dayu200 (RK3588)  
**Target OS**: OpenHarmony 6.0 LTS  
**Architecture**: Heterogeneous (NPU+CPU) Industrial Swarm Controller  
**Kernel Version**: v2.5.0-Ind (Deterministic Physics)

This document outlines the professional deployment, installation, and flashing procedures for the SkyGuardian Ground Control Station (GCS) and onboard flight logic.

---

## 🛡 Industrial-Grade Features

*   **Deterministic State Machine**: Strict `BOOT` -> `ARM` -> `FLIGHT` lifecycle management.
*   **High-Fidelity Energy Model**: Real-time voltage/current simulation based on thrust curves.
*   **Blackbox Logging**: In-memory ring buffer recording telemetry at 50Hz for crash analysis.
*   **Safety Matrix**: Hard-realtime geofencing, NFZ avoidance, and battery failsafes embedded in the control loop.

---

## 🛠 Hardware Requirements

1.  **Mission Computer**: Dayu200 Development Board (RK3588)
    *   CPU: 8-core 64-bit (4x Cortex-A76 + 4x Cortex-A55)
    *   NPU: 6 TOPS (For Vision Obstacle Avoidance)
    *   RAM: 8GB+ LPDDR4X (ECC Recommended)
2.  **Telemetry Link**: StarFlash (NearLink) SLE Module or High-Power WiFi 6E (Industrial Band).
3.  **Display**: 1080p High-Brightness Touchscreen via HDMI/MIPI-DSI.
4.  **Flight Controller**: Pixhawk 6X / Cube Orange (via UART/USB).

---

## 📦 System Architecture

The system consists of three strict layers:

1.  **Frontend (Presentation)**: React Application. Purely for visualization and command issuance.
2.  **Virtual Backend (Kernel)**: `VirtualBackendService`. The "Digital Twin" kernel. It runs a 50Hz physics loop, validates all commands, manages swarm consensus, and ensures safety.
3.  **Hardware Abstraction Layer (HAL)**: `HardwareBridge`. Routes MAVLink packets. In Simulation mode, connects to Virtual Backend. In Hardware mode, bridges to `/dev/ttyS0`.

---

## ⚡ Installation & Flashing Guide

### Prerequisite: Build Environment

Ensure you have the OpenHarmony SDK installed on your workstation.

```bash
# 1. Install prerequisites
sudo apt-get install git-lfs python3-pip npm

# 2. Download OpenHarmony SDK
wget https://repo.harmonyos.com/sdk/ohos-sdk-full-6.0.0.zip
unzip ohos-sdk-full-6.0.0.zip
export OHOS_SDK_HOME=$(pwd)/ohos-sdk
```

### Step 1: Build the GCS Application

Compile the TypeScript/React frontend into a static bundle optimized for embedded WebViews.

```bash
# Install dependencies
npm install

# Build for production (Industrial Profile)
npm run build:ohos

# Output directory: ./dist-ohos/
```

### Step 2: Native App Integration (ArkTS)

1.  Open **DevEco Studio**.
2.  Create a new project: **Empty Ability** (Language: ArkTS).
3.  Copy the contents of `./dist-ohos/` to the project's `resources/rawfile/` directory.
4.  Implement the **WebView Bridge** in ArkTS (`Index.ets`) to handle high-throughput MAVLink streams:

```typescript
// Index.ets - Industrial Bridge Logic
import web_webview from '@ohos.web.webview';
import router from '@ohos.router';

@Entry
@Component
struct Index {
  controller: web_webview.WebviewController = new web_webview.WebviewController();
  // Native Port for Serial Comm
  // hardwarePort: SerialPort = ...

  build() {
    Column() {
      Web({ src: $rawfile('index.html'), controller: this.controller })
        .javaScriptAccess(true)
        .onConsole((event) => {
          // Redirect JS logs to HiLog for debugging
          console.info('[GCS-JS]: ' + event.message.getMessage());
          return false;
        })
    }
  }
  
  // Example: Inject Native Telemetry
  onTelemetryReceived(data: Uint8Array) {
      this.controller.runJavaScript(`window.postMessage({type: 'MAVLINK_MSG', payload: ${JSON.stringify(data)}})`);
  }
}
```

### Step 3: Flashing to RK3588 (Dayu200)

Connect the Dayu200 board to your PC via USB-C (Debug port).

1.  **Identify Device**:
    ```bash
    hdc list targets
    # Output: 1234567890ABCDEF  device
    ```

2.  **Sign & Install HAP**:
    Build the HAP (HarmonyOS Ability Package) in DevEco Studio, then install:
    ```bash
    hdc install entry-default-signed.hap
    ```

3.  **Launch Application**:
    ```bash
    hdc shell aa start -a EntryAbility -b com.skyguardian.gcs
    ```

---

## 📡 Hardware Connection (UART/Serial)

For **Hardware Mode**, the app communicates with the flight controller via UART using the MAVLink v2 protocol.

1.  **Pinout (RK3588 GPIO Header)**:
    *   **TX**: GPIO3_C0 (Pin 8) -> FC RX (TELEM 1)
    *   **RX**: GPIO3_C1 (Pin 10) -> FC TX (TELEM 1)
    *   **GND**: Pin 6 -> FC GND

2.  **Permissions**:
    Ensure the app has permission to access `/dev/ttyS0` or `/dev/usb-serial`.
    *   Modify `module.json5`: request `ohos.permission.SERIAL_PORT` and `ohos.permission.INTERNET`.

---

## 🧪 Digital Twin Simulation

If no hardware is connected, the system defaults to **Digital Twin Mode**.
The upgraded `VirtualBackendService` simulates:
*   **Physics**: 6-DOF dynamics, inertia, drag, and gravity (9.81m/s²).
*   **Sensors**: GPS Glitch, Compass interference, and Lidar noise.
*   **Battery**: Real-time discharge curve based on motor thrust.

To force simulation on hardware:
1.  Open **Connection Manager** on boot.
2.  Select **"Digital Twin Simulation"**.

---

**© 2024 SkyGuardian Systems. Industrial Division.**
