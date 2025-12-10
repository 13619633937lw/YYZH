





import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Rocket, ChevronsDown, Play, Square, X, PenTool, Eraser, Sparkles, Settings, Trash2, 
  UploadCloud, Radio, Plus, LayoutGrid, Loader2, AlertCircle, Activity, Power, Gauge, Brain
} from 'lucide-react';

import { Header } from './components/Header';
import { TelemetryPanel } from './components/TelemetryPanel';
import { FlightMap } from './components/FlightMap';
import { SystemHealthPanel } from './components/SystemHealth';
import { VideoFeed } from './components/VideoFeed';
import { DashboardView } from './components/DashboardView'; 
import { SettingsDialog } from './components/SettingsDialog';
import { PreflightChecklist } from './components/PreflightChecklist';
import { FirmwareManager, MOCK_FIRMWARE } from './components/FirmwareManager';
import { RosNetwork } from './components/RosNetwork';
import { SwarmManager } from './components/SwarmManager';
import { SimulationControl } from './components/SimulationControl';
import { AiMappingPanel } from './components/AiMappingPanel';
import { ConnectionManager } from './components/ConnectionManager';
import { ConfirmationDialog } from './components/ConfirmationDialog';
import { ToastNotification, ToastType } from './components/ToastNotification';
import { ConnectionControl } from './components/ConnectionControl';
import { UavConfigDialog } from './components/UavConfigDialog';
import { RcMonitorDialog } from './components/RcMonitorDialog';
import { RtkConfigDialog } from './components/RtkConfigDialog';
import { ReplayControl } from './components/ReplayControl';

import { 
  Drone, SwarmFormation, SwarmConfig, SwarmTask, ConnectionStatus, FlightMode, 
  FirmwareComponent, SimEnvironment, MappingSession, MappingStatus, DroneSettings, 
  FlightControlAlgorithm, EstimatorType, Px4Parameter, InspectionStrategy, 
  AlgorithmConfig, CommandLogEntry, TelemetryData, AlertLevel, Waypoint, 
  Obstacle, PayloadData, NoFlyZone, TriggerMode, GimbalMode, SystemHealth,
  ObstacleAvoidanceAlgorithm, UavConfiguration, UavType, EnergySource, RtkConfig,
  ReplaySession, ReplayEvent
} from './types';

import { CoordinateService } from './services/coordinateService';
import { StorageService } from './services/storageService';
import { droneSdk } from './services/droneSdk';
import { playBeep, playSuccessSound, playErrorSound, speak } from './services/audioService';
import { generateInspectionRoute } from './services/geminiService';

// --- CONSTANTS & INITIAL STATE HELPERS ---

const SWARM_SIZE_DEFAULT = 5;

const INITIAL_HEALTH: SystemHealth = {
  px4: 'OK',
  ros2: 'OK',
  openHarmony: 'OK',
  imu: 'CALIBRATED',
  bds: 'LOCKED',
  latency: 15,
  geofenceStatus: 'ACTIVE',
  nfzStatus: 'CLEAR',
  failsafeStatus: 'standby',
  starFlashStatus: 'CONNECTED',
  sensorStatus: {
      imuPrimary: 'OK',
      imuBackup: 'OK',
      mag: 'OK',
      baro: 'OK',
      bds: 'OK',
      lidar: 'OK',
      opticalFlow: 'OK',
      radar: 'OK'
  }
};

const DEFAULT_PID = { p: 1.0, i: 0.0, d: 0.0 };

const DEFAULT_UAV_CONFIG: UavConfiguration = {
    type: UavType.QUADCOPTER,
    frameClass: 'STANDARD',
    massEmpty: 1.5,
    massPayload: 0.5,
    energySource: EnergySource.BATTERY,
    batteryCapacity: 5000, 
    batteryVoltage: 22.2,
    dischargeRate: 25, 
    chargeEfficiency: 0.9,
    maxSpeed: 15,
    maxTilt: 35,
    dragCoefficient: 0.1,
    flightAlgorithm: 'PID',
    pidGains: {
        roll: { ...DEFAULT_PID, p: 6.0, d: 0.2 },
        pitch: { ...DEFAULT_PID, p: 6.0, d: 0.2 },
        yaw: { ...DEFAULT_PID, p: 2.8, i: 0.1 },
        vertical: { ...DEFAULT_PID, p: 3.0, i: 0.1 },
        posX: { ...DEFAULT_PID, p: 1.0 },
        posY: { ...DEFAULT_PID, p: 1.0 },
        posZ: { ...DEFAULT_PID, p: 1.0 },
        velX: { ...DEFAULT_PID, p: 2.0, i: 0.1 },
        velY: { ...DEFAULT_PID, p: 2.0, i: 0.1 },
        velZ: { ...DEFAULT_PID, p: 4.0, i: 0.2 }
    }
};

const DEFAULT_SIM_ENV: SimEnvironment = {
    windSpeed: 2.0,
    windDirection: 90,
    timeOfDay: 14.5,
    physicsSpeed: 1,
    gpsGlitch: false,
    magInterference: false,
    lidarFailure: false,
    useRealSensors: false,
    infiniteBattery: false
};

const BATTERY_THRESHOLDS = {
    minBatteryRTL: 25,
    criticalBatteryLand: 15
};

const NO_FLY_ZONES: NoFlyZone[] = [
    { id: 1, x: 20, y: 80, radius: 15, label: 'Military Zone', level: 'PROHIBITED' },
    { id: 2, x: 80, y: 20, radius: 10, label: 'Power Plant', level: 'RESTRICTED' }
];

const OBSTACLES: Obstacle[] = [
    { id: 1, x: 45, y: 45, radius: 5, height: 40, type: 'BUILDING' },
    { id: 2, x: 60, y: 60, radius: 3, height: 60, type: 'TOWER' },
    { id: 3, x: 30, y: 70, radius: 4, height: 20, type: 'TREE' }
];

const PRESET_STRATEGIES: InspectionStrategy[] = [
    {
        id: 'area_fast',
        name: 'Rapid Area Scan',
        targetType: 'AREA',
        description: 'High-speed grid coverage for quick mapping.',
        modules: [{id: 'scan_basic', name: 'Scanline', description: '', promptFragment: ''}]
    },
    {
        id: 'facade_buffer',
        name: 'Facade Detailed',
        targetType: 'FACADE',
        description: 'Vertical scan with safety buffer.',
        modules: [{id: 'wall_zigzag', name: 'ZigZag', description: '', promptFragment: ''}]
    },
    {
        id: 'orbit_dome',
        name: 'POI Dome Orbit',
        targetType: 'ORBIT',
        description: 'Multi-tiered orbit for 3D reconstruction.',
        modules: [{id: 'orbit_helix', name: 'Helix', description: '', promptFragment: ''}]
    },
    {
        id: 'facade_detail',
        name: 'Structure Detail',
        targetType: 'FACADE',
        description: 'High precision close-up inspection for cracks/defects.',
        modules: [{id: 'wall_zigzag', name: 'Dense ZigZag', description: '', promptFragment: ''}]
    },
    {
        id: 'orbit_multi',
        name: 'Multi-Tier Orbit',
        targetType: 'ORBIT',
        description: '3-Layer orbit at different altitudes for full coverage.',
        modules: [{id: 'orbit_cyl', name: 'Multi-Orbit', description: '', promptFragment: ''}]
    },
    {
        id: 'structure_3d',
        name: 'Structure 3D Scan',
        targetType: 'ORBIT',
        description: 'Oriented photogrammetry scan with center-facing gimbal.',
        modules: [{id: 'orbit_focus', name: 'Focused Orbit', description: '', promptFragment: ''}]
    },
    {
        id: 'high_rise_complex',
        name: 'High-Rise Complex',
        targetType: 'FACADE',
        description: 'Comprehensive inspection for complex building structures with buffer zones.',
        modules: [
            {id: 'buffer_zone', name: 'Safety Buffer', description: '', promptFragment: ''},
            {id: 'wall_zigzag', name: 'Facade Scan', description: '', promptFragment: ''},
            {id: 'perim_trace', name: 'Perimeter Trace', description: '', promptFragment: ''}
        ]
    }
];

