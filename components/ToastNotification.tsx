
import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastNotificationProps {
  message: string;
  type: ToastType;
  onClose: () => void;
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const styles = {
    success: 'bg-emerald-950/90 border-emerald-500 text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.3)]',
    error: 'bg-red-950/90 border-red-500 text-red-100 shadow-[0_0_20px_rgba(239,68,68,0.3)]',
    warning: 'bg-amber-950/90 border-amber-500 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.3)]',
    info: 'bg-slate-900/90 border-slate-500 text-slate-100 shadow-[0_0_20px_rgba(100,116,139,0.3)]',
  };

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
    error: <AlertCircle className="w-5 h-5 text-red-400" />,
    warning: <AlertTriangle className="w-5 h-5 text-amber-400" />,
    info: <Info className="w-5 h-5 text-cyan-400" />,
  };

  return (
    <div className={`fixed top-20 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-6 py-3 rounded-lg border-l-4 shadow-2xl backdrop-blur-md animate-in slide-in-from-top-5 fade-in duration-300 ${styles[type]}`}>
      <div className="shrink-0 animate-bounce">{icons[type]}</div>
      <span className="font-bold text-sm tracking-wide whitespace-nowrap">{message}</span>
      <button onClick={onClose} className="ml-4 opacity-70 hover:opacity-100 transition-opacity">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
