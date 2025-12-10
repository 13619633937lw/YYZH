
import React, { useEffect, useState } from 'react';
import { Activity, GitCommit, Layers, Eye, Navigation, Share2, Database, Video, X, Zap } from 'lucide-react';
import { RosNode } from '../types';

interface RosNetworkProps {
  isOpen: boolean;
  onClose: () => void;
}

const MOCK_NODES: RosNode[] = [
    { name: '/mavros', status: 'ACTIVE', cpu: 12.5, mem: 128, hz: 50 },
    { name: '/vision_rknn', status: 'ACTIVE', cpu: 45.2, mem: 512, hz: 30 },
    { name: '/planner_star', status: 'ACTIVE', cpu: 22.1, mem: 256, hz: 20 },
    { name: '/swarm_bridge', status: 'ACTIVE', cpu: 5.4, mem: 64, hz: 10 },
    { name: '/rtsp_stream', status: 'STALE', cpu: 8.2, mem: 128, hz: 0 },
    { name: '/blackbox_logger', status: 'ACTIVE', cpu: 2.1, mem: 32, hz: 5 },
];

interface NodeLayout {
    id: string;
    x: number;
    y: number;
    icon: any;
    color: string;
    label: string;
}

const GRAPH_LAYOUT: NodeLayout[] = [
    { id: '/vision_rknn', x: 100, y: 60, icon: Eye, color: '#a855f7', label: '视觉感知' },
    { id: '/swarm_bridge', x: 100, y: 160, icon: Share2, color: '#f59e0b', label: '集群桥接' },
    { id: '/mavros', x: 100, y: 260, icon: Activity, color: '#10b981', label: '飞控接口' },
    
    { id: '/planner_star', x: 400, y: 160, icon: Navigation, color: '#22d3ee', label: '核心规划' },
    
    { id: '/rtsp_stream', x: 700, y: 60, icon: Video, color: '#ec4899', label: '图传推流' },
    { id: '/blackbox_logger', x: 700, y: 260, icon: Database, color: '#94a3b8', label: '黑匣子' },
];

const CONNECTIONS = [
    { from: '/vision_rknn', to: '/planner_star', active: true },
    { from: '/vision_rknn', to: '/rtsp_stream', active: true },
    { from: '/swarm_bridge', to: '/planner_star', active: true },
    { from: '/mavros', to: '/planner_star', active: true },
    { from: '/planner_star', to: '/mavros', active: true },
    { from: '/mavros', to: '/blackbox_logger', active: true },
    { from: '/planner_star', to: '/blackbox_logger', active: true },
];

