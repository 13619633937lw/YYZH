

export interface SensorRawData {
  accel: { x: number; y: number; z: number };
  gyro: { x: number; y: number; z: number };
  mag: { x: number; y: number; z: number };
  baro: { pressure: number; altitude: number; temp: number };
  airspeed: number;
  vibration: number;
}

export interface RcData {
    channels: number[]; // [roll, pitch, throttle, yaw, aux1, aux2, aux3, aux4] (1000-2000)
    rssi: number; // 0-100
    voltage: number; // Remote battery
    protocol: 'CRSF' | 'SBUS' | 'PPM' | 'VIRTUAL';
    isConnected: boolean;
}

export interface RtkConfig {
    host: string;
    port: number;
    mountpoint: string;
    username?: string;
    password?: string;
    enabled: boolean;
    autoConnect: boolean;
}

export interface LinkStats {
  uplinkRate: number;
  downlinkRate: number;
  packetLoss: number;
  rssi: number;
  snr: number;
  linkQuality: number;
  starFlashMode: string;
  latencyMicroseconds: number;
  connectedNodes: number;
}

export enum GimbalMode {
  FOLLOW = 'FOLLOW',
  FREE = 'FREE',
  FPV = 'FPV'
}

export enum TriggerMode {
  MANUAL = 'MANUAL',
  INTERVAL = 'INTERVAL',
  DISTANCE = 'DISTANCE'
}

export interface PayloadData {
  gimbalPitch: number;
  gimbalYaw: number;
  zoomLevel: number;
  gimbalMode: GimbalMode;
  cameraState: string;
  triggerMode: TriggerMode;
  storageUsed: number;
  storageTotal: number;
  photoCount: number;
  videoDuration: number;
  temperature: number;
  sensorMode: 'STD' | 'NVG' | 'THERMAL';
  cameraInput: 'RGB' | 'IR' | 'THERMAL';
  exposure: number;
  exposureMode: 'AUTO' | 'MANUAL';
  focus: number;
  focusMode: 'AUTO' | 'MANUAL';
}

export interface DetectedObject {
  id: number;
  x: number; // 0-100%
  y: number; // 0-100%
  w: number; // 0-100%
  h: number; // 0-100%
  type: 'HOSTILE' | 'FRIENDLY' | 'NEUTRAL' | string;
  label: string;
  distance: number;
  confidence: number;
  geo: { lat: number; lon: number };
}

export interface SystemPerformance {
    fps: number;
    physicsLoopTimeMs: number; // Time taken to compute one physics frame
    physicsJitterMs: number;   // Variance in loop timing
    cpuLoadPercent: number;    // % of time budget used (based on 50Hz = 20ms budget)
    heapUsed?: number;         // MB
    droppedFrames: number;
}

export enum UavType {
    QUADCOPTER = 'QUAD',
    HEXACOPTER = 'HEX',
    FIXED_WING = 'WING',
    VTOL = 'VTOL'
}

export enum EnergySource {
    BATTERY = 'BATTERY',
    HYDROGEN = 'H2',
    FUEL = 'FUEL'
}

export enum BatteryType {
    LIPO = 'LIPO', // Standard Lithium Polymer (High C, Std Density)
    LIION = 'LIION', // Lithium Ion (High Density, Low C)
    SOLID_STATE = 'SOLID_STATE', // Solid State (Very High Density, Expensive)
    LIHV = 'LIHV' // High Voltage LiPo (4.35V/cell)
}

export enum FuelType {
    GASOLINE = 'GASOLINE', // 0.74 kg/L
    HEAVY_OIL = 'HEAVY_OIL', // 0.85 kg/L (Diesel/Jet)
    METHANOL = 'METHANOL' // 0.79 kg/L
}

export type FrameClass = 'LIGHT' | 'STANDARD' | 'HEAVY' | 'PERFORMANCE';

export interface PidGains {
    p: number;
    i: number;
    d: number;
}

export interface UavConfiguration {
    type: UavType;
    frameClass: FrameClass; // New: Size/Class category
    
    // Physical Specs
    massEmpty: number; // kg
    massPayload: number; // kg
    
    // Aerodynamics & Propulsion Details
    propSize?: number; // inches (for rotors)
    motorKv?: number; // RPM/V
    wingspan?: number; // mm (for fixed wing)
    wingArea?: number; // dm2
    dragCoefficient: number;
    
