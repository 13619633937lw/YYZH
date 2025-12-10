
# 🚀 SkyGuardian Deployment Guide: OpenHarmony 6.0 (RK3588)

This guide details how to build the React application and wrap it into a HarmonyOS HAP (Harmony Ability Package) for deployment on the Dayu200 board.

## 1. Build the Frontend (React)

First, we compile the React/TypeScript code into static web assets (HTML/CSS/JS).

1.  Open your terminal in the project root.
2.  Run the customized build script:
    ```bash
    npm install
    npm run build:ohos
    ```
3.  Verify that a `dist-ohos` folder has been created containing `index.html` and an `assets` folder.

## 2. Setup OpenHarmony Project (DevEco Studio)

1.  Open **DevEco Studio** (4.0+ Recommended).
2.  Create a new project:
    *   **Project Name**: SkyGuardianGCS
    *   **Bundle Name**: com.skyguardian.gcs
    *   **Compile SDK**: 10 or 11 (OpenHarmony 4.0/5.0/6.0)
    *   **Model**: Stage Model
3.  **Copy Source Files**:
    *   Copy `ohos/entry/src/main/ets/pages/Index.ets` -> to your project's `entry/src/main/ets/pages/Index.ets`.
    *   Copy `ohos/entry/src/main/ets/entryability/EntryAbility.ets` -> to your project's `entry/src/main/ets/entryability/EntryAbility.ets`.
    *   Update `module.json5` permissions as shown in the provided `ohos/entry/src/main/module.json5`.

## 3. Import Assets

1.  Locate the `entry/src/main/resources/rawfile` directory in your DevEco project.
2.  Copy **all contents** of the `dist-ohos` folder (generated in Step 1) into `rawfile`.
    *   Structure should look like:
        ```
        entry/src/main/resources/rawfile/index.html
        entry/src/main/resources/rawfile/assets/index-xxxxx.js
        entry/src/main/resources/rawfile/logo.jpg
        ```

## 4. Hardware Bridge Implementation (Native)

The provided `Index.ets` contains a `SkyGuardianBridge` class.
The current implementation pipes logs to the console. To enable real hardware control on the RK3588:

1.  Import `@ohos.serial` or NAPI C++ modules in `Index.ets`.
2.  Inside `postMessage(message: string)`, parse the MAVLink JSON commands from React.
3.  Write the bytes to the Serial Port.
4.  Listen to the Serial Port, and use `this.controller.runJavaScript(...)` to send data back to React.

## 5. Build & Sign

1.  Connect your Dayu200 (RK3588) board via USB.
2.  Configure Signing Configs in DevEco Studio (File -> Project Structure -> Signing).
3.  Click **Run 'entry'**.

## 6. Runtime Notes

*   **Internet**: The app requires internet for AI Map generation (Google Gemini API). If deploying to an air-gapped environment, the "AI Pilot" and "AI Mapping" generation features will timeout, but manual flight control will persist.
*   **Performance**: The RK3588 NPU/GPU handles the WebGL (Three.js) rendering natively via the WebView. Performance should remain high (60fps).
