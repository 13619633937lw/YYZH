
import React from 'react';
import { AlertTriangle, X, Check } from 'lucide-react';

interface ConfirmationDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({ 
  isOpen, title, message, onConfirm, onCancel 
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border-2 border-red-500 rounded-lg shadow-[0_0_50px_rgba(239,68,68,0.3)] w-[480px] max-w-full p-0 overflow-hidden relative">
        
        {/* Header */}
        <div className="bg-red-900/20 p-4 border-b border-red-500/30 flex items-center gap-3">
            <div className="p-2 bg-red-500 rounded-full animate-pulse">
                <AlertTriangle className="w-6 h-6 text-white" />
            </div>
            <h2 className="text-xl font-black text-red-500 uppercase tracking-widest">{title}</h2>
        </div>

        {/* Content */}
        <div className="p-6">
            <p className="text-lg text-slate-200 mb-2 font-bold">{message}</p>
            <p className="text-sm text-slate-400">
                操作确认: 请再次确认是否执行此高风险指令。
            </p>
        </div>

        {/* Actions */}
        <div className="bg-slate-950 p-4 flex gap-3 justify-end border-t border-slate-800">
            <button 
                onClick={onCancel}
                className="px-5 py-2.5 rounded-md border border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors font-mono text-sm uppercase flex items-center gap-2"
            >
                <X className="w-4 h-4" />
                取消 (CANCEL)
            </button>
            <button 
                onClick={onConfirm}
                className="px-6 py-2.5 rounded-md bg-red-600 hover:bg-red-500 text-white font-bold shadow-lg shadow-red-900/50 transition-all font-mono text-sm uppercase flex items-center gap-2"
            >
                <Check className="w-4 h-4" />
                确认执行
            </button>
        </div>
      </div>
    </div>
  );
};