    // Energy
    energySource: EnergySource;
    batteryType?: BatteryType; 
    fuelType?: FuelType; 
    batteryCells?: number; 
    batteryCapacity: number; // mAh or mL
    batteryVoltage: number; // V
    dischargeRate: number; // C or Flow
    chargeEfficiency: number; // 0.0 - 1.0
    
    // Dynamics
    maxSpeed: number; // m/s
    maxTilt: number; // deg
    
    // Flight Control
    flightAlgorithm: 'PID' | 'AI_ADAPTIVE';
    pidGains: {
        roll: PidGains;
        pitch: PidGains;
        yaw: PidGains;
        vertical: PidGains;
        // Position Control Group
        posX: PidGains;
        posY: PidGains;
        posZ: PidGains;
        velX: PidGains;
        velY: PidGains;
        velZ: PidGains;
    };
}

export interface UavPreset {
    id: string;
    name: string;
    config: UavConfiguration;
    lastModified: number;
}

export interface TelemetryData {
  timestamp: number;
  altitude: number;
  speed: number;
  heading: number;
  battery: number;
  voltage: number;
  current: number;
  remainingTime: number;
  estimatedRange: number;
  beidouCount: number;
  rtkStatus: 'NONE' | 'FLOAT' | 'FIXED';
  roll: number;
  pitch: number;
  yaw: number;
  distanceToHome: number;
  
  latitude: number;
  longitude: number;
  targetWaypointId?: number;
  distanceToNextWp?: number;

  throttle: number;
  motorOutputs: [number, number, number, number];

  velocity: { x: number; y: number; z: number }; // m/s in NED frame

  sensors: SensorRawData;
  ekfVariance: { pos: number; vel: number; att: number; mag: number };
  ekfState?: {
      biasAccel: { x: number; y: number; z: number };
      biasGyro: { x: number; y: number; z: number };
      innovation: number;
      sinsDrift: number;
  };
  
  linkStats: LinkStats;
  payload: PayloadData;
  
  // New RC Data
  rc: RcData;
  
  aiTargets: DetectedObject[];
  aiPath: { x: number; y: number }[];
  adjustedPath?: { x: number; y: number }[];
  windCompensation: { x: number; y: number; learning: number };
  aiDecision: string;
  aiDecisionReason?: string; // Reason/Context for AI Decision (e.g. "LIDAR OBS #2")
  
  // PX4 Specific Diagnostics
  flightModeRaw?: number;
  navState?: string;
  armingState?: string;
  
  // Performance Metrics (Injected)
  sysPerformance?: SystemPerformance;
}

export interface ReplayEvent {
    timestamp: number; // Relative seconds from start
    type: 'INFO' | 'WARNING' | 'CRITICAL';
    message: string;
    location?: { lat: number, lon: number };
}

export interface ReplaySession {
    id: string;
    name: string;
    startTime: number;
    duration: number; // seconds
    drones: Record<string, TelemetryData[]>; // droneId -> telemetry array
    events: ReplayEvent[];
}

export interface AlgorithmModule {
    id: string;
    name: string;
    description: string;
    promptFragment: string;
}

export interface InspectionStrategy {
    id: string;
    name: string;
    targetType: 'AREA' | 'FACADE' | 'ORBIT';
    description: string;
    modules: AlgorithmModule[];
    isCustom?: boolean;
}

export enum ConnectionStatus {
    CONNECTED = 'CONNECTED',
    WEAK_SIGNAL = 'WEAK_SIGNAL',
    DISCONNECTED = 'DISCONNECTED'
}

export type AlertLevel = 'NONE' | 'INFO' | 'WARNING' | 'CRITICAL';

export interface SystemHealth {
  px4: string;
  ros2: string;
  openHarmony: string;
  imu: string;
  bds: 'LOCKED' | 'SEARCHING';
  latency: number;
  geofenceStatus: 'ACTIVE' | 'WARNING' | 'BREACHED' | 'DISABLED';
  nfzStatus: 'CLEAR' | 'BREACHED' | 'WARNING';
  failsafeStatus: 'active' | 'standby' | 'disabled';
  starFlashStatus: string;
  sensorStatus: {
      imuPrimary: string;
      imuBackup: string;
      mag: string;
      baro: string;
      bds: string;
      lidar: string;
      opticalFlow: string;
      radar: string;
  }
}

