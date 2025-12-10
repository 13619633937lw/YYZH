
import React, { useState, useRef, useEffect } from 'react';
import { SystemHealth, ChatMessage, FlightMode, TelemetryData, CommandLogEntry, Drone, SwarmTask, DroneSettings, FlightControlAlgorithm, EstimatorType, TriggerMode, UavConfiguration } from '../types';
import { Cpu, Server, Activity, Send, Bot, AlertTriangle, Terminal, Navigation, ShieldAlert, Ban, Orbit, Network, Share2, ArrowRight, Radio, Battery, Timer, Route, Target, Fan, Zap, X, LayoutGrid, ShieldCheck, ShieldOff, Compass, Wind, CloudRain, MapPin, Workflow, Disc, Camera, Aperture, Database, Thermometer, FileJson, Sparkles, Loader2, Scan, Eye, RadioReceiver, Sliders, Satellite, History, BrainCircuit, Binary, Filter, ArrowUp, ArrowDown, Hash, Search, Image as ImageIcon, HardDrive, Grid as GridIcon, Film, Brain, Lock, Signal, Play, FileUp } from 'lucide-react';
import { sendMessageToGemini } from '../services/geminiService';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip as RechartsTooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid } from 'recharts';
import { droneSdk } from '../services/droneSdk';

interface SystemHealthPanelProps {
  health: SystemHealth;
  geofenceRadius: number;
  onRadiusChange: (r: number) => void;
  onEmergencyRTL: () => void;
  flightMode: FlightMode;
  telemetry: TelemetryData;
  onSimulateFault?: () => void;
  
  // New props for Command & Control Log
  commandLog?: CommandLogEntry[];
  isRecording?: boolean;
  onToggleRecord?: () => void;
  onDownloadLog?: () => void;
  onLoadDemoLog?: () => void;
  logSize?: number;
  onAddLog?: (message: string, direction: 'TX' | 'RX', status?: 'SENT' | 'ACK' | 'NACK' | 'WARN') => void;

  // Swarm Context
  allDrones: Drone[];
  tasks: SwarmTask[];
  onAssignTasks: (assignments: {taskId: string, droneId: string}[]) => void;

  // New prop for algorithm visualization
  settings?: DroneSettings;
  config?: UavConfiguration;

  className?: string;
  onClose?: () => void;
}

const AxisData = ({ label, x, y, z, unit }: { label: string, x: number, y: number, z: number, unit: string }) => (
    <div className="bg-slate-900/50 p-2 rounded border border-slate-700/50 mb-2">
        <div className="flex justify-between items-center mb-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase">{label}</span>
            <span className="text-[10px] text-slate-600">{unit}</span>
        </div>
        <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-300">
                <span className="w-2 text-slate-500">X</span>
                <span className="w-12 text-right">{x.toFixed(2)}</span>
                <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-500/50" style={{ width: `${Math.min(100, Math.abs(x) * 10)}%` }}></div>
                </div>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-300">
                <span className="w-2 text-slate-500">Y</span>
                <span className="w-12 text-right">{y.toFixed(2)}</span>
                <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-purple-500/50" style={{ width: `${Math.min(100, Math.abs(y) * 10)}%` }}></div>
                </div>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-300">
                <span className="w-2 text-slate-500">Z</span>
                <span className="w-12 text-right">{z.toFixed(2)}</span>
                <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500/50" style={{ width: `${Math.min(100, Math.abs(z) * 10)}%` }}></div>
                </div>
            </div>
        </div>
    </div>
);

const StatusItem = ({ label, status, icon: Icon }: { label: string, status: string, icon: any }) => (
    <div className="flex items-center justify-between p-3 bg-slate-800/40 rounded border border-slate-700 mb-2">
        <div className="flex items-center gap-3">
            <Icon className="w-4 h-4 text-slate-400" />
            <span className="text-sm text-slate-300 font-mono uppercase">{label}</span>
        </div>
        <div className={`text-xs font-bold px-2 py-0.5 rounded 
            ${status === 'OK' || status === 'CALIBRATED' || status === 'LOCKED' || status === 'ACTIVE' || status === 'CLEAR' || status === 'SYNCED' || status === 'ONLINE' ? 'bg-emerald-500/20 text-emerald-400' : 
              status === 'WARNING' || status === 'INTERFERENCE' || status === 'APPROACHING' || status === 'SEARCHING' || status === 'WARN' ? 'bg-yellow-500/20 text-yellow-400' :
              status === 'standby' || status === 'DISABLED' || status === 'disabled' ? 'bg-slate-500/20 text-slate-400' :
              'bg-red-500/20 text-red-400'}`}>
            {status}
        </div>
    </div>
);

