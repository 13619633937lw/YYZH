
import { DroneSettings, Waypoint, Drone, InspectionStrategy, AlgorithmConfig, SwarmPreset, UavPreset, TelemetryData } from '../types';

const KEYS = {
  SETTINGS: 'skyguardian_settings',
  WAYPOINTS: 'skyguardian_waypoints',
  LOGS: 'skyguardian_logs',
  LAST_POS: 'skyguardian_last_pos',
  CUSTOM_LOGO: 'skyguardian_custom_logo',
  CUSTOM_STRATEGIES: 'skyguardian_custom_strategies',
  ALGO_CONFIG: 'skyguardian_algo_config',
  SWARM_PRESETS: 'skyguardian_swarm_presets',
  UAV_PRESETS: 'skyguardian_uav_presets',
  ACTIVE_FLEET: 'skyguardian_active_fleet'
};

export const StorageService = {
  // Save System Settings
  saveSettings: (settings: DroneSettings) => {
    try {
      localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.error("Storage Write Error", e);
    }
  },

  // Load System Settings
  loadSettings: (): DroneSettings | null => {
    try {
      const data = localStorage.getItem(KEYS.SETTINGS);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },

  // Save Mission
  saveMission: (waypoints: Waypoint[]) => {
    try {
      localStorage.setItem(KEYS.WAYPOINTS, JSON.stringify(waypoints));
    } catch (e) {
      console.error("Mission Save Error", e);
    }
  },

  // Load Mission
  loadMission: (): Waypoint[] => {
    try {
      const data = localStorage.getItem(KEYS.WAYPOINTS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  },

  // Save Active Fleet (Configuration Persistence)
  // Strips high-frequency telemetry to save space, only keeps Config/ID/Role/Position
  saveFleet: (drones: Drone[]) => {
    try {
      const persistentData = drones.map(d => ({
        id: d.id,
        callsign: d.callsign,
        role: d.role,
        position: d.position,
        config: d.config, // Crucial: Save the custom UAV config
        // Telemetry is transient, do not save full object
        batteryLevel: d.telemetry.battery // Save last known battery
      }));
      localStorage.setItem(KEYS.ACTIVE_FLEET, JSON.stringify(persistentData));
    } catch (e) {
      console.error("Fleet Save Error", e);
    }
  },

  // Load Active Fleet
  loadFleet: (): (Partial<Drone> & { batteryLevel?: number })[] | null => {
    try {
      const data = localStorage.getItem(KEYS.ACTIVE_FLEET);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },

  // Save Custom Logo (Base64 Data URL) - Returns success status
  saveLogo: (dataUrl: string): boolean => {
    try {
      localStorage.setItem(KEYS.CUSTOM_LOGO, dataUrl);
      return true;
    } catch (e) {
      console.error("Logo Save Error (Quota Exceeded?)", e);
      return false;
    }
  },

  // Load Custom Logo
  loadLogo: (): string | null => {
    return localStorage.getItem(KEYS.CUSTOM_LOGO);
  },

  // Remove Custom Logo
  removeLogo: () => {
    try {
      localStorage.removeItem(KEYS.CUSTOM_LOGO);
    } catch (e) {
      console.error("Logo Remove Error", e);
    }
  },

  // NEW: Save Custom Strategies
  saveCustomStrategies: (strategies: InspectionStrategy[]) => {
      try {
          localStorage.setItem(KEYS.CUSTOM_STRATEGIES, JSON.stringify(strategies));
      } catch (e) {
          console.error("Strategy Save Error", e);
      }
  },

  // NEW: Load Custom Strategies
  loadCustomStrategies: (): InspectionStrategy[] => {
      try {
          const data = localStorage.getItem(KEYS.CUSTOM_STRATEGIES);
          return data ? JSON.parse(data) : [];
      } catch (e) {
          return [];
      }
  },

  // NEW: Save Algorithm Config
  saveAlgoConfig: (config: AlgorithmConfig) => {
      try {
          localStorage.setItem(KEYS.ALGO_CONFIG, JSON.stringify(config));
      } catch (e) {
          console.error("Algo Config Save Error", e);
      }
  },

  // NEW: Load Algorithm Config
  loadAlgoConfig: (): AlgorithmConfig | null => {
      try {
          const data = localStorage.getItem(KEYS.ALGO_CONFIG);
          return data ? JSON.parse(data) : null;
      } catch (e) {
          return null;
      }
  },

  // NEW: Save Swarm Presets
  saveSwarmPresets: (presets: SwarmPreset[]) => {
      try {
          localStorage.setItem(KEYS.SWARM_PRESETS, JSON.stringify(presets));
      } catch (e) {
          console.error("Swarm Presets Save Error", e);
      }
  },

  // NEW: Load Swarm Presets
  loadSwarmPresets: (): SwarmPreset[] => {
      try {
          const data = localStorage.getItem(KEYS.SWARM_PRESETS);
          return data ? JSON.parse(data) : [];
      } catch (e) {
          return [];
      }
  },

  // NEW: Save UAV Presets
  saveUavPresets: (presets: UavPreset[]) => {
      try {
          localStorage.setItem(KEYS.UAV_PRESETS, JSON.stringify(presets));
      } catch (e) {
          console.error("UAV Presets Save Error", e);
      }
  },

  // NEW: Load UAV Presets
  loadUavPresets: (): UavPreset[] => {
      try {
          const data = localStorage.getItem(KEYS.UAV_PRESETS);
          return data ? JSON.parse(data) : [];
      } catch (e) {
          return [];
      }
  },

  // FULL SYSTEM BACKUP
  exportSystemConfig: (): string => {
      const backup = {
          version: '2.4.0',
          timestamp: Date.now(),
          settings: StorageService.loadSettings(),
          waypoints: StorageService.loadMission(),
          customStrategies: StorageService.loadCustomStrategies(),
          algoConfig: StorageService.loadAlgoConfig(),
          swarmPresets: StorageService.loadSwarmPresets(),
          uavPresets: StorageService.loadUavPresets(),
          // Note: We exclude Fleet state from portable backup to avoid conflicts when importing to new environment
      };
      return JSON.stringify(backup, null, 2);
  },

  clearAll: () => {
    localStorage.clear();
  }
};