export interface Drone {
    id: string;
    callsign: string;
    role: 'LEADER' | 'FOLLOWER';
    telemetry: TelemetryData;
    health: SystemHealth;
    position: { x: number; y: number }; // 0-100%
    config?: UavConfiguration; // Added Configuration
}

export enum FlightMode {
    MANUAL = 'MANUAL',
    STABILIZED = 'STABILIZED',
    ALT_HOLD = 'ALT_HOLD',
    POS_HOLD = 'POS_HOLD',
    AUTO_MISSION = 'AUTO_MISSION',
    RTL = 'RTL',
    LAND = 'LAND',
    TAKEOFF = 'TAKEOFF',
    CRUISE = 'CRUISE',
    LOITER = 'LOITER',
    OFFBOARD = 'OFFBOARD'
}

export enum SwarmFormation {
    V_SHAPE = 'V_SHAPE',
    LINE = 'LINE',
    COLUMN = 'COLUMN',
    ECHELON = 'ECHELON',
    DELTA = 'DELTA',
    DIAMOND = 'DIAMOND',
    HEXAGON = 'HEXAGON',
    SQUARE = 'SQUARE',
    CIRCLE = 'CIRCLE',
    T_SHAPE = 'T_SHAPE',
    ARROW = 'ARROW',
    CUSTOM = 'CUSTOM'
}

export interface Waypoint {
    id: number;
    x: number;
    y: number;
    alt?: number;
    heading?: number; // Yaw orientation (0-360)
    gimbalPitch?: number; // Camera tilt (-90 to 0)
    speed?: number; // Target speed in m/s
    action?: 'PHOTO' | 'VIDEO_START' | 'VIDEO_STOP' | 'HOVER';
    label?: string;
    type?: 'WAYPOINT' | 'SURVEY_GRID';
}

export interface NoFlyZone {
    id: number;
    x: number;
    y: number;
    radius: number;
    label: string;
    level: 'WARNING' | 'RESTRICTED' | 'PROHIBITED';
}

export interface SearchResult {
    id: number;
    name: string;
    address: string;
    lat: number;
    lon: number;
    type: 'PLACE' | 'AIRPORT' | 'RESTRICTED';
}

export interface SwarmTask {
    id: string;
    type: string;
    priority: string;
    position: { x: number; y: number };
    status: 'PENDING' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';
    assignedDroneId?: string;
}

export interface Obstacle {
    id: number;
    x: number;
    y: number;
    radius: number;
    height: number;
    type: 'BUILDING' | 'TOWER' | 'TREE';
}

export enum MappingStatus {
    IDLE = 'IDLE',
    MAPPING = 'MAPPING',
    PAUSED = 'PAUSED',
    PROCESSING = 'PROCESSING',
    COMPLETED = 'COMPLETED'
}

export interface MappingSensorConfig {
    enableLidar: boolean;
    enableRadar: boolean;
    perception: {
        confidence: number;
        maxRange: number;
        speed: number;
        roi: boolean;
        multiTarget: boolean;
    };
    obs: {
        enabled: boolean;
        margin: number;
    };
    isp: {
        brightness: number;
        contrast: number;
        saturation: number;
        hue: number;
        sharpness: number;
        focus: number;
        };
    gimbalAngle: number;
}

export interface MappingSession {
    status: MappingStatus;
    startTime: number;
    areaCovered: number;
    photoCount: number;
    grid: boolean[][];
    currentGsd: number;
    overlap: number;
    sensorConfig: MappingSensorConfig;
    optimization?: {
        originalOverlap: number;
        suggestedOverlap: number;
        efficiencyGain: number;
        reason: string;
    } | null;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'model';
    text: string;
    timestamp: Date;
}

export interface CommandLogEntry {
    id: number;
    timestamp: number;
    direction: 'TX' | 'RX';
    message: string;
    status: 'SENT' | 'ACK' | 'NACK' | 'WARN';
}

export enum FlightControlAlgorithm {
    PID_CLASSIC = 'PID_CLASSIC',
    AI_NEURAL_ADAPTIVE = 'AI_NEURAL_ADAPTIVE'
}