export const SystemHealthPanel: React.FC<SystemHealthPanelProps> = ({ 
    health, geofenceRadius, onRadiusChange, onEmergencyRTL, flightMode, telemetry, onSimulateFault,
    commandLog = [], isRecording = false, onToggleRecord, onDownloadLog, onLoadDemoLog, logSize = 0, onAddLog,
    allDrones, tasks, onAssignTasks, settings, config,
    className = '', onClose
}) => {
  const [activeTab, setActiveTab] = useState<'STATUS' | 'FUSION' | 'DATALINK' | 'PAYLOAD' | 'AI_PILOT' | 'PID' | 'MAVLINK'>('STATUS');
  const [input, setInput] = useState('');
  const [consoleInput, setConsoleInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { 
        id: 'init', 
        role: 'model', 
        text: '系统上线 >> NU4500 异构计算单元已激活。\n北斗三号: 锁定。\n集群智能: 就绪。', 
        timestamp: new Date() 
    }
  ]);
  const [isThinking, setIsThinking] = useState(false);
  const [isConsoleProcessing, setIsConsoleProcessing] = useState(false);
  const [isWritingPid, setIsWritingPid] = useState(false);
  
  // Gallery State
  const [showGallery, setShowGallery] = useState(false);
  
  // MAVLink Inspector State
  const [mavFilter, setMavFilter] = useState('');
  const [showTx, setShowTx] = useState(true);
  const [showRx, setShowRx] = useState(true);
  const [selectedPacket, setSelectedPacket] = useState<CommandLogEntry | null>(null);

  // Link History State
  const [linkHistory, setLinkHistory] = useState<{timestamp: number, up: number, down: number, rssi: number}[]>([]);

  // Effect to update link history
  useEffect(() => {
      if (activeTab === 'DATALINK') {
          setLinkHistory(prev => {
              const now = Date.now();
              const newPoint = {
                  timestamp: now,
                  up: telemetry.linkStats.uplinkRate,
                  down: telemetry.linkStats.downlinkRate,
                  rssi: telemetry.linkStats.rssi
              };
              return [...prev, newPoint].slice(-60); // Keep last 60 points
          });
      }
  }, [telemetry, activeTab]);

  // AI Decision Log
  const [decisionLog, setDecisionLog] = useState<{time: Date, val: string, reason?: string}[]>([]);
  const lastDecisionRef = useRef<string | null>(null);

  useEffect(() => {
      if (telemetry.aiDecision !== lastDecisionRef.current) {
          lastDecisionRef.current = telemetry.aiDecision;
          setDecisionLog(prev => [{
              time: new Date(),
              val: telemetry.aiDecision,
              reason: telemetry.aiDecisionReason
          }, ...prev].slice(0, 50));
      }
  }, [telemetry.aiDecision, telemetry.aiDecisionReason]);
  
  // PID State
  const [pidParams, setPidParams] = useState({
      roll: { p: 0.15, i: 0.05, d: 0.003 },
      pitch: { p: 0.15, i: 0.05, d: 0.003 },
      yaw: { p: 0.20, i: 0.10, d: 0.00 },
      z: { p: 0.20, i: 0.02, d: 0.00 } // Vertical
  });

  // Sync Local PID State with actual params if available
  useEffect(() => {
      if (settings?.px4Params) {
          setPidParams({
              roll: { 
                  p: settings.px4Params['MC_ROLLRATE_P'] ?? 0.15, 
                  i: settings.px4Params['MC_ROLLRATE_I'] ?? 0.05, 
                  d: settings.px4Params['MC_ROLLRATE_D'] ?? 0.003 
              },
              pitch: { 
                  p: settings.px4Params['MC_PITCHRATE_P'] ?? 0.15, 
                  i: settings.px4Params['MC_PITCHRATE_I'] ?? 0.05, 
                  d: settings.px4Params['MC_PITCHRATE_D'] ?? 0.003 
              },
              yaw: { 
                  p: settings.px4Params['MC_YAWRATE_P'] ?? 0.2, 
                  i: settings.px4Params['MC_YAWRATE_I'] ?? 0.1, 
                  d: settings.px4Params['MC_YAWRATE_D'] ?? 0.0 
              },
              z: { 
                  p: settings.px4Params['MPC_Z_VEL_P'] ?? 0.2, 
                  i: settings.px4Params['MPC_Z_VEL_I'] ?? 0.02, 
                  d: settings.px4Params['MPC_Z_VEL_D'] ?? 0.0 
              }
          });
      }
  }, [settings?.px4Params]);

  const prevStatusRef = useRef(health.geofenceStatus);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const commandLogEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  
  const scrollToCommandBottom = () => {
      commandLogEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages, isThinking]);
  useEffect(scrollToCommandBottom, [commandLog, activeTab]);

  useEffect(() => {
    // Automatically trigger RTL on transition to BREACHED
    if (health.geofenceStatus === 'BREACHED' && prevStatusRef.current !== 'BREACHED') {
        if (flightMode !== FlightMode.RTL && flightMode !== FlightMode.LAND) {
            onEmergencyRTL();
        }
    }
    prevStatusRef.current = health.geofenceStatus;
  }, [health.geofenceStatus, flightMode, onEmergencyRTL]);

  // Helper to map high-level command log to simulated MAVLink details
  const getMavDetails = (msg: string, direction: 'TX' | 'RX') => {
      let sysId = direction === 'TX' ? 255 : 1; // 255 GCS, 1 Drone
      let compId = 1;
      let msgId = 0;
      let msgName = 'UNKNOWN';
      
      if (msg.includes('TAKEOFF')) { msgId = 76; msgName = 'COMMAND_LONG'; }
      else if (msg.includes('LAND')) { msgId = 76; msgName = 'COMMAND_LONG'; }
      else if (msg.includes('RTL')) { msgId = 76; msgName = 'COMMAND_LONG'; }
      else if (msg.includes('HEARTBEAT')) { msgId = 0; msgName = 'HEARTBEAT'; }
      else if (msg.includes('ACK')) { msgId = 77; msgName = 'COMMAND_ACK'; }
      else if (msg.includes('PARAM_SET')) { msgId = 23; msgName = 'PARAM_SET'; }
      else if (msg.includes('PARAM_REQUEST')) { msgId = 21; msgName = 'PARAM_REQUEST_LIST'; }
      else if (msg.includes('MISSION')) { msgId = 44; msgName = 'MISSION_ITEM'; }
      else if (msg.includes('OBSTACLE')) { msgId = 320; msgName = 'OBSTACLE_DISTANCE'; }
      else { msgId = 253; msgName = 'STATUSTEXT'; }
      
      return { sysId, compId, msgId, msgName };
  };

  const generateHexDump = (msgId: number, content: string) => {
      const stx = 'FD';
      const len = Math.min(content.length, 20).toString(16).padStart(2,'0').toUpperCase();
      const seq = Math.floor(Math.random()*255).toString(16).padStart(2,'0').toUpperCase();
      const sys = '01';
      const comp = '01';
      const msgIdHex = msgId.toString(16).padStart(6, '0').match(/.{2}/g)?.reverse().join(' ').toUpperCase() || '00 00 00';
      const payloadHex = content.split('').slice(0, 10).map(c => c.charCodeAt(0).toString(16).padStart(2,'0').toUpperCase()).join(' ');
      return `${stx} ${len} 00 00 ${seq} ${sys} ${comp} ${msgIdHex} ${payloadHex} ... [CRC]`;
  };

  const handleOptimizeSchedule = async () => {
      setIsThinking(true);
      const swarmState = allDrones.map(d => ({
          id: d.id,
          role: d.role,
          battery: d.telemetry.battery.toFixed(0) + '%',
          pos: { x: d.position.x.toFixed(1), y: d.position.y.toFixed(1) },
          status: d.health.starFlashStatus
      }));
      
      const pendingTasks = tasks.filter(t => t.status === 'PENDING').map(t => ({
          id: t.id,
          type: t.type,
          priority: t.priority,
          pos: { x: t.position.x.toFixed(1), y: t.position.y.toFixed(1) }
      }));

      const prompt = `
[SWARM STATE]: ${JSON.stringify(swarmState)}
[PENDING TASKS]: ${JSON.stringify(pendingTasks)}

请分析当前集群状态与待分配任务。根据能耗、距离和任务优先级，生成最优的任务分配方案。
请务必返回 JSON 格式的分配结果。`;

      const userMsg: ChatMessage = {
          id: Date.now().toString(),
          role: 'user',
          text: "执行程序: 优化集群调度",
          timestamp: new Date()
      };
      setMessages(prev => [...prev, userMsg]);

      const history = messages.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
      const responseText = await sendMessageToGemini(prompt, history);

      const botMsg: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: responseText,
          timestamp: new Date()
      };
      setMessages(prev => [...prev, botMsg]);
      setIsThinking(false);

      try {
          const jsonMatch = responseText.match(/```json([\s\S]*?)```/);
          if (jsonMatch && jsonMatch[1]) {
              const data = JSON.parse(jsonMatch[1]);
              if (data.assignments && Array.isArray(data.assignments)) {
                  onAssignTasks(data.assignments);
              }
          }
      } catch (e) {
          console.error("Failed to parse AI schedule", e);
      }
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    
    const userMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        text: input,
        timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    const swarmContext = allDrones.map(d => 
        `[${d.id}] BAT:${d.telemetry.battery.toFixed(0)}% LINK:${Math.round(d.telemetry.linkStats.linkQuality)}% POS:(${d.position.x.toFixed(1)},${d.position.y.toFixed(1)})`
    ).join('\n');

    const taskContext = tasks.map(t => 
        `TASK ${t.id}: ${t.type} @ (${t.position.x.toFixed(1)},${t.position.y.toFixed(1)}) STAT:${t.status}`
    ).join('\n');

    const windContext = telemetry.windCompensation ? `WIND COMP: X=${telemetry.windCompensation.x.toFixed(2)}, Y=${telemetry.windCompensation.y.toFixed(2)}` : 'WIND: N/A';

    const fullPrompt = `
=== SYSTEM CONTEXT ===
FLIGHT MODE: ${flightMode}
WIND STATUS: ${windContext}
SWARM STATUS:
${swarmContext}

PENDING TASKS:
${taskContext}
=== END CONTEXT ===

User Query: ${userMsg.text}
`;

    const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
    }));

    const responseText = await sendMessageToGemini(fullPrompt, history);

    const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
        timestamp: new Date()
    };

    setMessages(prev => [...prev, botMsg]);
    setIsThinking(false);
  };

  const handleConsoleCommand = async () => {
      if (!consoleInput.trim() || !onAddLog) return;
      const cmd = consoleInput;
      setConsoleInput('');
      setIsConsoleProcessing(true);

      onAddLog(cmd, 'TX', 'SENT');

      const cliSystemPrompt = `
      ROLE: StarFlashOS Drone Swarm Kernel CLI.
      CONTEXT: Embedded System (RK3588 + NU4500). 
      TASK: Respond to user command '${cmd}'.
      CONSTRAINT: Keep response extremely brief (under 10 words), technical, and terminal-style (monospaced).
      FORMAT: Plain text. No Markdown.
      Examples:
      > status -> "ALL SYSTEMS NOMINAL. UPTIME: 4230s"
      > reboot -> "ACCESS DENIED. FLIGHT IN PROGRESS."
      `;
      
      try {
          const response = await sendMessageToGemini(cliSystemPrompt, [], cliSystemPrompt);
          onAddLog(response.trim(), 'RX', 'ACK');
      } catch (e) {
          onAddLog("ERR: AI_CORE_TIMEOUT", 'RX', 'NACK');
      }
      setIsConsoleProcessing(false);
  };

  const handlePidChange = (axis: keyof typeof pidParams, param: 'p'|'i'|'d', val: number) => {
      setPidParams(prev => ({
          ...prev,
          [axis]: { ...prev[axis], [param]: val }
      }));
  };

  const handleWritePid = async () => {
      if (isWritingPid) return;
      setIsWritingPid(true);
      
      if (onAddLog) {
          onAddLog('MAV_CMD_DO_SET_PARAMETER: PID_TUNING_BATCH_START', 'TX', 'SENT');
      }

      // Mapping Logic
      const paramMap: Record<string, any> = {
          'roll': { p: 'MC_ROLLRATE_P', i: 'MC_ROLLRATE_I', d: 'MC_ROLLRATE_D' },
          'pitch': { p: 'MC_PITCHRATE_P', i: 'MC_PITCHRATE_I', d: 'MC_PITCHRATE_D' },
          'yaw': { p: 'MC_YAWRATE_P', i: 'MC_YAWRATE_I', d: 'MC_YAWRATE_D' },
          'z': { p: 'MPC_Z_VEL_P', i: 'MPC_Z_VEL_I', d: 'MPC_Z_VEL_D' }
      };

      // Simulate sequential write to FC using SDK
      const axes = Object.keys(pidParams) as Array<keyof typeof pidParams>;
      for (const axis of axes) {
          const params = pidParams[axis];
          const map = paramMap[axis as string];
          
          if (map) {
              // Send P
              droneSdk.setParam(map.p, params.p);
              if (onAddLog) onAddLog(`PARAM_SET ${map.p} ${params.p.toFixed(3)}`, 'TX', 'SENT');
              await new Promise(r => setTimeout(r, 50));

              // Send I
              droneSdk.setParam(map.i, params.i);
              if (onAddLog) onAddLog(`PARAM_SET ${map.i} ${params.i.toFixed(3)}`, 'TX', 'SENT');
              await new Promise(r => setTimeout(r, 50));

              // Send D
              droneSdk.setParam(map.d, params.d);
              if (onAddLog) onAddLog(`PARAM_SET ${map.d} ${params.d.toFixed(3)}`, 'TX', 'SENT');
              await new Promise(r => setTimeout(r, 50));
          }
      }

      await new Promise(resolve => setTimeout(resolve, 500));
      
      setIsWritingPid(false);
      if (onAddLog) {
          onAddLog('ACK: PID GAINS WRITTEN TO FLASH', 'RX', 'ACK');
      }
  };

  // Metrics for AI Radar
  const decisionFactors: { subject: string; A: number; fullMark: number; }[] = [
      { subject: 'Energy', A: telemetry.battery, fullMark: 100 },
      { subject: 'Link', A: telemetry.linkStats.linkQuality, fullMark: 100 },
      { subject: 'Stability', A: Math.max(0, 100 - (Math.abs(telemetry.roll) + Math.abs(telemetry.pitch))), fullMark: 100 },
      { subject: 'Clearance', A: telemetry.aiDecision === 'OBSTACLE_AVOIDANCE' ? 30 : 95, fullMark: 100 },
      { subject: 'Confidence', A: 85 + (Math.sin(Date.now()/1000) * 10), fullMark: 100 },
      { subject: 'GNSS', A: telemetry.rtkStatus === 'FIXED' ? 100 : 50, fullMark: 100 },
  ];

  return (
    <div className={`w-full sm:w-96 bg-slate-900/95 md:bg-slate-900 border-l border-slate-800 flex flex-col h-full relative backdrop-blur ${className}`}>
        
        <div className="flex justify-between items-center lg:hidden p-2 border-b border-slate-800">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">系统健康与 AI</span>
            <button onClick={onClose} className="p-2 bg-slate-800 rounded-full text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
            </button>
        </div>

        <div className="flex border-b border-slate-800 overflow-x-auto no-scrollbar">
            {/* Tabs */}
            <button 
                onClick={() => setActiveTab('STATUS')}
                className={`flex-1 min-w-[60px] py-3 text-xs font-medium transition-colors flex items-center justify-center gap-1
                ${activeTab === 'STATUS' ? 'text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
                title="系统状态"
            >
                <Activity className="w-3.5 h-3.5" />
            </button>
            <button 
                onClick={() => setActiveTab('FUSION')}
                className={`flex-1 min-w-[60px] py-3 text-xs font-medium transition-colors flex items-center justify-center gap-1
                ${activeTab === 'FUSION' ? 'text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
                title="传感器融合"
            >
                <Share2 className="w-3.5 h-3.5" />
            </button>
            <button 
                onClick={() => setActiveTab('DATALINK')}
                className={`flex-1 min-w-[60px] py-3 text-xs font-medium transition-colors flex items-center justify-center gap-1
                ${activeTab === 'DATALINK' ? 'text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
                title="通信链路"
            >
                <Radio className="w-3.5 h-3.5" /> 
            </button>
            <button 
                onClick={() => setActiveTab('MAVLINK')}
                className={`flex-1 min-w-[60px] py-3 text-xs font-medium transition-colors flex items-center justify-center gap-1
                ${activeTab === 'MAVLINK' ? 'text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
                title="MAVLink Inspector"
            >
                <Binary className="w-3.5 h-3.5" /> 
            </button>
            <button 
                onClick={() => setActiveTab('PID')}
                className={`flex-1 min-w-[60px] py-3 text-xs font-medium transition-colors flex items-center justify-center gap-1
                ${activeTab === 'PID' ? 'text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
                title="PID 参数调优"
            >
                <Sliders className="w-3.5 h-3.5" /> 
            </button>
             <button 
                onClick={() => setActiveTab('PAYLOAD')}
                className={`flex-1 min-w-[60px] py-3 text-xs font-medium transition-colors flex items-center justify-center gap-1
                ${activeTab === 'PAYLOAD' ? 'text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
                title="载荷管理"
            >
                <Camera className="w-3.5 h-3.5" /> 
            </button>
            <button 
                onClick={() => setActiveTab('AI_PILOT')}
                className={`flex-1 min-w-[60px] py-3 text-xs font-medium transition-colors flex items-center justify-center gap-1
                ${activeTab === 'AI_PILOT' ? 'text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400' : 'text-slate-500 hover:text-slate-300'}`}
                title="AI 助手"
            >
                <Bot className="w-3.5 h-3.5" /> 
            </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col relative">
            
            {/* Critical Alert Overlays */}
            {health.geofenceStatus === 'BREACHED' && (
                <div className="bg-red-950/90 border-b border-red-500 p-4 flex flex-col gap-3 animate-pulse z-10">
                    <div className="flex items-center gap-3">
                        <ShieldAlert className="w-8 h-8 text-red-500 shrink-0" />
                        <div>
                            <div className="text-red-500 font-black text-lg uppercase tracking-wider">地理围栏越界!</div>
                            <div className="text-red-400 text-xs font-mono font-bold">
                                {health.failsafeStatus === 'active' ? '自动返航程序已启动' : '故障保护已关闭 - 需手动介入'}
                            </div>
                        </div>
                    </div>
                    {health.failsafeStatus === 'active' && (
                        <div className="w-full py-2 bg-red-900/50 border border-red-500/50 text-red-200 font-mono text-center text-xs rounded animate-pulse">
                            正在返回起飞点 (RETURNING TO HOME)...
                        </div>
                    )}
                </div>
            )}
            
            {health.nfzStatus === 'BREACHED' && (
                <div className="bg-yellow-950/90 border-b border-yellow-500 p-4 flex flex-col gap-3 animate-pulse z-10">
                    <div className="flex items-center gap-3">
                        <Ban className="w-8 h-8 text-yellow-500 shrink-0" />
                        <div>
                            <div className="text-yellow-500 font-black text-lg uppercase tracking-wider">进入禁飞区</div>
                            <div className="text-yellow-400 text-xs font-mono font-bold">避障排斥力场已激活</div>
                        </div>
                    </div>
                </div>
            )}

            {/* STATUS TAB */}
            {activeTab === 'STATUS' && (
                <div className="p-4 overflow-y-auto animate-in fade-in slide-in-from-left-4">
                    {/* Power System */}
                    <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3 mb-4">
                         <div className="flex justify-between items-center mb-2">
                             <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                <Zap className="w-4 h-4 text-yellow-400" /> 动力系统 (POWER)
                             </h3>
                             <div className={`text-[10px] font-bold px-2 py-0.5 rounded border ${telemetry.battery > 30 ? 'bg-emerald-900/20 text-emerald-400 border-emerald-500/30' : 'bg-red-900/20 text-red-400 border-red-500/30'}`}>
                                 {telemetry.battery.toFixed(0)}%
                             </div>
                         </div>
                         <div className="grid grid-cols-3 gap-2 text-center mb-2">
                             <div className="bg-slate-900/50 p-2 rounded">
                                 <div className="text-[9px] text-slate-500">电压 (V)</div>
                                 <div className="font-mono text-sm text-white">{telemetry.voltage.toFixed(1)}</div>
                             </div>
                             <div className="bg-slate-900/50 p-2 rounded">
                                 <div className="text-[9px] text-slate-500">电流 (A)</div>
                                 <div className="font-mono text-sm text-white">{telemetry.current.toFixed(1)}</div>
                             </div>
                             <div className="bg-slate-900/50 p-2 rounded">
                                 <div className="text-[9px] text-slate-500">功率 (W)</div>
                                 <div className="font-mono text-sm text-white">{(telemetry.voltage * telemetry.current).toFixed(0)}</div>
                             </div>
                         </div>
                         <div className="flex justify-between items-center text-[10px] text-slate-500">
                             <span>剩余飞行时间 (EST. TIME)</span>
                             <span className="font-mono text-emerald-400">{Math.floor(telemetry.remainingTime / 60)}m {Math.floor(telemetry.remainingTime % 60)}s</span>
                         </div>
                         <div className="w-full h-1.5 bg-slate-700 rounded-full mt-1 overflow-hidden">
                             <div className={`h-full rounded-full ${telemetry.battery > 30 ? 'bg-emerald-500' : 'bg-red-500'}`} style={{width: `${telemetry.battery}%`}}></div>
                         </div>
                    </div>
                    
                    {/* Satellite */}
                    <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3 mb-4">
                         <div className="flex justify-between items-center mb-2">
                             <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                <Satellite className="w-4 h-4 text-cyan-400" /> 卫星链接 (SAT LINK)
                             </h3>
                             <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                                health.bds === 'LOCKED' ? 'bg-emerald-900/20 text-emerald-400 border-emerald-500/30' : 'bg-yellow-900/20 text-yellow-400 border-yellow-500/30'
                             }`}>
                                {health.bds === 'LOCKED' ? 'LOCKED' : 'SEARCHING'}
                             </span>
                         </div>
                    </div>

                    {/* Components */}
                    <div className="mb-6">
                        <h3 className="text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">系统组件 (COMPONENTS)</h3>
                        <div className="grid grid-cols-1 gap-2">
                             <StatusItem label="NU4500 异构计算核心" status="ONLINE" icon={Cpu} />
                             <StatusItem label="PX4 飞控核心" status={health.px4} icon={Activity} />
                             <StatusItem label="ROS 2 通信桥接" status={health.ros2} icon={Server} />
                             <StatusItem label="StarFlash 星闪链路" status={health.starFlashStatus} icon={Network} />
                        </div>
                    </div>

                    {/* Sensors */}
                    <div className="mb-6">
                         <h3 className="text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">传感器状态 (SENSORS)</h3>
                         <div className="grid grid-cols-1 gap-2">
                             <StatusItem label="IMU 惯性导航" status={health.imu} icon={Activity} />
                             <StatusItem label="激光雷达避障 (LIDAR)" status={health.sensorStatus.lidar} icon={Scan} />
                             <StatusItem label="光流定位 (OPTICAL FLOW)" status={health.sensorStatus.opticalFlow} icon={Eye} />
                             <StatusItem label="毫米波雷达 (mmWave RADAR)" status={health.sensorStatus.radar} icon={Radio} />
                         </div>
                    </div>

                    {/* Safety */}
                    <div className="mb-6">
                        <div className="flex items-center justify-between mb-3">
                             <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">安全保护机制 (SAFETY)</h3>
                             <span className="text-xs font-mono text-cyan-400">{geofenceRadius}% 半径</span>
                        </div>
                        <div className="mb-3 px-1">
                            <input type="range" min="10" max="90" value={geofenceRadius} onChange={(e) => onRadiusChange(parseInt(e.target.value))} disabled={health.geofenceStatus === 'DISABLED'} className={`w-full h-1 rounded-lg appearance-none cursor-pointer ${health.geofenceStatus === 'DISABLED' ? 'bg-slate-800' : 'bg-slate-700 accent-cyan-500'}`} />
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                             <StatusItem label="电子围栏 (GEOFENCE)" status={health.geofenceStatus} icon={health.geofenceStatus === 'DISABLED' ? ShieldOff : ShieldCheck} />
                             <StatusItem label="禁飞区避障 (NFZ)" status={health.nfzStatus} icon={Ban} />
                             <StatusItem label="故障保护 (FAILSAFE)" status={health.failsafeStatus} icon={ShieldAlert} />
                        </div>
                    </div>

                    {/* Logs & Replay Controls */}
                    <div className="bg-slate-950 p-4 rounded border border-slate-800">
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="text-xs font-bold text-cyan-500 uppercase flex items-center gap-2">
                                <Terminal className="w-3 h-3" /> 系统日志 (SYSTEM LOGS)
                            </h3>
                            <span className="text-[9px] font-mono text-slate-500">BUFFER: {logSize} PKTS</span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 space-y-1 mb-4 h-24 overflow-y-auto custom-scrollbar">
                            {commandLog.slice(-5).map(log => (
                                <p key={log.id}>
                                    <span className="text-slate-600">[{new Date(log.timestamp).toLocaleTimeString()}]</span> <span className={log.direction === 'TX' ? 'text-cyan-600' : 'text-emerald-600'}>{log.direction}</span> {log.message}
                                </p>
                            ))}
                            {commandLog.length === 0 && <p className="text-slate-600 italic">No logs available.</p>}
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
                            <button 
                                onClick={onDownloadLog} // This now triggers file import
                                className="flex items-center justify-center gap-2 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs font-bold transition-colors"
                                title="Import .json flight log"
                            >
                                <FileUp className="w-3 h-3" /> 导入日志
                            </button>
                            <button 
                                onClick={onLoadDemoLog}
                                className="flex items-center justify-center gap-2 py-2 bg-cyan-900/30 hover:bg-cyan-900/50 text-cyan-400 border border-cyan-500/30 rounded text-xs font-bold transition-colors"
                                title="Load simulation demo"
                            >
                                <Play className="w-3 h-3" /> 加载演示
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* DATALINK TAB */}
            {activeTab === 'DATALINK' && (
                <div className="p-4 overflow-y-auto animate-in fade-in slide-in-from-right-4 h-full flex flex-col">
                    
                    {/* Signal Quality Hero */}
                    <div className="bg-slate-800/30 border border-slate-700 rounded-xl p-4 mb-4 relative overflow-hidden">
                        <div className="flex justify-between items-start z-10 relative">
                            <div>
                                <div className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                    <Signal className="w-4 h-4 text-emerald-400" /> 信号强度 (RSSI)
                                </div>
                                <div className="text-3xl font-mono font-bold text-white mt-2">
                                    {telemetry.linkStats.rssi.toFixed(0)} <span className="text-sm text-slate-500">dBm</span>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-xs font-bold text-slate-400 uppercase">链路质量</div>
                                <div className={`text-xl font-mono font-bold ${telemetry.linkStats.linkQuality > 80 ? 'text-emerald-400' : 'text-yellow-400'}`}>
                                    {Math.round(telemetry.linkStats.linkQuality)}%
                                </div>
                            </div>
                        </div>
                        
                        {/* Signal Bar Visual */}
                        <div className="mt-4 flex gap-1 h-8 items-end">
                            {Array.from({length: 20}).map((_, i) => (
                                <div 
                                    key={i} 
                                    className={`flex-1 rounded-sm transition-all duration-300 ${
                                        (telemetry.linkStats.linkQuality / 5) > i 
                                        ? (i < 6 ? 'bg-red-500' : i < 12 ? 'bg-yellow-500' : 'bg-emerald-500') 
                                        : 'bg-slate-800'
                                    }`}
                                    style={{ height: `${20 + Math.random() * 80}%` }} // Subtle animation effect
                                ></div>
                            ))}
                        </div>
                    </div>

                    {/* Throughput Stats */}
                    <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="text-[10px] text-slate-500 uppercase mb-1 flex items-center gap-1"><ArrowUp className="w-3 h-3"/> 上行速率 (Uplink)</div>
                            <div className="text-lg font-mono font-bold text-cyan-400">{telemetry.linkStats.uplinkRate.toFixed(1)} <span className="text-xs text-slate-500">KB/s</span></div>
                        </div>
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="text-[10px] text-slate-500 uppercase mb-1 flex items-center gap-1"><ArrowDown className="w-3 h-3"/> 下行速率 (Downlink)</div>
                            <div className="text-lg font-mono font-bold text-emerald-400">{telemetry.linkStats.downlinkRate.toFixed(1)} <span className="text-xs text-slate-500">KB/s</span></div>
                        </div>
                    </div>

                    {/* Real-time Chart */}
                    <div className="flex-1 min-h-[150px] bg-slate-800/30 border border-slate-700 rounded-xl p-3 flex flex-col mb-4">
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-2 flex items-center gap-2">
                            <Activity className="w-3 h-3" /> 带宽监控 (BANDWIDTH)
                        </div>
                        <div className="flex-1 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={linkHistory}>
                                    <defs>
                                        <linearGradient id="colorUp" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                                        </linearGradient>
                                        <linearGradient id="colorDown" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                    <XAxis dataKey="timestamp" hide />
                                    <YAxis hide domain={['auto', 'auto']} />
                                    <RechartsTooltip 
                                        contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#334155', fontSize: '10px' }}
                                        labelFormatter={() => ''}
                                    />
                                    <Area type="monotone" dataKey="up" stroke="#22d3ee" fill="url(#colorUp)" strokeWidth={2} isAnimationActive={false} />
                                    <Area type="monotone" dataKey="down" stroke="#10b981" fill="url(#colorDown)" strokeWidth={2} isAnimationActive={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Technical Details */}
                    <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-3">
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase mb-2 border-b border-slate-800 pb-1">链路参数 (LINK PARAMS)</h4>
                        <div className="space-y-2">
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-400">协议 (PROTOCOL)</span>
                                <span className="font-mono text-white">StarFlash MLE</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-400">频段 (FREQUENCY)</span>
                                <span className="font-mono text-white">5.8 GHz</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-400">信噪比 (SNR)</span>
                                <span className="font-mono text-white">{telemetry.linkStats.snr.toFixed(1)} dB</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-400">丢包率 (LOSS)</span>
                                <span className={`font-mono ${telemetry.linkStats.packetLoss > 1 ? 'text-red-400' : 'text-emerald-400'}`}>
                                    {telemetry.linkStats.packetLoss.toFixed(2)}%
                                </span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-400">延迟 (LATENCY)</span>
                                <span className="font-mono text-white">{(telemetry.linkStats.latencyMicroseconds / 1000).toFixed(1)} ms</span>
                            </div>
                        </div>
                    </div>

                </div>
            )}

            {/* MAVLINK TAB */}
            {activeTab === 'MAVLINK' && (
                <div className="flex h-full animate-in fade-in slide-in-from-right-4 overflow-hidden">
                    {/* ... list view ... */}
                    <div className="flex-1 flex flex-col border-r border-slate-800">
                        <div className="p-3 bg-slate-800/30 border-b border-slate-800 flex justify-between items-center text-[10px] font-mono">
                            {/* ... stats ... */}
                            <div className="flex gap-4">
                                <div><span className="text-slate-500 block">TOTAL PACKETS</span><span className="text-white font-bold text-xs">{commandLog.length + 1420}</span></div>
                                <div><span className="text-slate-500 block">DATA RATE</span><span className="text-emerald-400 font-bold text-xs">{(Math.random() * 5 + 10).toFixed(1)} Hz</span></div>
                            </div>
                        </div>
                        {/* ... toolbar ... */}
                        <div className="p-2 border-b border-slate-800 bg-slate-900/50 flex gap-2 items-center">
                            <div className="relative flex-1">
                                <Search className="w-3 h-3 absolute left-2 top-2 text-slate-500" />
                                <input className="w-full bg-slate-800 border border-slate-700 rounded pl-7 pr-2 py-1 text-xs text-white focus:border-cyan-500 outline-none" placeholder="Filter MSG_ID or Name..." value={mavFilter} onChange={e => setMavFilter(e.target.value)} />
                            </div>
                            <button onClick={() => setShowTx(!showTx)} className={`px-2 py-1 rounded text-[10px] font-bold border flex items-center gap-1 transition-colors ${showTx ? 'bg-cyan-900/30 border-cyan-500/50 text-cyan-400' : 'bg-slate-800 border-slate-700 text-slate-500'}`}><ArrowUp className="w-3 h-3" /> TX</button>
                            <button onClick={() => setShowRx(!showRx)} className={`px-2 py-1 rounded text-[10px] font-bold border flex items-center gap-1 transition-colors ${showRx ? 'bg-emerald-900/30 border-emerald-500/50 text-emerald-400' : 'bg-slate-800 border-slate-700 text-slate-500'}`}><ArrowDown className="w-3 h-3" /> RX</button>
                        </div>
                        {/* ... table ... */}
                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                            {commandLog.filter(log => {
                                if (log.direction === 'TX' && !showTx) return false;
                                if (log.direction === 'RX' && !showRx) return false;
                                const details = getMavDetails(log.message, log.direction);
                                if (mavFilter && !details.msgName.includes(mavFilter.toUpperCase()) && !details.msgId.toString().includes(mavFilter)) return false;
                                return true;
                            }).map((log, i) => {
                                const details = getMavDetails(log.message, log.direction);
                                return (
                                    <div key={log.id} onClick={() => setSelectedPacket(log)} className={`flex items-center p-2 border-b border-slate-800/50 cursor-pointer hover:bg-slate-800 text-xs font-mono transition-colors ${selectedPacket?.id === log.id ? 'bg-slate-800/80 border-l-2 border-l-cyan-400' : 'border-l-2 border-l-transparent'}`}>
                                        <div className="w-16 text-slate-500 text-[10px]">{new Date(log.timestamp).toLocaleTimeString([], {hour12:false, minute:'2-digit', second:'2-digit'})}</div>
                                        <div className="w-8 text-center">{log.direction === 'TX' ? <ArrowUp className="w-3 h-3 text-cyan-500 mx-auto"/> : <ArrowDown className="w-3 h-3 text-emerald-500 mx-auto"/>}</div>
                                        <div className="w-10 text-center text-slate-400">#{details.msgId}</div>
                                        <div className="flex-1 truncate pl-2"><span className={`font-bold mr-2 ${log.direction === 'TX' ? 'text-cyan-200' : 'text-emerald-200'}`}>{details.msgName}</span><span className="text-slate-600 text-[10px]">{log.message}</span></div>
                                    </div>
                                );
                            }).reverse()}
                        </div>
                    </div>
                    {/* ... detail panel ... */}
                    <div className="w-72 bg-slate-900/50 p-0 flex flex-col border-l border-slate-800 overflow-y-auto">
                        <div className="p-3 border-b border-slate-800 bg-slate-900">
                            <h4 className="text-xs font-bold text-slate-300 uppercase flex items-center gap-2"><Hash className="w-3 h-3 text-cyan-500" /> Packet Inspector</h4>
                        </div>
                        {selectedPacket ? (
                            <div className="p-4 space-y-4">
                                {(() => {
                                    const details = getMavDetails(selectedPacket.message, selectedPacket.direction);
                                    return (
                                        <>
                                            <div className="space-y-2">
                                                <div className="flex justify-between items-center text-xs"><span className="text-slate-500">MSG ID</span><span className="font-mono text-cyan-400 font-bold">{details.msgId} ({details.msgName})</span></div>
                                                <div className="flex justify-between items-center text-xs"><span className="text-slate-500">SYSTEM ID</span><span className="font-mono text-white">{details.sysId}</span></div>
                                                <div className="flex justify-between items-center text-xs"><span className="text-slate-500">COMP ID</span><span className="font-mono text-white">{details.compId}</span></div>
                                            </div>
                                            <div className="h-px bg-slate-800"></div>
                                            <div>
                                                <div className="text-[10px] font-bold text-slate-500 uppercase mb-2">Payload (Raw Bytes)</div>
                                                <div className="bg-black border border-slate-700 rounded p-2 font-mono text-[10px] text-emerald-500 break-all leading-relaxed">{generateHexDump(details.msgId, selectedPacket.message)}</div>
                                            </div>
                                        </>
                                    );
                                })()}
                            </div>
                        ) : (
                            <div className="flex-1 flex items-center justify-center p-4 text-center"><div className="text-slate-600 text-xs">Select a packet...</div></div>
                        )}
                    </div>
                </div>
            )}

            {/* FUSION TAB - REPAIRED AND IMPLEMENTED */}
            {activeTab === 'FUSION' && (
                <div className="p-4 overflow-y-auto animate-in fade-in slide-in-from-right-4">
                     {/* EKF Status Overview */}
                     <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 mb-4 flex items-center justify-between">
                         <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                            <Network className="w-4 h-4 text-emerald-400" /> 状态估计 (EKF2)
                         </h3>
                         <div className={`px-2 py-0.5 rounded text-[10px] font-bold border ${telemetry.ekfVariance.att > 0.5 ? 'bg-red-900/30 text-red-400 border-red-500' : 'bg-emerald-900/30 text-emerald-400 border-emerald-500'}`}>
                             {telemetry.ekfVariance.att > 0.5 ? '发散 (DIVERGED)' : '收敛 (CONVERGED)'}
                         </div>
                     </div>

                     {/* RAW SENSOR DATA */}
                     <div className="space-y-4">
                         <div className="flex items-center gap-2 mb-2">
                             <div className="h-px bg-slate-800 flex-1"></div>
                             <span className="text-[10px] font-bold text-slate-500 uppercase">IMU & MAG RAW DATA</span>
                             <div className="h-px bg-slate-800 flex-1"></div>
                         </div>
                         
                         <AxisData label="ACCELEROMETER" x={telemetry.sensors.accel.x} y={telemetry.sensors.accel.y} z={telemetry.sensors.accel.z} unit="m/s²" />
                         <AxisData label="GYROSCOPE" x={telemetry.sensors.gyro.x} y={telemetry.sensors.gyro.y} z={telemetry.sensors.gyro.z} unit="rad/s" />
                         <AxisData label="MAGNETOMETER" x={telemetry.sensors.mag.x} y={telemetry.sensors.mag.y} z={telemetry.sensors.mag.z} unit="gauss" />
                     </div>

                     {/* EKF VARIANCES */}
                     <div className="mt-6">
                         <div className="flex items-center gap-2 mb-3">
                             <div className="h-px bg-slate-800 flex-1"></div>
                             <span className="text-[10px] font-bold text-slate-500 uppercase">EKF VARIANCES (Confidence)</span>
                             <div className="h-px bg-slate-800 flex-1"></div>
                         </div>
                         
                         <div className="bg-slate-900/50 p-3 rounded border border-slate-700/50 space-y-3">
                             {[
                                 { label: 'Position', val: telemetry.ekfVariance.pos, max: 0.5, color: 'emerald' },
                                 { label: 'Velocity', val: telemetry.ekfVariance.vel, max: 0.5, color: 'cyan' },
                                 { label: 'Attitude', val: telemetry.ekfVariance.att, max: 0.2, color: 'purple' },
                                 { label: 'Mag Hdg', val: telemetry.ekfVariance.mag, max: 0.5, color: 'amber' },
                             ].map((item) => (
                                 <div key={item.label}>
                                     <div className="flex justify-between text-[10px] mb-1">
                                         <span className="text-slate-400">{item.label}</span>
                                         <span className={`font-mono text-${item.color}-400`}>{item.val.toFixed(4)}</span>
                                     </div>
                                     <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                         <div 
                                            className={`h-full bg-${item.color}-500 transition-all duration-300`} 
                                            style={{ width: `${Math.min(100, (item.val / item.max) * 100)}%` }}
                                         ></div>
                                     </div>
                                 </div>
                             ))}
                         </div>
                     </div>

                     {/* BIAS & VIBRATION */}
                     <div className="grid grid-cols-2 gap-3 mt-4">
                         <div className="bg-slate-800/30 border border-slate-700 rounded p-2">
                             <div className="text-[9px] text-slate-500 uppercase mb-1">Vibration (RMS)</div>
                             <div className={`text-sm font-mono font-bold ${telemetry.sensors.vibration > 1.5 ? 'text-red-400' : 'text-slate-200'}`}>
                                 {telemetry.sensors.vibration.toFixed(2)} G
                             </div>
                         </div>
                         <div className="bg-slate-800/30 border border-slate-700 rounded p-2">
                             <div className="text-[9px] text-slate-500 uppercase mb-1">Innovation</div>
                             <div className="text-sm font-mono font-bold text-slate-200">
                                 {telemetry.ekfState?.innovation.toFixed(3) || '0.000'}
                             </div>
                         </div>
                         <div className="bg-slate-800/30 border border-slate-700 rounded p-2 col-span-2">
                             <div className="flex justify-between items-center mb-1">
                                 <div className="text-[9px] text-slate-500 uppercase">Estimated Bias (Accel Z)</div>
                                 <div className="text-[9px] font-mono text-slate-400">OFFSET</div>
                             </div>
                             <div className="text-xs font-mono font-bold text-cyan-400">
                                 {telemetry.ekfState?.biasAccel.z.toFixed(4) || '0.0000'} m/s²
                             </div>
                         </div>
                     </div>
                </div>
            )}

            {activeTab === 'PAYLOAD' && (
                <div className="p-4 flex flex-col h-full animate-in fade-in slide-in-from-right-4">
                    <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3 mb-4">
                         <div className="flex justify-between items-center mb-2">
                             <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                                <Aperture className="w-4 h-4" /> 任务载荷 (PAYLOAD)
                             </h3>
                         </div>
                    </div>

                    <div className="space-y-4">
                        {/* Gimbal Control Section */}
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="text-[10px] font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                <Compass className="w-3 h-3" /> 云台姿态 (GIMBAL)
                            </div>
                            
                            {/* Pitch */}
                            <div className="mb-3">
                                <div className="flex justify-between text-[10px] mb-1">
                                    <span className="text-slate-500">俯仰 (PITCH)</span>
                                    <span className="font-mono text-cyan-400">{telemetry.payload.gimbalPitch.toFixed(0)}°</span>
                                </div>
                                <input 
                                    type="range" min="-90" max="30" 
                                    value={telemetry.payload.gimbalPitch} 
                                    onChange={(e) => droneSdk.updatePayload(undefined, { gimbalPitch: parseFloat(e.target.value) })}
                                    className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                                />
                            </div>

                            {/* Yaw */}
                            <div>
                                <div className="flex justify-between text-[10px] mb-1">
                                    <span className="text-slate-500">航向 (YAW)</span>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-cyan-400">{telemetry.payload.gimbalYaw.toFixed(0)}°</span>
                                        <button onClick={() => droneSdk.updatePayload(undefined, { gimbalYaw: 0 })} className="text-[9px] bg-slate-700 px-1 rounded text-white hover:bg-slate-600">CTR</button>
                                    </div>
                                </div>
                                <input 
                                    type="range" min="-180" max="180" 
                                    value={telemetry.payload.gimbalYaw} 
                                    onChange={(e) => droneSdk.updatePayload(undefined, { gimbalYaw: parseFloat(e.target.value) })}
                                    className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                                />
                            </div>
                        </div>

                        {/* Camera Optics */}
                        <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3">
                            <div className="text-[10px] font-bold text-slate-400 uppercase mb-3 flex items-center gap-2">
                                <Camera className="w-3 h-3" /> 光学系统 (OPTICS)
                            </div>

                            {/* Zoom */}
                            <div className="mb-3">
                                <div className="flex justify-between text-[10px] mb-1">
                                    <span className="text-slate-500">变焦 (ZOOM)</span>
                                    <span className="font-mono text-emerald-400">{telemetry.payload.zoomLevel.toFixed(1)}x</span>
                                </div>
                                <input 
                                    type="range" min="1" max="10" step="0.1"
                                    value={telemetry.payload.zoomLevel} 
                                    onChange={(e) => droneSdk.updatePayload(undefined, { zoomLevel: parseFloat(e.target.value) })}
                                    className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                />
                            </div>

                            {/* Modes */}
                            <div className="grid grid-cols-2 gap-2">
                                {/* Sensor Mode */}
                                <div className="bg-slate-900/50 p-2 rounded">
                                    <div className="text-[9px] text-slate-500 mb-1">传感器模式</div>
                                    <select 
                                        value={telemetry.payload.sensorMode}
                                        onChange={(e) => droneSdk.updatePayload(undefined, { sensorMode: e.target.value as any })}
                                        className="w-full bg-slate-800 text-xs text-white border border-slate-700 rounded px-1 py-1 outline-none"
                                    >
                                        <option value="STD">可见光 (RGB)</option>
                                        <option value="NVG">夜视 (NVG)</option>
                                        <option value="THERMAL">红外热像 (IR)</option>
                                    </select>
                                </div>
                                
                                {/* Camera Mode */}
                                <div className="bg-slate-900/50 p-2 rounded">
                                    <div className="text-[9px] text-slate-500 mb-1">工作模式</div>
                                    <div className="flex gap-1">
                                        <button onClick={() => droneSdk.updatePayload(undefined, { triggerMode: TriggerMode.MANUAL })} className={`flex-1 py-1 rounded text-[9px] ${telemetry.payload.triggerMode === TriggerMode.MANUAL ? 'bg-cyan-600 text-white' : 'bg-slate-700 text-slate-400'}`}>单拍</button>
                                        <button onClick={() => droneSdk.updatePayload(undefined, { triggerMode: TriggerMode.INTERVAL })} className={`flex-1 py-1 rounded text-[9px] ${telemetry.payload.triggerMode === TriggerMode.INTERVAL ? 'bg-cyan-600 text-white' : 'bg-slate-700 text-slate-400'}`}>连拍</button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Storage Info */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-2 flex flex-col gap-2">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <ImageIcon className="w-3 h-3 text-purple-400" />
                                        <span className="text-[9px] text-slate-400">照片</span>
                                    </div>
                                    <span className="text-xs font-mono text-white">{telemetry.payload.photoCount}</span>
                                </div>
                                <button 
                                    onClick={() => setShowGallery(true)}
                                    className="w-full py-1 bg-slate-700 hover:bg-slate-600 rounded text-[9px] text-slate-300 transition-colors flex items-center justify-center gap-1"
                                >
                                    <GridIcon className="w-3 h-3" /> 查看图库 (Gallery)
                                </button>
                            </div>
                            <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-2 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <HardDrive className="w-3 h-3 text-yellow-400" />
                                    <span className="text-[9px] text-slate-400">存储</span>
                                </div>
                                <span className="text-xs font-mono text-white">{telemetry.payload.storageUsed.toFixed(1)}GB</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'PID' && (
                <div className="p-4 overflow-y-auto animate-in fade-in slide-in-from-right-4 relative">
                    {/* Header */}
                    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 mb-4 flex items-center justify-between">
                        <h3 className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                            <Sliders className="w-4 h-4" /> 串联 PID 控制 (CASCADE PID)
                        </h3>
                        <button 
                            onClick={handleWritePid}
                            disabled={isWritingPid || config?.flightAlgorithm === 'AI_ADAPTIVE'}
                            className={`text-[10px] border px-2 py-1 rounded transition-colors flex items-center gap-2 ${
                                isWritingPid || config?.flightAlgorithm === 'AI_ADAPTIVE'
                                ? 'bg-slate-800 border-slate-600 text-slate-500 cursor-not-allowed' 
                                : 'bg-cyan-900/30 text-cyan-400 border-cyan-500/30 hover:bg-cyan-900/50'
                            }`}
                        >
                            {isWritingPid ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                            {isWritingPid ? 'WRITING...' : '写入固件 (WRITE)'}
                        </button>
                    </div>

                    {/* AI Override Overlay */}
                    {config?.flightAlgorithm === 'AI_ADAPTIVE' && (
                        <div className="absolute inset-0 z-10 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 animate-in fade-in duration-500">
                            <div className="w-20 h-20 rounded-full bg-purple-900/30 border-2 border-purple-500/50 flex items-center justify-center mb-4 relative">
                                <Brain className="w-10 h-10 text-purple-400 animate-pulse" />
                                <div className="absolute inset-0 border-2 border-purple-500/30 rounded-full animate-ping"></div>
                            </div>
                            <h3 className="text-lg font-black text-white mb-2">Neural Adaptive Control Active</h3>
                            <p className="text-sm text-slate-400 mb-6 max-w-xs">
                                Manual PID tuning is disabled. The AI neural controller is dynamically adjusting gains in real-time based on flight conditions.
                            </p>
                            <div className="flex items-center gap-2 text-xs font-mono text-purple-300 bg-purple-900/20 px-3 py-1.5 rounded border border-purple-500/30">
                                <Lock className="w-3 h-3" /> CONTROLLER LOCKED
                            </div>
                        </div>
                    )}

                    {/* Cascade Visualization */}
                    <div className="flex justify-between items-center mb-4 px-2 text-[9px] font-mono text-slate-500 opacity-70">
                        <div className="flex flex-col items-center gap-1"><span>POS</span><div className="w-1 h-3 bg-slate-700"></div></div>
                        <ArrowRight className="w-3 h-3 text-slate-600" />
                        <div className="flex flex-col items-center gap-1"><span>VEL</span><div className="w-1 h-3 bg-slate-700"></div></div>
                        <ArrowRight className="w-3 h-3 text-slate-600" />
                        <div className="flex flex-col items-center gap-1"><span>ATT</span><div className="w-1 h-3 bg-slate-700"></div></div>
                        <ArrowRight className="w-3 h-3 text-slate-600" />
                        <div className="flex flex-col items-center gap-1"><span>RATE</span><div className="w-1 h-3 bg-slate-700"></div></div>
                        <ArrowRight className="w-3 h-3 text-slate-600" />
                        <div className="flex flex-col items-center gap-1"><span>MIX</span><div className="w-1 h-3 bg-slate-700"></div></div>
                    </div>

                    {/* Motor Outputs Visualization */}
                    <div className="bg-slate-800/30 border border-slate-700 rounded-lg p-3 mb-4">
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase mb-2">电机输出混控 (MOTOR MIXING)</h4>
                        <div className="grid grid-cols-2 gap-3">
                            {telemetry.motorOutputs.map((pwm, i) => (
                                <div key={i} className="flex flex-col gap-1">
                                    <div className="flex justify-between text-[9px] font-mono">
                                        <span className="text-slate-400">M{i+1}</span>
                                        <span className="text-cyan-400">{pwm.toFixed(0)}us</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                                        <div className="h-full bg-gradient-to-r from-cyan-600 to-cyan-400" style={{ width: `${((pwm - 1000) / 1000) * 100}%` }}></div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {(Object.keys(pidParams) as Array<keyof typeof pidParams>).map(axis => (
                        <div key={axis} className="bg-slate-800/30 border border-slate-700 rounded-lg p-3 mb-2">
                             <div className="text-[10px] font-bold text-slate-400 uppercase mb-2">{axis} LOOP</div>
                             <div className="space-y-2">
                                 {(['p', 'i', 'd'] as const).map(term => (
                                     <div key={term} className="flex items-center gap-2">
                                         <span className="text-[10px] font-mono w-4 uppercase text-slate-500">{term}</span>
                                         <input 
                                             type="range" 
                                             min="0" max={term === 'd' ? 0.1 : 0.5} step="0.001"
                                             value={pidParams[axis][term]}
                                             onChange={(e) => handlePidChange(axis, term, parseFloat(e.target.value))}
                                             className="flex-1 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                                         />
                                         <span className="text-[10px] font-mono w-10 text-right text-slate-300">{pidParams[axis][term].toFixed(3)}</span>
                                     </div>
                                 ))}
                             </div>
                        </div>
                    ))}
                </div>
            )}

            {/* AI PILOT TAB - Reusing AI Chat and Radar */}
            {activeTab === 'AI_PILOT' && (
                <div className="flex flex-col h-full overflow-hidden animate-in fade-in slide-in-from-right-4">
                    {/* ... Header ... */}
                    <div className="p-3 bg-indigo-900/20 border-b border-indigo-500/30 flex justify-between items-center shrink-0">
                        <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-indigo-400" />
                            <span className="text-xs font-bold text-indigo-100 uppercase">SkyGuardian Commander AI</span>
                        </div>
                        <div className="flex items-center gap-2">
                             <button onClick={handleOptimizeSchedule} disabled={isThinking} className="flex items-center gap-1 px-2 py-1 bg-indigo-600 hover:bg-indigo-500 rounded text-[10px] text-white font-bold transition-colors">
                                 <Workflow className="w-3 h-3" /> 智能调度
                             </button>
                        </div>
                    </div>
                    {/* ... Radar ... */}
                    <div className="bg-slate-950 p-4 border-b border-slate-800 shrink-0">
                        {/* ... radar content ... */}
                        <div className="flex gap-4">
                            <div className="w-32 h-32 relative">
                                <ResponsiveContainer width="100%" height="100%">
                                    <RadarChart cx="50%" cy="50%" outerRadius="70%" data={decisionFactors}>
                                        <PolarGrid stroke="#334155" strokeWidth={0.5} />
                                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 8 }} />
                                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                                        <Radar name="Status" dataKey="A" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.3} />
                                    </RadarChart>
                                </ResponsiveContainer>
                            </div>
                            
                            {/* NEW: Live Decision Log with Context */}
                            <div className="flex-1 bg-slate-900/50 rounded border border-slate-800 p-2 overflow-y-auto h-32 custom-scrollbar">
                                <div className="text-[10px] font-bold text-slate-500 uppercase mb-2 sticky top-0 bg-slate-900/90 pb-1 border-b border-slate-700">DECISION HISTORY</div>
                                {decisionLog.map((entry, i) => (
                                    <div key={i} className="mb-1 text-[9px] font-mono border-b border-slate-800/50 pb-1">
                                        <div className="flex justify-between text-slate-500">
                                            <span>{entry.time.toLocaleTimeString()}</span>
                                            <span className={entry.val === 'IDLE' ? 'text-slate-400' : entry.val === 'OBSTACLE_AVOIDANCE' ? 'text-red-400' : 'text-cyan-400'}>{entry.val}</span>
                                        </div>
                                        {entry.reason && (
                                            <div className="text-slate-300 pl-2 border-l border-slate-700 mt-0.5">
                                                {'>'} {entry.reason}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                    {/* ... chat area ... */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                        {messages.map((msg) => (
                            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] rounded-lg p-3 text-xs leading-relaxed ${msg.role === 'user' ? 'bg-slate-700 text-slate-100 rounded-br-none' : 'bg-indigo-900/40 border border-indigo-500/30 text-indigo-100 rounded-bl-none shadow-[0_0_15px_rgba(99,102,241,0.1)]'}`}>
                                    <div className="font-bold mb-1 opacity-50 text-[10px] uppercase flex items-center gap-1">
                                        {msg.role === 'user' ? 'OPERATOR' : <><Bot className="w-3 h-3"/> COMMANDER AI</>}
                                    </div>
                                    <div className="whitespace-pre-wrap font-mono">{msg.text}</div>
                                </div>
                            </div>
                        ))}
                        <div ref={chatEndRef} />
                    </div>
                    {/* ... input area ... */}
                    <div className="p-3 border-t border-slate-800 bg-slate-900/50">
                        <div className="relative">
                            <input 
                                type="text" 
                                value={input} 
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                                placeholder="输入自然语言指令 (Ask Commander AI)..." 
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 pl-3 pr-10 text-xs text-white focus:border-indigo-500 outline-none"
                                disabled={isThinking}
                            />
                            <button 
                                onClick={handleSend} 
                                disabled={!input.trim() || isThinking}
                                className="absolute right-1.5 top-1.5 p-1 bg-indigo-600 hover:bg-indigo-500 rounded text-white disabled:opacity-50 disabled:bg-slate-700"
                            >
                                {isThinking ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    </div>
  );
};
