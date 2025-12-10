import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw, Terminal } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

// Explicitly extending Component to avoid type resolution issues
export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("GCS Critical Error:", error, errorInfo);
    this.setState({ errorInfo });
    // In a real system, you would log this to a telemetry service (e.g. Sentry)
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen bg-slate-950 flex flex-col items-center justify-center text-slate-200 p-4 font-sans select-none overflow-hidden relative">
          {/* Background Grid */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(239,68,68,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(239,68,68,0.05)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none"></div>
          
          <div className="relative z-10 bg-slate-900 border border-red-500/50 rounded-xl p-8 max-w-lg w-full text-center shadow-[0_0_50px_rgba(220,38,38,0.2)] animate-in fade-in zoom-in duration-300">
            <div className="w-20 h-20 bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-6 border-2 border-red-500/20 animate-pulse">
              <AlertTriangle className="w-10 h-10 text-red-500" />
            </div>
            
            <h1 className="text-3xl font-black text-white mb-2 uppercase tracking-widest flex items-center justify-center gap-3">
              System Halted
            </h1>
            
            <div className="flex items-center justify-center gap-2 text-red-400 font-mono text-sm mb-6 bg-red-950/30 py-1 rounded border border-red-900/50">
              <Terminal className="w-4 h-4" />
              <span>EXCEPTION_ACCESS_VIOLATION</span>
            </div>

            <p className="text-slate-400 text-sm mb-6 leading-relaxed">
              The Mission Control Interface encountered an unrecoverable error.
              <br />
              <span className="text-slate-500">Telemetry link may still be active in background.</span>
            </p>

            <div className="bg-black p-4 rounded border border-slate-800 text-left mb-8 overflow-auto max-h-40 shadow-inner scrollbar-thin scrollbar-thumb-slate-700">
              <code className="text-xs font-mono text-red-400 block whitespace-pre-wrap">
                {this.state.error?.toString()}
              </code>
              {this.state.errorInfo && (
                <code className="text-[10px] font-mono text-slate-600 block mt-2 whitespace-pre-wrap">
                  {this.state.errorInfo.componentStack}
                </code>
              )}
            </div>

            <button
              onClick={() => window.location.reload()}
              className="px-6 py-4 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg flex items-center justify-center gap-2 w-full transition-all shadow-lg hover:shadow-red-500/20 active:scale-95 uppercase tracking-wide"
            >
              <RefreshCw className="w-5 h-5" />
              Reboot Interface (System Reset)
            </button>
          </div>
          
          <div className="absolute bottom-4 text-[10px] text-slate-600 font-mono">
            ERROR_CODE: 0xDEADDEAD | THREAD: RENDER_MAIN
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}