export enum EstimatorType {
    EKF2 = 'EKF2',
    COMPLEMENTARY = 'COMPLEMENTARY',
    LIDAR_SLAM = 'LIDAR_SLAM',
    SINS_PURE = 'SINS_PURE',
    MAHONY = 'MAHONY',
    MADGWICK = 'MADGWICK'
}

export enum ObstacleAvoidanceAlgorithm {
    APF = 'APF', // Artificial Potential Fields
    VFH_PLUS = 'VFH_PLUS', // Vector Field Histogram+
    DWA = 'DWA', // Dynamic Window Approach
    RRT_STAR = 'RRT_STAR', // RRT*
    OCTOMAP_3D = 'OCTOMAP_3D', // Octree Voxel Map
    TEB = 'TEB', // Timed Elastic Band
    EGO_PLANNER = 'EGO_PLANNER' // ESDF-free Gradient-based Local Planner
}

export interface ObstacleAvoidanceParams {
    detectionRadius: number; // meters
    repulsiveGain: number; // force multiplier
    safetyMargin: number; // meters
    predictionTime: number; // seconds (for dynamic)
}

export interface Px4Parameter {
    name: string;
    value: number;
    default: number;
    min: number;
    max: number;
    type: 'FLOAT' | 'INT' | 'BOOL';
    description: string;
    group: string;
}

export interface DroneSettings {
    rthHeight: number;
    maxHeight: number;
    maxDistance: number;
    gainPitch: number;
    gainRoll: number;
    gainYaw: number;
    gainVertical: number;
    maxTiltAngle: number;
    flightBehavior: 'TRIPOD' | 'NORMAL' | 'SPORT';
    maxAngularRate: number;
    brakeSensitivity: number;
    enableNfzAvoidance: boolean;
    enableGeofence: boolean;
    enableFailsafe: boolean;
    activeObstacleAvoidance: boolean;
    obstacleAvoidanceAlgo: ObstacleAvoidanceAlgorithm;
    avoidanceParams?: ObstacleAvoidanceParams;
    triggerIntervalTime: number;
    triggerIntervalDist: number;
    flightControlAlgorithm: FlightControlAlgorithm;
    estimatorType: EstimatorType | string;
    px4Params?: Record<string, number>; // Local overrides
}

export interface SwarmConfig {
    formationSpacing: number;
    customOffsets: Record<string, {x: number, y: number}>;
}

export interface SwarmPreset {
    id: string;
    name: string;
    offsets: Record<string, {x: number, y: number}>;
}

export interface SimEnvironment {
    windSpeed: number;
    windDirection: number;
    timeOfDay: number;
    physicsSpeed: number;
    gpsGlitch: boolean;
    magInterference: boolean;
    lidarFailure: boolean;
    useRealSensors: boolean;
    infiniteBattery: boolean;
}

export interface AlgorithmConfig {
    activeStrategies: {
        AREA: string;
        FACADE: string;
        ORBIT: string;
    };
    customStrategies: InspectionStrategy[];
}

export interface RosNode {
    name: string;
    status: 'ACTIVE' | 'STALE' | 'DEAD';
    cpu: number;
    mem: number;
    hz: number;
}

export interface FirmwareComponent {
    id: string;
    name: string;
    version: string;
    targetHW: string;
    status: 'MATCH' | 'OUTDATED' | 'MODIFIED';
    lastFlash: string;
}

export enum CommanderState {
    MAIN_STATE_MANUAL = 0,
    MAIN_STATE_ALTCTL = 1,
    MAIN_STATE_POSCTL = 2,
    MAIN_STATE_AUTO_MISSION = 3,
    MAIN_STATE_AUTO_LOITER = 4,
    MAIN_STATE_AUTO_RTL = 5,
    MAIN_STATE_AUTO_LAND = 6,
    MAIN_STATE_AUTO_TAKEOFF = 7,
    MAIN_STATE_AUTO_PRECLAND = 8,
    MAIN_STATE_OFFBOARD = 9
}

export enum ArmingState {
    INIT = 0,
    STANDBY = 1,
    ARMED = 2,
    STANDBY_ERROR = 3,
    SHUTDOWN = 4,
    IN_AIR_RESTORE = 5,
    BOOTING = 6
}