const createInitialTelemetry = (id: string, latOffset = 0, lonOffset = 0): TelemetryData => ({
  timestamp: Date.now(),
  altitude: 0,
  speed: 0,
  heading: 0,
  battery: 100,
  voltage: 25.2,
  current: 0,
  remainingTime: 1800,
  estimatedRange: 5000,
  beidouCount: 18,
  rtkStatus: 'FIXED',
  roll: 0,
  pitch: 0,
  yaw: 0,
  distanceToHome: 0,
  latitude: 40.057030 + latOffset,
  longitude: 116.294615 + lonOffset,
  throttle: 0,
  motorOutputs: [1000, 1000, 1000, 1000],
  velocity: { x: 0, y: 0, z: 0 },
  sensors: {
      accel: { x: 0, y: 0, z: -9.8 },
      gyro: { x: 0, y: 0, z: 0 },
      mag: { x: 30, y: 0, z: 40 },
      baro: { pressure: 1013, altitude: 0, temp: 25 },
      airspeed: 0,
      vibration: 0
  },
  ekfVariance: { pos: 0.05, vel: 0.02, att: 0.01, mag: 0.03 },
  ekfState: {
      biasAccel: { x: 0, y: 0, z: 0 },
      biasGyro: { x: 0, y: 0, z: 0 },
      innovation: 0.05,
      sinsDrift: 0.1
  },
  linkStats: {
      uplinkRate: 15,
      downlinkRate: 45,
      packetLoss: 0,
      rssi: -45,
      snr: 25,
      linkQuality: 100,
      starFlashMode: 'MLE',
      latencyMicroseconds: 250,
      connectedNodes: SWARM_SIZE_DEFAULT
  },
  payload: {
      gimbalPitch: 0,
      gimbalYaw: 0,
      zoomLevel: 1,
      gimbalMode: GimbalMode.FOLLOW,
      cameraState: 'IDLE',
      triggerMode: TriggerMode.MANUAL,
      storageUsed: 12.5,
      storageTotal: 128,
      photoCount: 142,
      videoDuration: 0,
      temperature: 42,
      sensorMode: 'STD',
      cameraInput: 'RGB',
      exposure: 0,
      exposureMode: 'AUTO',
      focus: 0.5,
      focusMode: 'AUTO'
  },
  rc: {
      channels: [1500, 1500, 1000, 1500, 1000, 1000, 1000, 1000],
      rssi: 99,
      voltage: 7.4,
      protocol: 'CRSF',
      isConnected: true
  },
  aiTargets: [],
  aiPath: [],
  windCompensation: { x: 0, y: 0, learning: 0.8 },
  aiDecision: 'IDLE'
});

// Interpolation helpers
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpAngle = (a: number, b: number, t: number) => {
    let diff = b - a;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    return a + diff * t;
};

