import { hardwareBridge } from '../bridge/OhosBridge';

type Severity = 'INFO' | 'WARNING' | 'CRITICAL' | 'FATAL';

export class GlobalErrorHandler {
  
  public static init() {
    window.addEventListener('error', (event) => {
      GlobalErrorHandler.report(
        event.message, 
        'CRITICAL', 
        `Source: ${event.filename}:${event.lineno}`
      );
    });

    window.addEventListener('unhandledrejection', (event) => {
      GlobalErrorHandler.report(
        'Unhandled Promise Rejection', 
        'WARNING', 
        JSON.stringify(event.reason)
      );
    });
  }

  public static report(message: string, severity: Severity = 'WARNING', context?: string) {
    const errorPayload = {
      timestamp: Date.now(),
      severity,
      message,
      context,
      screen: window.location.hash || 'main'
    };

    // 1. Console Log for Webview Debugging
    console.error(`[${severity}] ${message}`, context);

    // 2. Send to Native Layer (HiLog)
    hardwareBridge.send('SYSTEM_LOG', errorPayload);

    // 3. Emergency Protocol for FATAL errors (e.g. Memory leak, Crash)
    if (severity === 'FATAL') {
        alert('CRITICAL SYSTEM ERROR. RESTARTING INTERFACE.');
        // In a real scenario, Native might catch this log and restart the Ability
    }
  }
}