export const RosNetwork: React.FC<RosNetworkProps> = ({ isOpen, onClose }) => {
  const [nodes, setNodes] = useState(MOCK_NODES);

  useEffect(() => {
      if (!isOpen) return;
      const interval = setInterval(() => {
          setNodes(prev => prev.map(n => ({
              ...n,
              cpu: Math.max(1, Math.min(100, n.cpu + (Math.random() - 0.5) * 5)),
              hz: n.status === 'DEAD' ? 0 : Math.max(0, n.hz + (Math.random() - 0.5) * 2)
          })));
      }, 1000);
      return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in zoom-in-95 duration-200">
        <div className="w-[900px] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-6 relative flex flex-col max-h-[90vh]">
             <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-white p-1 hover:bg-slate-800 rounded-full transition-colors"><X className="w-5 h-5"/></button>
             
             <div className="mb-4">
                 <h2 className="text-xl font-black text-white flex items-center gap-2"><Layers className="text-cyan-500"/> ROS 2 计算图 (Computation Graph)</h2>
                 <div className="flex gap-4 mt-2 text-xs font-mono text-slate-500">
                     <span>DOMAIN_ID: 42</span>
                     <span>RMW: rmw_cyclonedds_cpp</span>
                     <span className="text-emerald-500">NODES: {nodes.length}</span>
                 </div>
             </div>

             <div className="flex-1 flex flex-col gap-6 overflow-hidden">
                 {/* Visual Graph Area */}
                 <div className="h-[320px] bg-slate-950 rounded-lg border border-slate-800 relative overflow-hidden shrink-0">
                     <div className="absolute inset-0 bg-[linear-gradient(rgba(34,211,238,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,0.03)_1px,transparent_1px)] bg-[size:20px_20px]"></div>
                     
                     <svg className="absolute inset-0 w-full h-full pointer-events-none">
                         <defs>
                             <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="28" refY="3.5" orient="auto">
                                 <polygon points="0 0, 10 3.5, 0 7" fill="#475569" />
                             </marker>
                         </defs>
                         {CONNECTIONS.map((conn, i) => {
                             const start = GRAPH_LAYOUT.find(n => n.id === conn.from);
                             const end = GRAPH_LAYOUT.find(n => n.id === conn.to);
                             if (!start || !end) return null;
                             
                             // Calculate offset for bidirectional lines
                             const isBidirectional = CONNECTIONS.some(c => c.from === conn.to && c.to === conn.from);
                             const offset = isBidirectional ? (start.y < end.y ? 5 : -5) : 0;

                             return (
                                 <g key={i}>
                                     <path 
                                         d={`M ${start.x} ${start.y + offset} C ${start.x + 100} ${start.y + offset}, ${end.x - 100} ${end.y + offset}, ${end.x} ${end.y + offset}`}
                                         fill="none"
                                         stroke="#334155"
                                         strokeWidth="2"
                                         markerEnd="url(#arrowhead)"
                                     />
                                     {conn.active && (
                                         <circle r="3" fill={start.color}>
                                             <animateMotion 
                                                 dur={`${1 + Math.random()}s`} 
                                                 repeatCount="indefinite"
                                                 path={`M ${start.x} ${start.y + offset} C ${start.x + 100} ${start.y + offset}, ${end.x - 100} ${end.y + offset}, ${end.x} ${end.y + offset}`}
                                             />
                                         </circle>
                                     )}
                                 </g>
                             );
                         })}
                     </svg>

                     {GRAPH_LAYOUT.map((node) => {
                         const nodeData = nodes.find(n => n.name === node.id);
                         const isActive = nodeData?.status === 'ACTIVE';
                         
                         return (
                             <div 
                                key={node.id} 
                                className="absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-2 group cursor-pointer"
                                style={{ left: node.x, top: node.y }}
                             >
                                 <div className={`w-14 h-14 bg-slate-900 rounded-xl border-2 flex items-center justify-center shadow-lg transition-all duration-300 ${isActive ? 'shadow-[0_0_20px_rgba(0,0,0,0.3)]' : 'opacity-50 grayscale'} group-hover:scale-110`} style={{ borderColor: node.color }}>
                                     <node.icon className="w-6 h-6" style={{ color: node.color }} />
                                     {isActive && (
                                         <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-900 animate-pulse"></div>
                                     )}
                                 </div>
                                 <div className="flex flex-col items-center">
                                     <span className="text-[10px] font-bold text-slate-300 bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700">{node.id}</span>
                                     <span className="text-[9px] text-slate-500 font-mono mt-0.5">{node.label}</span>
                                 </div>
                             </div>
                         );
                     })}
                 </div>

                 {/* Node List Table */}
                 <div className="flex-1 overflow-y-auto min-h-0 bg-slate-950/50 rounded-lg border border-slate-800 p-2">
                     <table className="w-full text-left border-collapse">
                         <thead>
                             <tr className="text-[10px] text-slate-500 uppercase border-b border-slate-800">
                                 <th className="p-2 font-bold">Node Name</th>
                                 <th className="p-2 font-bold">Status</th>
                                 <th className="p-2 font-bold text-right">CPU Load</th>
                                 <th className="p-2 font-bold text-right">Memory</th>
                                 <th className="p-2 font-bold text-right">Rate (Hz)</th>
                             </tr>
                         </thead>
                         <tbody className="text-xs font-mono">
                             {nodes.map((node) => (
                                 <tr key={node.name} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                                     <td className="p-2 flex items-center gap-2">
                                         <GitCommit className="w-3 h-3 text-slate-600" />
                                         <span className="text-slate-300">{node.name}</span>
                                     </td>
                                     <td className="p-2">
                                         <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                             node.status === 'ACTIVE' ? 'bg-emerald-900/30 text-emerald-400' : 'bg-red-900/30 text-red-400'
                                         }`}>
                                             {node.status}
                                         </span>
                                     </td>
                                     <td className="p-2 text-right text-slate-300">
                                         <div className="flex items-center justify-end gap-2">
                                             <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                                 <div className={`h-full ${node.cpu > 80 ? 'bg-red-500' : 'bg-cyan-500'}`} style={{width: `${node.cpu}%`}}></div>
                                             </div>
                                             {node.cpu.toFixed(1)}%
                                         </div>
                                     </td>
                                     <td className="p-2 text-right text-slate-400">{node.mem} MB</td>
                                     <td className="p-2 text-right">
                                         <span className={`${node.hz > 0 ? 'text-emerald-400' : 'text-slate-600'}`}>{node.hz} Hz</span>
                                     </td>
                                 </tr>
                             ))}
                         </tbody>
                     </table>
                 </div>
             </div>
        </div>
    </div>
  );
}