export default function App() {
  const [showConnectionManager, setShowConnectionManager] = useState(true);
  const [operationMode, setOperationMode] = useState<'SIMULATION' | 'HARDWARE'>('SIMULATION');

  // Initialize Drones with Persistence Logic
  const [drones, setDrones] = useState<Drone[]>(() => {
      // Try to load persisted fleet first
      const savedFleet = StorageService.loadFleet();
      if (savedFleet && savedFleet.length > 0) {
          // Rehydrate with fresh telemetry but keep ID, Role, Config, Position
          return savedFleet.map(d => {
              // Ensure we have a valid ID and Position, fallback if corrupted
              const id = d.id || '01';
              const lat = 40.057030;
              const lon = 116.294615 + (parseInt(id) * 0.00005);
              const pos = d.position || CoordinateService.geoToPct(lat, lon);
              
              // Restore telemetry structure
              const telem = createInitialTelemetry(id);
              if (d.batteryLevel) telem.battery = d.batteryLevel; // Restore battery
              
              return {
                  id: id,
                  callsign: d.callsign || `UAV-${id}`,
                  role: d.role || 'FOLLOWER',
                  telemetry: telem,
                  health: { ...INITIAL_HEALTH },
                  position: pos,
                  config: d.config || DEFAULT_UAV_CONFIG
              } as Drone;
          });
      }

      // Default Initialization if no save found
      return Array.from({ length: SWARM_SIZE_DEFAULT }).map((_, i) => {
          const id = (i + 1).toString().padStart(2, '0');
          const offsetLat = 0;
          const offsetLon = (i * 0.00005); 
          return {
              id,
              callsign: `UAV-${id}`,
              role: i === 0 ? 'LEADER' : 'FOLLOWER',
              telemetry: createInitialTelemetry(id, offsetLat, offsetLon),
              health: { ...INITIAL_HEALTH },
              position: CoordinateService.geoToPct(40.057030 + offsetLat, 116.294615 + offsetLon),
              config: DEFAULT_UAV_CONFIG
          };
      });
  });

  const [selectedDroneId, setSelectedDroneId] = useState<string>('01');
  const [selectedTargetId, setSelectedTargetId] = useState<number | null>(null); 
  const [swarmFormation, setSwarmFormation] = useState<SwarmFormation>(SwarmFormation.V_SHAPE);
  const [swarmConfig, setSwarmConfig] = useState<SwarmConfig>({ formationSpacing: 30, customOffsets: {} }); 
  const [tasks, setTasks] = useState<SwarmTask[]>([
      {
          id: 'T2',
          type: 'PATROL',
          priority: 'MEDIUM',
          position: { x: 50, y: 50 },
          status: 'PENDING'
      }
  ]);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
  const [flightMode, setFlightMode] = useState<FlightMode>(FlightMode.MANUAL);
  
  // Updated mainView state to include DASHBOARD
  const [mainView, setMainView] = useState<'MAP' | 'VIDEO' | 'DASHBOARD'>('MAP');
  
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);

  const [showFirmware, setShowFirmware] = useState(false);
  const [firmwareComponents, setFirmwareComponents] = useState<FirmwareComponent[]>(MOCK_FIRMWARE);
  
  const hasFirmwareUpdate = useMemo(() => {
      return firmwareComponents.some(c => c.status === 'OUTDATED');
  }, [firmwareComponents]);

  const [showRosGraph, setShowRosGraph] = useState(false);
  const [showSwarmManager, setShowSwarmManager] = useState(false);
  const [showSimControl, setShowSimControl] = useState(false); 
  const [showMappingPanel, setShowMappingPanel] = useState(false); 
  const [showConnectionControl, setShowConnectionControl] = useState(false);
  const [showAddDroneDialog, setShowAddDroneDialog] = useState(false);
  const [showRcMonitor, setShowRcMonitor] = useState(false);
  const [showRtkConfig, setShowRtkConfig] = useState(false); 

  // REPLAY STATE
  const [replaySession, setReplaySession] = useState<ReplaySession | null>(null);
  const [isReplayMode, setIsReplayMode] = useState(false);
  const [replayTime, setReplayTime] = useState(0);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showPreflight, setShowPreflight] = useState(false);
  const [preflightContext, setPreflightContext] = useState<'MANUAL_TAKEOFF' | 'AUTO_MISSION' | 'MAPPING' | null>(null);

  const [confirmationAction, setConfirmationAction] = useState<{type: 'RTL' | 'KILL', title: string, msg: string} | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [logoSrc, setLogoSrc] = useState('logo.jpg');

  // Notification State
  const [toast, setToast] = useState<{ message: string, type: ToastType } | null>(null);

  const showToast = (message: string, type: ToastType) => {
      setToast({ message, type });
      if (type === 'success') playSuccessSound();
      if (type === 'error') playErrorSound();
  };

  const [mappingSession, setMappingSession] = useState<MappingSession>({
      status: MappingStatus.IDLE,
      startTime: 0,
      areaCovered: 0,
      photoCount: 0,
      grid: Array(50).fill(null).map(() => Array(50).fill(false)),
      currentGsd: 2.5,
      overlap: 80,
      sensorConfig: {
          enableLidar: true,
          enableRadar: false,
          perception: { confidence: 45, maxRange: 1200, speed: 50, roi: false, multiTarget: false },
          obs: { enabled: false, margin: 30 },
          isp: { brightness: 100, contrast: 100, saturation: 100, hue: 0, sharpness: 50, focus: 100 },
          gimbalAngle: -90
      },
      optimization: null
  });

  const [droneSettings, setDroneSettings] = useState<DroneSettings>({
    rthHeight: 100,
    maxHeight: 120,
    maxDistance: 2000,
    gainPitch: 100,
    gainRoll: 100,
    gainYaw: 100,
    gainVertical: 100,
    maxTiltAngle: 55, // Updated default for Sport+ mode
    flightBehavior: 'SPORT',
    maxAngularRate: 200, 
    brakeSensitivity: 100,
    enableNfzAvoidance: true,
    enableGeofence: true,
    enableFailsafe: true,
    activeObstacleAvoidance: true, 
    triggerIntervalTime: 5,
    triggerIntervalDist: 20,
    flightControlAlgorithm: FlightControlAlgorithm.PID_CLASSIC,
    estimatorType: EstimatorType.EKF2,
    obstacleAvoidanceAlgo: ObstacleAvoidanceAlgorithm.APF,
    avoidanceParams: {
        detectionRadius: 20,
        repulsiveGain: 5.0,
        safetyMargin: 2.0,
        predictionTime: 1.0
    }
  });
  
  const [rtkConfig, setRtkConfig] = useState<RtkConfig>({
      host: '',
      port: 8001,
      mountpoint: '',
      enabled: false,
      autoConnect: false
  });
  
  const [simEnv, setSimEnv] = useState<SimEnvironment>(DEFAULT_SIM_ENV);

  // PX4 Parameters State
  const [px4Params, setPx4Params] = useState<Px4Parameter[]>([]);

  // ... rest of the component ...
  const [strategies, setStrategies] = useState<InspectionStrategy[]>(() => {
      const savedCustom = StorageService.loadCustomStrategies();
      return [...PRESET_STRATEGIES, ...savedCustom];
  });
  
  const [algoConfig, setAlgoConfig] = useState<AlgorithmConfig>(() => {
      return StorageService.loadAlgoConfig() || {
          activeStrategies: {
              AREA: 'area_fast',
              FACADE: 'facade_buffer',
              ORBIT: 'orbit_dome'
          },
          customStrategies: []
      };
  });

  useEffect(() => {
      const customOnly = strategies.filter(s => s.isCustom);
      StorageService.saveCustomStrategies(customOnly);
  }, [strategies]);

  useEffect(() => {
      StorageService.saveAlgoConfig(algoConfig);
  }, [algoConfig]);

  const [isGeneratingPath, setIsGeneratingPath] = useState(false);
  const [pathGenerationEta, setPathGenerationEta] = useState(0);

  // Fix: Add countdown effect for path generation
  useEffect(() => {
      let interval: any;
      if (isGeneratingPath && pathGenerationEta > 0) {
          interval = setInterval(() => {
              setPathGenerationEta(prev => Math.max(0, prev - 0.1));
          }, 100);
      }
      return () => clearInterval(interval);
  }, [isGeneratingPath, pathGenerationEta]);

  const [nfzSyncStatus, setNfzSyncStatus] = useState<'SYNCED' | 'SYNCING' | 'ERROR'>('SYNCED');
  const [geofenceRadius, setGeofenceRadius] = useState(40);
  const [selectedWaypointId, setSelectedWaypointId] = useState<number | null>(null);
  const [isPlanningMode, setIsPlanningMode] = useState(false);
  const [simulatedImuFailure, setSimulatedImuFailure] = useState(false);
  
  const [commandLog, setCommandLog] = useState<CommandLogEntry[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const blackBoxBuffer = useRef<TelemetryData[]>([]);

  const [isDrawingArea, setIsDrawingArea] = useState(false);
  const [areaPolygon, setAreaPolygon] = useState<{lat: number, lon: number}[]>([]);
  const [showAiDropdown, setShowAiDropdown] = useState(false);
  const [mapViewFocus, setMapViewFocus] = useState<{lat: number, lon: number, timestamp: number} | null>(null);

  const dronesRef = useRef(drones);
  useEffect(() => { dronesRef.current = drones; }, [drones]);

  const [history, setHistory] = useState<TelemetryData[]>([]);

  useEffect(() => {
      const selected = dronesRef.current.find(d => d.id === selectedDroneId);
      setHistory(selected ? [selected.telemetry] : []);
  }, [selectedDroneId]); 

  useEffect(() => {
      const interval = setInterval(() => {
          const selected = dronesRef.current.find(d => d.id === selectedDroneId);
          if (selected) {
              setHistory(prev => {
                  const newHistory = [...prev, selected.telemetry];
                  return newHistory.slice(-300); // Extended history buffer to 300 points (5 mins)
              });
          }
      }, 1000);
      return () => clearInterval(interval);
  }, [selectedDroneId]);

  const [safetyAlert, setSafetyAlert] = useState<string | null>(null);
  const [alertLevel, setAlertLevel] = useState<AlertLevel>('NONE');
  
  const [liveWind, setLiveWind] = useState<{speed: number, dir: number}>({ speed: 2.0, dir: 90 });

  const [waypoints, setWaypoints] = useState<Waypoint[]>([
    { id: 1, x: 20, y: 30, label: 'WP 1' },
    { id: 2, x: 50, y: 20, label: 'WP 2' },
    { id: 3, x: 80, y: 60, label: 'WP 3' },
  ]);

  useEffect(() => {
      const savedSettings = StorageService.loadSettings();
      if (savedSettings) setDroneSettings(savedSettings);
      
      const savedWaypoints = StorageService.loadMission();
      if (savedWaypoints.length > 0) setWaypoints(savedWaypoints);

      const savedLogo = StorageService.loadLogo();
      if (savedLogo) setLogoSrc(savedLogo);
  }, []);

  useEffect(() => {
      const link = document.querySelector("link[rel*='icon']") as HTMLLinkElement;
      if (link) link.href = logoSrc;
  }, [logoSrc]);

  // Handlers Implementation
  const addCommandLog = (message: string, direction: 'TX' | 'RX', status: 'SENT' | 'ACK' | 'NACK' | 'WARN' = 'SENT') => {
      setCommandLog(prev => [...prev.slice(-49), { id: Date.now(), timestamp: Date.now(), direction, message, status }]);
  };

  const handleOpenFirmware = () => setShowFirmware(true);
  const handleOpenRosGraph = () => setShowRosGraph(true);
  const handleOpenSwarmManager = () => setShowSwarmManager(true);
  const handleOpenSimControl = () => setShowSimControl(true);
  const handleOpenMapping = () => {
      setShowMappingPanel(true);
      setIsRightPanelOpen(true);
  };

  const handlePreflight = () => {
      setPreflightContext('MANUAL_TAKEOFF');
      setShowPreflight(true);
  };

  const confirmTakeoff = () => {
      setShowPreflight(false);
      if (preflightContext === 'AUTO_MISSION') {
          droneSdk.uploadMission(waypoints);
          droneSdk.startMission(drones.length > 1);
          addCommandLog("Mission started.", 'TX');
      } else if (preflightContext === 'MAPPING') {
          setMappingSession(prev => ({ ...prev, status: MappingStatus.MAPPING, startTime: Date.now() }));
          setFlightMode(FlightMode.AUTO_MISSION);
          addCommandLog("Mapping mission started.", 'TX');
      } else {
          droneSdk.takeoff();
          addCommandLog("Taking off...", 'TX');
      }
      speak("Operation started.", 'HIGH');
  };

  const handleTakeoffClick = () => {
      // If manual mode, go straight to takeoff or preflight
      if (flightMode === FlightMode.MANUAL) {
          handlePreflight();
      } else {
          droneSdk.takeoff();
      }
  };

  const handleLand = () => {
      setConfirmationAction({
          type: 'RTL',
          title: '确认降落 (CONFIRM LAND)',
          msg: '确定要让集群在当前位置降落吗？'
      });
  };

  const handleImmediateRTL = () => {
      setConfirmationAction({
          type: 'RTL',
          title: '立即返航 (RTL)',
          msg: '确定要中止任务并返回起飞点吗？'
      });
  };

  const handleEmergencyStop = () => {
      setConfirmationAction({
          type: 'KILL',
          title: '紧急停机 (EMERGENCY KILL)',
          msg: '警告：电机将立即停止旋转。仅在紧急情况下使用。'
      });
  };

  const executeConfirmation = () => {
      if (confirmationAction?.type === 'RTL') {
          if (confirmationAction.title.includes('LAND')) {
              droneSdk.land();
              addCommandLog("Landing command sent.", 'TX');
          } else {
              droneSdk.returnToLaunch();
              addCommandLog("RTL command sent.", 'TX');
          }
      } else if (confirmationAction?.type === 'KILL') {
          droneSdk.emergencyStop();
          addCommandLog("EMERGENCY STOP executed.", 'TX', 'WARN');
      }
      setConfirmationAction(null);
  };

  const handleVoiceCommand = () => {
      setIsListening(true);
      speak("Listening...", 'HIGH');
      // Simulate voice processing delay
      setTimeout(() => {
          setIsListening(false);
          // Mock command
          const mockCmd = "Switch to thermal mode and scan area.";
          addCommandLog(`VOICE: "${mockCmd}"`, 'RX');
          handlePayloadUpdate({ cameraInput: 'THERMAL' });
          speak("Copy. Switching to thermal.", 'HIGH');
      }, 2000);
  };

  const handleWaypointClick = (id: number) => {
      setSelectedWaypointId(id);
  };

  const handleMapBackgroundClick = (lat: number, lon: number) => {
      if (isPlanningMode) {
          if (isDrawingArea) {
              setAreaPolygon(prev => [...prev, { lat, lon }]);
          } else {
              const newWp: Waypoint = {
                  id: waypoints.length + 1,
                  x: CoordinateService.geoToPct(lat, lon).x,
                  y: CoordinateService.geoToPct(lat, lon).y,
                  alt: 50,
                  speed: 10,
                  action: 'HOVER'
              };
              setWaypoints(prev => [...prev, newWp]);
          }
      } else {
          // Deselect
          setSelectedDroneId('');
      }
  };

  const handleGenerateSurvey = () => {
      // Simple grid generation for demo
      if (areaPolygon.length < 3) return;
      // ... logic to generate grid inside polygon ...
      showToast("Survey grid generated.", 'success');
  };

  const handlePayloadUpdate = (update: Partial<PayloadData>) => {
      droneSdk.updatePayload(selectedDroneId, update);
  };

  const handleSyncCameraToSwarm = () => {
      if (selectedDrone) {
          droneSdk.syncPayload(selectedDrone.telemetry.payload);
          showToast("Camera settings synced to swarm.", 'success');
      }
  };

  const togglePlanningMode = () => {
      setIsPlanningMode(!isPlanningMode);
      setIsDrawingArea(false);
  };

  const toggleDrawingArea = () => {
      setIsDrawingArea(!isDrawingArea);
      if (!isDrawingArea) {
          setAreaPolygon([]);
      }
  };

  const clearArea = () => {
      setAreaPolygon([]);
  };

  const requestMissionStart = () => {
      if (waypoints.length === 0) {
          showToast("No waypoints defined.", 'error');
          return;
      }
      setPreflightContext('AUTO_MISSION');
      setShowPreflight(true);
  };

  const handleStopMission = () => {
      droneSdk.pauseMission();
      addCommandLog("Mission paused.", 'TX');
  };

  const handleAiGenerate = async (type: 'AREA' | 'FACADE' | 'ORBIT') => {
      if (areaPolygon.length < 3 && type === 'AREA') {
          showToast("Please draw an area first.", 'warning');
          return;
      }
      
      setIsGeneratingPath(true);
      setPathGenerationEta(5); // Simulated seconds
      
      try {
          const center = areaPolygon.length > 0 ? areaPolygon[0] : CoordinateService.pctToGeo(50, 50);
          
          // Use algorithm config to find active strategy
          const activeStratId = algoConfig.activeStrategies[type];
          const strategy = strategies.find(s => s.id === activeStratId);

          const generatedPoints = await generateInspectionRoute(
              type, 
              center, 
              areaPolygon, 
              strategy
          );
          
          // Convert GeoPoints to Waypoints
          const newWaypoints: Waypoint[] = generatedPoints.map((p, i) => ({
              id: i + 1,
              x: CoordinateService.geoToPct(p.lat, p.lon).x,
              y: CoordinateService.geoToPct(p.lat, p.lon).y,
              alt: p.alt,
              heading: p.heading,
              gimbalPitch: p.gimbalPitch,
              speed: p.speed,
              action: p.action,
              label: `AI-${i+1}`
          }));
          
          setWaypoints(newWaypoints);
          showToast(`AI Path Generated: ${newWaypoints.length} waypoints`, 'success');
          
          // Set focus to the start of the path
          if (generatedPoints.length > 0) {
              setMapViewFocus({
                  lat: generatedPoints[0].lat,
                  lon: generatedPoints[0].lon,
                  timestamp: Date.now()
              });
          }

      } catch (error) {
          console.error(error);
          showToast("AI Generation Failed", 'error');
      } finally {
          setIsGeneratingPath(false);
      }
  };

  const toggleMainView = () => {
      if (mainView === 'MAP') setMainView('VIDEO');
      else if (mainView === 'VIDEO') setMainView('DASHBOARD');
      else setMainView('MAP');
  };

  // Mapping Handlers
  const handleStartMapping = () => {
      setMappingSession(prev => ({ ...prev, status: MappingStatus.MAPPING, startTime: Date.now() }));
      setFlightMode(FlightMode.AUTO_MISSION);
      // Ensure flight mode is set via SDK too if needed
      // If triggered from Preflight, window is closed.
  };

  const handlePauseMapping = () => {
      setMappingSession(prev => ({ ...prev, status: MappingStatus.PAUSED }));
      droneSdk.pauseMission();
  };

  const handleStopMapping = () => {
      setMappingSession(prev => ({ ...prev, status: MappingStatus.COMPLETED }));
      droneSdk.returnToLaunch();
  };

  const handleAnalyzeMapping = () => {
      // Simulate AI Analysis
      setTimeout(() => {
          setMappingSession(prev => ({
              ...prev,
              optimization: {
                  originalOverlap: prev.overlap,
                  suggestedOverlap: Math.max(60, prev.overlap - 10),
                  efficiencyGain: 15,
                  reason: "Terrain flatness allows reduced overlap for faster coverage."
              }
          }));
          showToast("AI Analysis Complete: Optimization Available", 'info');
      }, 1500);
  };

  const handleApplyOptimization = () => {
      if (mappingSession.optimization) {
          setMappingSession(prev => ({
              ...prev,
              overlap: prev.optimization!.suggestedOverlap,
              optimization: null
          }));
          showToast("Optimization Applied", 'success');
      }
  };

  const handleAssignTasks = (assignments: {taskId: string, droneId: string}[]) => {
      setTasks(prev => prev.map(t => {
          const assign = assignments.find(a => a.taskId === t.id);
          if (assign) {
              return { ...t, status: 'ASSIGNED', assignedDroneId: assign.droneId };
          }
          return t;
      }));
      // Also notify drones? (In a real app yes)
      showToast(`Assigned ${assignments.length} tasks via AI`, 'success');
  };

  const handleSyncNfz = () => {
      setNfzSyncStatus('SYNCING');
      setTimeout(() => {
          setNfzSyncStatus('SYNCED');
          showToast("NFZ Database Synced", 'success');
      }, 2000);
  };

  const handleLogoUpload = (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
          const result = e.target?.result as string;
          if (result) {
              if (StorageService.saveLogo(result)) {
                  setLogoSrc(result);
                  showToast("Custom logo uploaded", 'success');
              } else {
                  showToast("Logo file too large", 'error');
              }
          }
      };
      reader.readAsDataURL(file);
  };

  const handleLogoReset = () => {
      StorageService.removeLogo();
      setLogoSrc('logo.jpg'); // Default
      showToast("Logo reset to default", 'info');
  };

  const handleRemoveDrone = (id: string) => {
      droneSdk.removeDrone(id);
      const updatedDrones = drones.filter(d => d.id !== id);
      setDrones(updatedDrones);
      StorageService.saveFleet(updatedDrones); // Persist removal
  };

  const confirmAddDrone = (config: UavConfiguration) => {
      const newId = (drones.length + 1).toString().padStart(2, '0');
      // Create new drone with selected config
      const newDrone: Drone = {
          id: newId,
          callsign: `UAV-${newId}`,
          role: 'FOLLOWER',
          telemetry: createInitialTelemetry(newId),
          health: { ...INITIAL_HEALTH },
          position: CoordinateService.geoToPct(40.057030, 116.294615 + (drones.length * 0.00005)),
          config: config
      };
      droneSdk.addDrone(newDrone);
      const updatedDrones = [...drones, newDrone];
      setDrones(updatedDrones);
      StorageService.saveFleet(updatedDrones); // Persist addition
      setShowAddDroneDialog(false);
      showToast(`Added Drone UAV-${newId}`, 'success');
  };

  // AUTO FIRMWARE CHECK ON CONNECT
  useEffect(() => {
      if (connectionStatus === ConnectionStatus.CONNECTED) {
          // Simulate a system scan delay
          const timer = setTimeout(() => {
              if (hasFirmwareUpdate) {
                  playBeep(1000, 0.3);
                  speak("Firmware update required.", 'HIGH');
                  showToast("检测到系统固件更新 (Firmware Update Available)", 'warning');
                  addCommandLog("SYS_MAINT: Firmware components outdated", 'RX', 'WARN');
                  setShowFirmware(true); // Auto-open manager as requested
              } else {
                  addCommandLog("SYS_MAINT: Firmware check passed", 'RX', 'ACK');
              }
          }, 1500);
          return () => clearTimeout(timer);
      }
  }, [connectionStatus, hasFirmwareUpdate]);

  useEffect(() => {
      StorageService.saveSettings(droneSettings);
      if (connectionStatus === ConnectionStatus.CONNECTED) {
          droneSdk.updateSettings(droneSettings);
      }
  }, [droneSettings, connectionStatus]);

  useEffect(() => {
      StorageService.saveMission(waypoints);
  }, [waypoints]);

  // Use a fallback if drones list is empty (e.g. user removed all)
  const selectedDrone = drones.find(d => d.id === selectedDroneId) || drones[0];
  
  const handleConnectionSelect = (mode: 'SIMULATION' | 'HARDWARE') => {
      setOperationMode(mode);
      setShowConnectionManager(false);
      
      // Initialize Drone SDK Connection with Error Handling
      droneSdk.connect(mode, drones)
        .then(() => {
            setConnectionStatus(ConnectionStatus.CONNECTED);
            addCommandLog(`${mode} Core Active`, 'RX', 'ACK');
            
            // Send initial environment data to backend
            droneSdk.updateObstacles(OBSTACLES);
            droneSdk.updateSettings(droneSettings);
            
            // Initial Param Request
            droneSdk.requestParams();

            // Subscribe to Full Swarm State from Backend
            droneSdk.onSwarmUpdate((updatedDrones) => {
                // If Replaying, ignore live updates for the view
                if (!isReplayMode) {
                    setDrones(updatedDrones);
                }
            });
            
            // Subscribe to System Data (Params, etc) with Bi-directional Sync logic
            droneSdk.onSystemData((type, payload) => {
                if (type === 'PARAMS') {
                    const params = payload as Px4Parameter[];
                    setPx4Params(params);
                    
                    // SYNC CHECK: If backend params updated, ensure frontend settings match
                    setDroneSettings(prev => {
                        let next = { ...prev };
                        let changed = false;
                        
                        const rth = params.find(p => p.name === 'RTL_RETURN_ALT');
                        if (rth && Math.abs(rth.value - prev.rthHeight) > 0.1) {
                            next.rthHeight = rth.value;
                            changed = true;
                        }
                        
                        const tilt = params.find(p => p.name === 'MPC_TILTMAX_AIR');
                        if (tilt && Math.abs(tilt.value - prev.maxTiltAngle) > 0.1) {
                            next.maxTiltAngle = tilt.value;
                            changed = true;
                        }
                        
                        // NEW: Sync all params to dictionary for child components
                        const paramRecord: Record<string, number> = {};
                        params.forEach(p => paramRecord[p.name] = p.value);
                        next.px4Params = paramRecord;
                        changed = true; // Always update to propagate px4Params

                        return changed ? next : prev;
                    });
                }
            });
        })
        .catch((error) => {
            console.error("Connection Failed:", error);
            showToast("Connection Initialization Failed", 'error');
            setConnectionStatus(ConnectionStatus.DISCONNECTED);
            setShowConnectionManager(true);
        });
  };

  const handleDisconnect = () => {
      droneSdk.disconnect();
      setConnectionStatus(ConnectionStatus.DISCONNECTED);
      setShowConnectionControl(false);
      setShowConnectionManager(true);
      addCommandLog("Connection terminated by user.", 'RX', 'WARN');
  };

  const handleOpenRcMonitor = () => setShowRcMonitor(true);
  const handleOpenRtkConfig = () => setShowRtkConfig(true);

  // --- REPLAY LOGIC ---
  const handleLoadDemoLog = () => {
      // Simulate loading a session
      const mockSession: ReplaySession = {
          id: 'log_001',
          name: 'DEMO_FLIGHT_LOG_001',
          startTime: Date.now() - 3600000,
          duration: 300, // 5 min
          drones: {},
          events: [
              { timestamp: 10, type: 'INFO', message: 'Takeoff initiated' },
              { timestamp: 45, type: 'WARNING', message: 'Wind gust detected 12m/s' },
              { timestamp: 120, type: 'INFO', message: 'Waypoint 3 reached' },
              { timestamp: 280, type: 'INFO', message: 'Landing sequence start' }
          ]
      };
      
      // Populate mock data
      const steps = 300 * 10; // 10Hz
      const droneData: TelemetryData[] = [];
      for(let i=0; i<steps; i++) {
          const t = i / 10;
          const base = createInitialTelemetry('01');
          base.timestamp = mockSession.startTime + t * 1000;
          base.altitude = Math.min(50, t * 2);
          if (t > 250) base.altitude = Math.max(0, 50 - (t-250));
          base.latitude += Math.sin(t/20) * 0.001;
          base.longitude += Math.cos(t/20) * 0.001;
          base.heading = (t * 10) % 360;
          base.roll = Math.sin(t/5) * 5;
          base.pitch = Math.cos(t/5) * 5;
          droneData.push(base);
      }
      mockSession.drones['01'] = droneData;

      setReplaySession(mockSession);
      setIsReplayMode(true);
      setReplayTime(0);
      setIsPlayingReplay(true);
      showToast("Demo Flight Log Loaded.", 'info');
  };

  const handleImportLog = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (ev) => {
          try {
              const session = JSON.parse(ev.target?.result as string) as ReplaySession;
              if (session.drones && session.duration) {
                  setReplaySession(session);
                  setIsReplayMode(true);
                  setReplayTime(0);
                  setIsPlayingReplay(true);
                  showToast("Flight Log Imported Successfully.", 'success');
              } else {
                  showToast("Invalid Log Format.", 'error');
              }
          } catch (err) {
              console.error(err);
              showToast("Failed to parse log file.", 'error');
          }
      };
      reader.readAsText(file);
      // Reset input
      e.target.value = ''; 
  };

  const closeReplay = () => {
      setIsReplayMode(false);
      setReplaySession(null);
      setIsPlayingReplay(false);
      // Restore live view will happen automatically via droneSdk callback
  };

  // Replay Loop
  useEffect(() => {
      let interval: any;
      if (isReplayMode && isPlayingReplay && replaySession) {
          interval = setInterval(() => {
              setReplayTime(prev => {
                  const next = prev + 0.1 * replaySpeed;
                  if (next >= replaySession.duration) {
                      setIsPlayingReplay(false);
                      return replaySession.duration;
                  }
                  return next;
              });
          }, 100);
      }
      return () => clearInterval(interval);
  }, [isReplayMode, isPlayingReplay, replaySpeed, replaySession]);

  // Display Drones Calculation (Live vs Replay with Lerp)
  const displayDrones = useMemo(() => {
      if (isReplayMode && replaySession) {
          // Interpolate data for current replayTime
          const activeDrones: Drone[] = [];
          Object.keys(replaySession.drones).forEach(did => {
              const track = replaySession.drones[did];
              
              // Linear Interpolation Logic
              // Assumes 10Hz uniform sampling for simplicity, or we can search by timestamp.
              // Let's assume uniform 10Hz sampling aligned with start time.
              const timeIndex = replayTime * 10;
              const i = Math.floor(timeIndex);
              const alpha = timeIndex - i; // 0..1
              
              const d1 = track[Math.max(0, Math.min(i, track.length - 1))];
              const d2 = track[Math.max(0, Math.min(i + 1, track.length - 1))];
              
              // Helper for simple fields
              const lerpVal = (a: number, b: number) => a + (b - a) * alpha;
              
              const interpolated: TelemetryData = {
                  ...d1,
                  latitude: lerpVal(d1.latitude, d2.latitude),
                  longitude: lerpVal(d1.longitude, d2.longitude),
                  altitude: lerpVal(d1.altitude, d2.altitude),
                  roll: lerpVal(d1.roll, d2.roll),
                  pitch: lerpVal(d1.pitch, d2.pitch),
                  yaw: lerpAngle(d1.yaw, d2.yaw, alpha),
                  speed: lerpVal(d1.speed, d2.speed),
                  battery: lerpVal(d1.battery, d2.battery)
              };
              
              activeDrones.push({
                  id: did,
                  callsign: `REPLAY-${did}`,
                  role: did === '01' ? 'LEADER' : 'FOLLOWER',
                  telemetry: interpolated,
                  health: { ...INITIAL_HEALTH }, // Static health for now
                  position: CoordinateService.geoToPct(interpolated.latitude, interpolated.longitude),
                  config: DEFAULT_UAV_CONFIG
              });
          });
          return activeDrones;
      }
      return drones;
  }, [drones, isReplayMode, replaySession, replayTime]);

  // Override selected drone in replay if needed
  useEffect(() => {
      if (isReplayMode && displayDrones.length > 0) {
          if (!displayDrones.find(d => d.id === selectedDroneId)) {
              setSelectedDroneId(displayDrones[0].id);
          }
      }
  }, [isReplayMode, displayDrones]);

  // Visual Mapping Coverage Simulation (Visual Only, Backend handles actual logic if needed)
  useEffect(() => {
      if (mappingSession.status !== MappingStatus.MAPPING) return;
      const leader = displayDrones.find(d => d.role === 'LEADER');
      if (!leader) return;
      const gridX = Math.floor(leader.position.x / 2);
      const gridY = Math.floor(leader.position.y / 2);
      
      setMappingSession(prev => {
          if (gridX < 0 || gridX >= 50 || gridY < 0 || gridY >= 50) return prev;
          if (!prev.grid[gridX][gridY]) {
              const newGrid = [...prev.grid]; 
              const newRow = [...newGrid[gridX]]; 
              newRow[gridY] = true;
              newGrid[gridX] = newRow;
              return {
                  ...prev,
                  grid: newGrid,
                  areaCovered: prev.areaCovered + 400, 
                  photoCount: prev.photoCount + 1
              };
          }
          return prev;
      });
  }, [displayDrones, mappingSession.status]);

  const missionStatusString = useMemo(() => {
      if (isReplayMode) return '回放模式 (REPLAY)';
      if (flightMode === FlightMode.RTL) return '返航中 (RTL)';
      if (flightMode === FlightMode.LAND) return '降落中 (LANDING)';
      if (mappingSession.status === MappingStatus.MAPPING) return '智能测绘 (MAPPING)';
      if (flightMode === FlightMode.AUTO_MISSION) return '自动巡检 (MISSION)';
      return undefined;
  }, [flightMode, mappingSession.status, isReplayMode]);

  const handleSettingsOpen = () => {
      setShowSettings(true);
      droneSdk.requestParams();
  };

  // Find selected for passing to children
  const activeSelectedDrone = displayDrones.find(d => d.id === selectedDroneId) || displayDrones[0];

  const isBooting = activeSelectedDrone && activeSelectedDrone.health.px4 === 'BOOTING';

  return (
    <div className="flex flex-col h-screen bg-slate-900/50 text-slate-200 overflow-hidden font-sans relative antialiased">
      <ConnectionManager isOpen={showConnectionManager} onConnect={handleConnectionSelect} logoSrc={logoSrc} />
      
      {/* Hidden File Input for Replay */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        accept=".json" 
        className="hidden" 
      />

      {/* System Reboot Overlay */}
      {isBooting && (
          <div className="absolute inset-0 z-[100] bg-black/90 backdrop-blur flex flex-col items-center justify-center animate-in fade-in duration-500">
              <Power className="w-16 h-16 text-cyan-500 animate-pulse mb-6" />
              <h2 className="text-3xl font-black text-white tracking-widest uppercase">系统重启中 (System Rebooting)</h2>
              <p className="text-slate-400 font-mono mt-4 text-sm">正在重新加载飞行控制内核...</p>
              <div className="w-64 h-1 bg-slate-800 rounded-full mt-8 overflow-hidden">
                  <div className="h-full bg-cyan-500 animate-[loading_2s_ease-in-out_infinite]"></div>
              </div>
          </div>
      )}

      {!showConnectionManager && (
      <>
      <Header 
        status={connectionStatus} 
        latency={activeSelectedDrone?.health.latency || 0} 
        battery={Math.round(activeSelectedDrone?.telemetry.battery || 0)} 
        activeDrones={displayDrones.length}
        totalDrones={displayDrones.length} 
        safetyAlert={safetyAlert}
        alertLevel={alertLevel}
        geofenceStatus={activeSelectedDrone?.health.geofenceStatus || 'DISABLED'}
        drones={displayDrones} 
        logoSrc={logoSrc} 
        onSettingsClick={handleSettingsOpen}
        onToggleLeftPanel={() => setIsLeftPanelOpen(!isLeftPanelOpen)}
        onToggleRightPanel={() => setIsRightPanelOpen(!isRightPanelOpen)}
        isLeftPanelOpen={isLeftPanelOpen}
        isRightPanelOpen={isRightPanelOpen}
        onTakeoff={handleTakeoffClick}
        onLand={handleLand}
        canTakeoff={activeSelectedDrone ? activeSelectedDrone.telemetry.altitude < 2.0 : false}
        canLand={activeSelectedDrone ? activeSelectedDrone.telemetry.altitude >= 2.0 : false}
        onPreflightCheck={handlePreflight}
        onImmediateRTL={handleImmediateRTL}
        onEmergencyStop={handleEmergencyStop}
        onOpenFirmware={handleOpenFirmware} 
        onOpenRosGraph={handleOpenRosGraph} 
        onOpenSwarmManager={handleOpenSwarmManager}
        onOpenSimControl={handleOpenSimControl}
        onOpenMapping={handleOpenMapping}
        onOpenConnectionMgr={() => setShowConnectionControl(true)}
        onOpenRtkConfig={handleOpenRtkConfig}
        onVoiceCommand={handleVoiceCommand}
        isListening={isListening}
        missionStatus={missionStatusString}
        hasFirmwareUpdate={hasFirmwareUpdate}
        // New Prop for RC Monitor
        onOpenRcMonitor={handleOpenRcMonitor}
      />
      
      {displayDrones.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center relative overflow-hidden">
                {/* ... standby UI ... */}
                <div className="absolute inset-0 bg-transparent"></div>
                <div className="z-10 text-center space-y-6 p-10 bg-slate-900/60 backdrop-blur-md border border-slate-700/50 rounded-2xl shadow-2xl max-w-lg w-full mx-4 animate-in fade-in zoom-in duration-500">
                    <div className="w-24 h-24 bg-slate-800/80 rounded-full flex items-center justify-center mx-auto border-2 border-dashed border-slate-600 animate-pulse">
                        <Radio className="w-10 h-10 text-slate-500" />
                    </div>
                    <div>
                        <h2 className="text-3xl font-black text-white uppercase tracking-widest">系统待机 (STANDBY)</h2>
                        <p className="text-slate-400 font-mono text-sm mt-3">未检测到无人机节点接入 (No Nodes Active)</p>
                    </div>
                    <button onClick={() => setShowAddDroneDialog(true)} className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg uppercase tracking-wider flex items-center justify-center gap-3 transition-all shadow-lg hover:shadow-emerald-500/20 group hover:scale-[1.02] active:scale-[0.98]">
                        <div className="p-1 bg-white/20 rounded group-hover:rotate-90 transition-transform"><Plus className="w-5 h-5" /></div>
                        初始化首个节点 (Initialize)
                    </button>
                </div>
          </div>
      ) : (
          <div className="flex flex-1 overflow-hidden relative">
            {/* ... main layout ... */}
            <SimulationControl 
                isOpen={showSimControl} 
                onClose={() => setShowSimControl(false)} 
                config={simEnv} 
                onUpdate={(env) => { setSimEnv(env); droneSdk.updateEnvironment(env); }} 
            />
            <div className={`absolute lg:relative z-40 h-full transition-transform duration-300 ease-in-out transform lg:transform-none ${isLeftPanelOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
                {activeSelectedDrone ? (
                    <TelemetryPanel 
                        data={activeSelectedDrone.telemetry} 
                        allDrones={displayDrones}
                        selectedDroneId={selectedDroneId}
                        onSelectDrone={setSelectedDroneId}
                        history={history} 
                        flightMode={flightMode} 
                        bdsStatus={activeSelectedDrone.health.bds}
                        swarmFormation={swarmFormation}
                        connectionStatus={connectionStatus}
                        onClose={() => setIsLeftPanelOpen(false)}
                    />
                ) : (
                    <div className="w-full h-full bg-slate-900 border-r border-slate-800 flex items-center justify-center text-slate-500">
                        No Telemetry Data
                    </div>
                )}
            </div>
            <div className="flex-1 flex flex-col relative w-full lg:w-auto">
                {/* ... Toast, Alerts, Map/Video ... */}
                {toast && (
                    <ToastNotification 
                        message={toast.message} 
                        type={toast.type} 
                        onClose={() => setToast(null)} 
                    />
                )}

                {activeSelectedDrone?.health.geofenceStatus === 'BREACHED' && (
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center justify-center pointer-events-none w-full">
                        <div className="bg-red-600/90 backdrop-blur text-white font-black text-2xl md:text-4xl px-6 md:px-8 py-4 md:py-6 rounded-xl shadow-[0_0_50px_rgba(220,38,38,0.8)] animate-pulse border-4 border-white tracking-widest uppercase text-center">
                            地理围栏越界 (Geofence Breach)
                        </div>
                    </div>
                )}
                
                <div className="w-full h-full relative">
                    {/* ADD OVERLAY HERE */}
                    {isGeneratingPath && (
                        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/80 backdrop-blur-sm animate-in fade-in duration-300 cursor-wait">
                            <div className="relative mb-6">
                                <div className="w-20 h-20 rounded-full border-4 border-indigo-900 border-t-indigo-500 animate-spin"></div>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Brain className="w-8 h-8 text-indigo-400 animate-pulse" />
                                </div>
                            </div>
                            <h3 className="text-xl font-black text-white uppercase tracking-widest mb-2">AI 路径规划中</h3>
                            <div className="flex flex-col items-center gap-1">
                                <p className="text-indigo-300 font-mono text-xs">
                                    {pathGenerationEta > 0 
                                        ? `Computing optimal trajectory... ETA ${pathGenerationEta.toFixed(1)}s`
                                        : `Finalizing geometry & safety checks...`}
                                </p>
                                <p className="text-slate-500 font-mono text-[10px] mt-2">Powered by Gemini 2.5 Flash</p>
                            </div>
                        </div>
                    )}
                    {activeSelectedDrone ? (
                        mainView === 'MAP' ? (
                            <FlightMap 
                                yaw={activeSelectedDrone.telemetry.yaw} 
                                waypoints={waypoints} 
                                mode={flightMode} 
                                drones={displayDrones}
                                selectedDroneId={selectedDroneId}
                                onSelectDrone={setSelectedDroneId}
                                geofenceRadius={geofenceRadius} 
                                onWaypointClick={handleWaypointClick} 
                                onMapBackgroundClick={handleMapBackgroundClick} 
                                geofenceStatus={activeSelectedDrone.health.geofenceStatus} 
                                className="w-full h-full" 
                                isPlanning={isPlanningMode} 
                                onGenerateSurvey={handleGenerateSurvey} 
                                noFlyZones={NO_FLY_ZONES}
                                tasks={tasks}
                                obstacles={OBSTACLES}
                                windSpeed={liveWind.speed} 
                                windDirection={liveWind.dir} 
                                isSensorLive={simEnv.useRealSensors} 
                                mappingSession={mappingSession}
                                isDrawing={isDrawingArea}
                                polygonPoints={areaPolygon}
                                forcedViewCenter={mapViewFocus}
                                selectedTargetId={selectedTargetId}
                                onSelectTarget={setSelectedTargetId}
                            />
                        ) : mainView === 'VIDEO' ? (
                            <VideoFeed 
                                telemetry={activeSelectedDrone.telemetry} 
                                isPip={false} 
                                droneId={selectedDroneId}
                                onGimbalControl={handlePayloadUpdate} 
                                onSyncSwarm={handleSyncCameraToSwarm}
                                className="w-full h-full" 
                                selectedTargetId={selectedTargetId}
                                onSelectTarget={setSelectedTargetId}
                            />
                        ) : (
                            <DashboardView 
                                telemetry={activeSelectedDrone.telemetry} 
                                connectionStatus={connectionStatus} 
                                droneId={selectedDroneId}
                                flightMode={flightMode}
                                health={activeSelectedDrone.health}
                            />
                        )
                    ) : (
                        <div className="w-full h-full bg-black flex flex-col items-center justify-center text-slate-500 gap-4">
                            <AlertCircle className="w-16 h-16 opacity-50" />
                            <p className="font-mono">NO SIGNAL / NO DRONE SELECTED</p>
                        </div>
                    )}
                </div>
                
                {/* ... bottom toolbars and PIP ... */}
                 <div className={`absolute top-4 left-1/2 transform -translate-x-1/2 z-20 transition-all duration-300 w-full flex justify-center pointer-events-none ${isPlanningMode ? 'opacity-0 translate-y-[-20px]' : 'opacity-100 translate-y-0'}`}>
                    <div className="bg-slate-900/80 border border-slate-700 rounded-xl shadow-2xl backdrop-blur-md p-1.5 flex gap-1 items-stretch h-12 md:h-14 pointer-events-auto overflow-x-auto max-w-[95vw] no-scrollbar">
                        <div className="flex items-center border-r border-slate-700 pr-1 mr-1">
                            <div className="group relative h-full">
                                 <button className="px-3 md:px-4 rounded-lg text-xs text-amber-400 hover:bg-slate-800 flex items-center gap-2 h-full font-bold transition-colors">
                                    <LayoutGrid className="w-4 h-4" /> 
                                    <span className="hidden sm:inline">{swarmFormation.replace('_', ' ')}</span>
                                 </button>
                                 <div className="absolute top-full left-0 mt-2 w-32 bg-slate-900 border border-slate-700 rounded shadow-xl hidden group-hover:block overflow-hidden">
                                     {Object.values(SwarmFormation).map(fmt => (
                                         <button 
                                            key={fmt} 
                                            onClick={() => { setSwarmFormation(fmt); droneSdk.setFormation(fmt); }}
                                            className="w-full text-left px-3 py-2 text-xs hover:bg-slate-800 text-slate-300 hover:text-white block border-b border-slate-800 last:border-0"
                                         >
                                             {fmt.replace('_', ' ')}
                                         </button>
                                     ))}
                                 </div>
                            </div>
                        </div>

                        <div className="flex gap-1 border-r border-slate-700 pr-1 mr-1 flex-shrink-0">
                             <button onClick={() => { setFlightMode(FlightMode.MANUAL); droneSdk.setFlightMode(FlightMode.MANUAL); }} className="px-3 md:px-4 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-white transition-colors font-medium">手动</button>
                        </div>
                        <div className="flex gap-1 border-r border-slate-700 pr-1 mr-1 flex-shrink-0">
                            <button onClick={() => { setFlightMode(FlightMode.ALT_HOLD); droneSdk.setFlightMode(FlightMode.ALT_HOLD); }} className="px-3 md:px-4 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-white transition-colors font-medium">定高</button>
                            <button onClick={() => { setFlightMode(FlightMode.POS_HOLD); droneSdk.setFlightMode(FlightMode.POS_HOLD); }} className="px-3 md:px-4 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-white transition-colors font-medium">定点</button>
                            <button onClick={() => { setFlightMode(FlightMode.CRUISE); droneSdk.setFlightMode(FlightMode.CRUISE); }} className="px-3 md:px-4 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-white transition-colors font-medium">巡航</button>
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                            <button onClick={togglePlanningMode} className="px-3 md:px-4 rounded-lg text-xs text-slate-400 hover:bg-slate-800 hover:text-white transition-colors font-medium">规划</button>
                            {activeSelectedDrone && activeSelectedDrone.telemetry.altitude < 1 ? (
                                <button onClick={handleTakeoffClick} className="px-4 md:px-6 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-2 shadow-lg font-bold text-xs uppercase tracking-wide transition-all active:scale-95"><Rocket className="w-4 h-4" /> 起飞</button>
                            ) : (
                                <button onClick={handleLand} className="px-4 md:px-6 rounded-lg bg-slate-700 hover:bg-slate-600 text-white flex items-center gap-2 border border-slate-600 font-bold text-xs uppercase tracking-wide transition-all active:scale-95"><ChevronsDown className="w-4 h-4" /> 降落</button>
                            )}
                        </div>
                        {waypoints.length > 0 && !isPlanningMode && (
                            <div className="flex gap-1 border-l border-slate-700 pl-1 ml-1 flex-shrink-0">
                                 <button onClick={requestMissionStart} className="px-3 md:px-4 rounded-lg text-xs bg-emerald-900/30 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-900/50 transition-colors"><Play className="w-4 h-4" /></button>
                                 <button onClick={handleStopMission} className="px-3 md:px-4 rounded-lg text-xs text-red-400 hover:bg-red-900/20 transition-colors"><Square className="w-4 h-4" /></button>
                            </div>
                        )}
                    </div>
                </div>

                {isPlanningMode && (
                    <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-20 bg-slate-900/90 border border-yellow-500/50 rounded-xl p-2 flex gap-2 shadow-2xl backdrop-blur-md transition-all duration-300 pointer-events-auto items-center">
                        <button onClick={togglePlanningMode} className="p-2 rounded-lg bg-slate-800 text-slate-300 font-bold text-xs border border-slate-700 hover:bg-slate-700"><X className="w-4 h-4" /></button>
                        
                        <button 
                            onClick={toggleDrawingArea}
                            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 border transition-all ${isDrawingArea ? 'bg-purple-600 text-white border-purple-500 shadow-lg' : 'bg-slate-800 text-purple-400 border-slate-700 hover:bg-slate-700'}`}
                            title="绘制巡检区域"
                        >
                            <PenTool className="w-4 h-4" /> {isDrawingArea ? '绘制中...' : '绘制区域'}
                        </button>

                        {areaPolygon.length > 0 && (
                            <button onClick={clearArea} className="p-2 rounded-lg hover:bg-red-900/30 text-red-400 transition-colors" title="清除区域">
                                <Eraser className="w-4 h-4" />
                            </button>
                        )}

                        <div className="h-6 w-px bg-slate-700 mx-1"></div>

                        <div className="relative">
                            <button 
                                onClick={() => setShowAiDropdown(!showAiDropdown)}
                                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-indigo-900/20 active:scale-95 transition-all"
                            >
                                <Sparkles className="w-4 h-4" /> AI 巡检
                            </button>
                            {showAiDropdown && (
                                <div className="absolute top-full left-0 mt-2 w-72 bg-slate-950 border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2">
                                    <div className="px-3 py-2 text-[10px] text-slate-500 bg-slate-900 uppercase font-bold border-b border-slate-800 flex justify-between items-center">
                                        <span>策略选择 (Select Strategy)</span>
                                        <Settings className="w-3 h-3 cursor-pointer hover:text-white" onClick={() => setShowSettings(true)} />
                                    </div>
                                    {['AREA', 'FACADE', 'ORBIT'].map((type) => {
                                        const activeId = algoConfig.activeStrategies[type as keyof typeof algoConfig.activeStrategies];
                                        return (
                                            <div key={type} className="border-b border-slate-800 last:border-0 p-3 hover:bg-slate-900/80 transition-colors">
                                                <div className="flex justify-between items-center mb-2">
                                                    <span className="text-xs font-bold text-slate-300">
                                                        {type === 'AREA' ? '区域 (Area)' : type === 'FACADE' ? '立面 (Facade)' : '环绕 (Orbit)'}
                                                    </span>
                                                    <button 
                                                        onClick={() => handleAiGenerate(type as any)}
                                                        disabled={isGeneratingPath}
                                                        className={`px-3 py-1 rounded-full text-white text-[10px] font-bold shadow-lg flex items-center gap-1 transition-all active:scale-95 ${
                                                            isGeneratingPath 
                                                            ? 'bg-slate-700 cursor-not-allowed opacity-50' 
                                                            : 'bg-indigo-600 hover:bg-indigo-500'
                                                        }`}
                                                        title="Generate Path"
                                                    >
                                                        {isGeneratingPath ? <Loader2 className="w-2 h-2 animate-spin" /> : <Play className="w-2 h-2 fill-current" />}
                                                        {isGeneratingPath ? '计算中...' : '生成'}
                                                    </button>
                                                </div>
                                                <select
                                                    value={activeId}
                                                    onChange={(e) => {
                                                        setAlgoConfig(prev => ({
                                                            ...prev,
                                                            activeStrategies: { ...prev.activeStrategies, [type]: e.target.value }
                                                        }));
                                                    }}
                                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white outline-none focus:border-indigo-500 cursor-pointer appearance-none"
                                                >
                                                    {strategies.filter(s => s.targetType === type).map(s => (
                                                        <option key={s.id} value={s.id}>{s.name} {s.isCustom ? '(Custom)' : ''}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="h-6 w-px bg-slate-700 mx-1"></div>

                        <button onClick={() => { setWaypoints([]); droneSdk.uploadMission([]); }} className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"><Trash2 className="w-4 h-4" /></button>
                        <button 
                            onClick={requestMissionStart} 
                            disabled={waypoints.length === 0} 
                            className="px-4 py-2 rounded-lg bg-yellow-600 hover:bg-yellow-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:scale-100 disabled:cursor-not-allowed"
                        >
                            <UploadCloud className="w-4 h-4" /> 上传执行
                        </button>
                    </div>
                )}

                <div className="absolute bottom-20 md:bottom-6 right-2 md:right-6 z-20 w-48 md:w-64 h-28 md:h-40 bg-slate-900/90 border-2 border-slate-600/50 shadow-2xl rounded-xl overflow-hidden cursor-pointer hover:border-cyan-400 transition-all duration-300 hover:scale-105" onClick={toggleMainView}>
                    {activeSelectedDrone ? (
                        mainView === 'MAP' ? (
                             <VideoFeed 
                                telemetry={activeSelectedDrone.telemetry} 
                                isPip={true} 
                                droneId={selectedDroneId}
                                onGimbalControl={handlePayloadUpdate} 
                                className="w-full h-full pointer-events-none" 
                                selectedTargetId={selectedTargetId}
                            />
                        ) : mainView === 'VIDEO' ? (
                            <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center pointer-events-none">
                                <Gauge className="w-8 h-8 text-cyan-500 mb-2" />
                                <div className="text-xs font-bold text-white uppercase">Dashboard</div>
                            </div>
                        ) : (
                            <FlightMap 
                                yaw={activeSelectedDrone.telemetry.yaw} 
                                waypoints={waypoints} 
                                mode={flightMode} 
                                drones={displayDrones} 
                                selectedDroneId={selectedDroneId} 
                                onSelectDrone={() => {}} 
                                geofenceRadius={geofenceRadius} 
                                onWaypointClick={() => {}} 
                                geofenceStatus={activeSelectedDrone.health.geofenceStatus} 
                                className="w-full h-full pointer-events-none" 
                                isPip={true} 
                                noFlyZones={NO_FLY_ZONES} 
                                obstacles={OBSTACLES}
                                windSpeed={liveWind.speed}
                                windDirection={liveWind.dir}
                                isSensorLive={simEnv.useRealSensors} 
                                mappingSession={mappingSession}
                                polygonPoints={areaPolygon}
                                forcedViewCenter={mapViewFocus}
                                selectedTargetId={selectedTargetId}
                            />
                        )
                    ) : (
                        <div className="w-full h-full flex items-center justify-center bg-black/50 text-[10px] text-slate-500">NO SIGNAL</div>
                    )}
                </div>
            </div>
            <div className={`absolute lg:relative right-0 z-40 h-full transition-transform duration-300 ease-in-out transform lg:transform-none ${isRightPanelOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}>
                {showMappingPanel ? (
                    <AiMappingPanel 
                        session={mappingSession}
                        onStart={handleStartMapping}
                        onPause={handlePauseMapping}
                        onStop={handleStopMapping}
                        onUpdateConfig={(overlap) => setMappingSession(prev => ({...prev, overlap}))}
                        onUpdateSensorConfig={(cfg) => setMappingSession(prev => ({...prev, sensorConfig: cfg}))}
                        onAnalyze={handleAnalyzeMapping}
                        onApplyOptimization={handleApplyOptimization}
                        onClose={() => { setShowMappingPanel(false); setIsRightPanelOpen(false); }}
                    />
                ) : (
                    activeSelectedDrone ? (
                        <SystemHealthPanel 
                            health={activeSelectedDrone.health} 
                            geofenceRadius={geofenceRadius}
                            onRadiusChange={(r) => { setGeofenceRadius(r); }}
                            onEmergencyRTL={() => { setFlightMode(FlightMode.RTL); droneSdk.returnToLaunch(); }}
                            flightMode={flightMode}
                            telemetry={activeSelectedDrone.telemetry}
                            onSimulateFault={() => setSimulatedImuFailure(!simulatedImuFailure)}
                            commandLog={commandLog}
                            isRecording={isRecording}
                            onToggleRecord={() => setIsRecording(!isRecording)}
                            onDownloadLog={handleImportLog} // Modified to trigger file input
                            onLoadDemoLog={handleLoadDemoLog} // New prop
                            logSize={blackBoxBuffer.current.length}
                            onAddLog={addCommandLog}
                            allDrones={displayDrones}
                            tasks={tasks}
                            onAssignTasks={handleAssignTasks}
                            settings={droneSettings}
                            onClose={() => setIsRightPanelOpen(false)}
                            config={activeSelectedDrone.config}
                        />
                    ) : (
                        <div className="w-96 h-full bg-slate-900 border-l border-slate-800 p-8 flex flex-col items-center justify-center text-slate-500">
                            <Activity className="w-12 h-12 mb-4 opacity-50" />
                            <p>WAITING FOR TELEMETRY...</p>
                        </div>
                    )
                )}
            </div>
          </div>
      )}
        
        <SettingsDialog 
            isOpen={showSettings} 
            onClose={() => setShowSettings(false)} 
            settings={droneSettings} 
            onUpdate={setDroneSettings} 
            nfzSyncStatus={nfzSyncStatus} 
            onSyncNfz={handleSyncNfz}
            logoSrc={logoSrc}
            onLogoUpload={handleLogoUpload}
            onLogoReset={handleLogoReset}
            algoConfig={algoConfig}
            onAlgoConfigUpdate={setAlgoConfig}
            allStrategies={strategies}
            onStrategyAdd={(s) => setStrategies(prev => [...prev, s])}
            onStrategyDelete={(id) => setStrategies(prev => prev.filter(s => s.id !== id))}
            px4Params={px4Params}
        />
        <PreflightChecklist 
            isOpen={showPreflight} 
            drones={displayDrones} 
            onCancel={() => setShowPreflight(false)} 
            onConfirmTakeoff={confirmTakeoff}
            context={preflightContext}
        />
        <FirmwareManager 
            isOpen={showFirmware} 
            onClose={() => setShowFirmware(false)} 
            components={firmwareComponents}
            onUpdate={setFirmwareComponents}
        />
        <RosNetwork isOpen={showRosGraph} onClose={() => setShowRosGraph(false)} />
        <SwarmManager 
            isOpen={showSwarmManager} 
            onClose={() => setShowSwarmManager(false)} 
            drones={drones} 
            onAddDrone={() => setShowAddDroneDialog(true)} 
            onRemoveDrone={handleRemoveDrone} 
            formation={swarmFormation} 
            onFormationChange={(f) => { setSwarmFormation(f); droneSdk.setFormation(f); }} 
            swarmConfig={swarmConfig} 
            onConfigChange={(c) => { setSwarmConfig(c); droneSdk.setSwarmConfig(c); }} 
        />
        <UavConfigDialog 
            isOpen={showAddDroneDialog} 
            onClose={() => setShowAddDroneDialog(false)} 
            onConfirm={confirmAddDrone} 
        />
        <RcMonitorDialog 
            isOpen={showRcMonitor} 
            onClose={() => setShowRcMonitor(false)} 
            telemetry={activeSelectedDrone.telemetry} 
            droneId={selectedDroneId} 
        />
        <RtkConfigDialog
            isOpen={showRtkConfig}
            onClose={() => setShowRtkConfig(false)}
            config={rtkConfig}
            onUpdate={setRtkConfig}
        />
        <ConnectionControl 
            isOpen={showConnectionControl} 
            onClose={() => setShowConnectionControl(false)} 
            status={connectionStatus} 
            mode={operationMode} 
            stats={activeSelectedDrone?.telemetry.linkStats || createInitialTelemetry('00').linkStats}
            onDisconnect={handleDisconnect}
            onRestart={() => { handleDisconnect(); }}
        />
        <ConfirmationDialog isOpen={!!confirmationAction} title={confirmationAction?.title || ''} message={confirmationAction?.msg || ''} onConfirm={executeConfirmation} onCancel={() => setConfirmationAction(null)} />
        
        {isReplayMode && replaySession && (
            <ReplayControl 
                session={replaySession}
                currentTime={replayTime}
                isPlaying={isPlayingReplay}
                playbackSpeed={replaySpeed}
                onPlayPause={() => setIsPlayingReplay(!isPlayingReplay)}
                onSeek={setReplayTime}
                onSpeedChange={setReplaySpeed}
                onClose={closeReplay}
            />
        )}
      </>
      )}
    </div>
  );
}