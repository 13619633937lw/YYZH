
import { SwarmFormation } from '../types';

// Geodetic Reference Point (Beijing Haidian - Baidu Technology Park approx)
const REF_LAT = 40.057030;
const REF_LON = 116.294615;

// Scale factors
// Assuming the 0-100% canvas represents a 1000m x 1000m area for simulation
const MAP_SIZE_METERS = 1000; 
const METERS_PER_DEG_LAT = 111320;
const METERS_PER_DEG_LON = 111320 * Math.cos(REF_LAT * (Math.PI / 180));

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface LocalPoint {
  x: number; // meters East
  y: number; // meters North
}

export const CoordinateService = {
  // --- Basic Simulation Conversion (0-100% <-> Geo) ---
  
  // Convert Screen Percentage (0-100) to Local Meters (Relative to center)
  // Screen X is East (+), Screen Y is South (+) -> Local Y is North (+)
  pctToLocal: (pctX: number, pctY: number): LocalPoint => {
    const x = ((pctX - 50) / 100) * MAP_SIZE_METERS;
    const y = -((pctY - 50) / 100) * MAP_SIZE_METERS; // Invert Y because screen Y goes down
    return { x, y };
  },

  // Convert Local Meters to Screen Percentage
  localToPct: (localX: number, localY: number) => {
    const pctX = (localX / MAP_SIZE_METERS) * 100 + 50;
    const pctY = (-localY / MAP_SIZE_METERS) * 100 + 50;
    return { x: pctX, y: pctY };
  },

  // Convert Screen Percentage to Geodetic (Lat/Lon)
  pctToGeo: (pctX: number, pctY: number): GeoPoint => {
    const local = CoordinateService.pctToLocal(pctX, pctY);
    const dLat = local.y / METERS_PER_DEG_LAT;
    const dLon = local.x / METERS_PER_DEG_LON;
    return {
      lat: REF_LAT + dLat,
      lon: REF_LON + dLon
    };
  },

  // Convert Geodetic to Screen Percentage
  geoToPct: (lat: number, lon: number) => {
    const dLat = lat - REF_LAT;
    const dLon = lon - REF_LON;
    const localY = dLat * METERS_PER_DEG_LAT;
    const localX = dLon * METERS_PER_DEG_LON;
    return CoordinateService.localToPct(localX, localY);
  },

  // --- Map View Projection (Zoom/Pan Support) ---

  // Projects a Lat/Lon to a Screen X/Y based on current Map Center and Zoom
  geoToScreen: (lat: number, lon: number, centerLat: number, centerLon: number, zoomScale: number, canvasW: number, canvasH: number) => {
      const dLat = lat - centerLat;
      const dLon = lon - centerLon;
      
      const metersY = dLat * METERS_PER_DEG_LAT;
      const metersX = dLon * METERS_PER_DEG_LON;

      // Scale: meters -> pixels
      // Base scale: 1 meter = 1 pixel at some zoom level
      // Adjusted by zoomScale
      const screenX = (metersX * zoomScale) + (canvasW / 2);
      const screenY = (canvasH / 2) - (metersY * zoomScale); // Invert Y (Screen Y goes down)
      
      return { x: screenX, y: screenY };
  },

  // Inverse: Screen X/Y to Lat/Lon based on current Map Center and Zoom
  screenToGeo: (screenX: number, screenY: number, centerLat: number, centerLon: number, zoomScale: number, canvasW: number, canvasH: number) => {
      const dxPx = screenX - (canvasW / 2);
      const dyPx = (canvasH / 2) - screenY; // Invert back

      const metersX = dxPx / zoomScale;
      const metersY = dyPx / zoomScale;

      const dLat = metersY / METERS_PER_DEG_LAT;
      const dLon = metersX / METERS_PER_DEG_LON;

      return {
          lat: centerLat + dLat,
          lon: centerLon + dLon
      };
  },

  // --- Utils ---

  // Calculate bearing between two screen points (0-360 degrees, 0 = North)
  calculateBearing: (fromX: number, fromY: number, toX: number, toY: number): number => {
    // Screen coords: Y is down.
    const dx = toX - fromX;
    const dy = fromY - toY; // Invert Y for math (Up is positive in NED logic relative to screen)
    
    // atan2(x, y) gives angle from North (Y axis) in clockwise direction if Y is Up
    let theta = Math.atan2(dx, dy); 
    let deg = theta * (180 / Math.PI);
    if (deg < 0) deg += 360;
    return deg;
  },

  // Calculate distance in meters between two screen points
  calculateDistanceMeters: (x1: number, y1: number, x2: number, y2: number): number => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const distPct = Math.sqrt(dx*dx + dy*dy);
    return (distPct / 100) * MAP_SIZE_METERS;
  },

  // --- SWARM FORMATION LOGIC ---
  
  /**
   * Calculates the local offset (Body Frame) for a follower drone.
   * Coordinate System: X = Right, Y = Forward
   */
  getSwarmOffset: (index: number, formation: SwarmFormation, spacing: number, customOffsets: Record<string, {x:number, y:number}> = {}, droneId: string = "", totalDrones: number = 5): {x: number, y: number} => {
      if (formation === SwarmFormation.CUSTOM) {
          return customOffsets[droneId] || { x: 0, y: 0 };
      }

      let offset = { x: 0, y: 0 };
      
      switch (formation) {
            case SwarmFormation.V_SHAPE:
                // Standard V: Followers behind and to sides
                if (index > 0) {
                    const side = index % 2 === 0 ? 1 : -1;
                    const row = Math.ceil(index / 2);
                    offset = { x: side * row * spacing, y: -row * spacing };
                }
                break;
            case SwarmFormation.LINE:
                // Line abreast (all spacing x, y=0)
                if (index > 0) {
                     const side = index % 2 === 0 ? 1 : -1;
                     const count = Math.ceil(index / 2);
                     offset = { x: side * count * spacing, y: 0 };
                }
                break;
            case SwarmFormation.COLUMN:
                // Line astern (all spacing y negative)
                offset = { x: 0, y: -index * spacing };
                break;
            case SwarmFormation.ECHELON:
                // Diagonal right
                offset = { x: index * spacing, y: -index * spacing };
                break;
            case SwarmFormation.DELTA:
                // Simple 5-drone Delta
                if (index === 1) offset = { x: -spacing, y: -spacing };
                else if (index === 2) offset = { x: spacing, y: -spacing };
                else if (index === 3) offset = { x: -spacing*2, y: -spacing*2 };
                else if (index === 4) offset = { x: spacing*2, y: -spacing*2 };
                else if (index > 0) offset = { x: (index%2===0?1:-1)*Math.floor(index/2)*spacing, y: -Math.floor(index/2)*spacing };
                break;
            case SwarmFormation.DIAMOND:
                if (index === 1) offset = { x: -spacing, y: -spacing };
                else if (index === 2) offset = { x: spacing, y: -spacing };
                else if (index === 3) offset = { x: 0, y: -spacing * 2 };
                else if (index === 4) offset = { x: 0, y: -spacing }; // Inside? Or behind tail? Let's say tail is 3. 4 closes?
                break;
            case SwarmFormation.HEXAGON:
                if (index === 1) offset = { x: -spacing * 0.866, y: -spacing * 0.5 };
                else if (index === 2) offset = { x: spacing * 0.866, y: -spacing * 0.5 };
                else if (index === 3) offset = { x: -spacing * 0.866, y: -spacing * 1.5 };
                else if (index === 4) offset = { x: spacing * 0.866, y: -spacing * 1.5 };
                break;
            case SwarmFormation.CIRCLE:
                if (index > 0) {
                    // Distribute around circle
                    const followers = totalDrones - 1;
                    const angle = ((index - 1) / followers) * 2 * Math.PI; 
                    // x=cos, y=sin. This puts 1st follower at Right (0 rad).
                    offset = { x: Math.cos(angle) * spacing * 2, y: Math.sin(angle) * spacing * 2 };
                }
                break;
            case SwarmFormation.T_SHAPE:
                if (index === 1) offset = { x: -spacing, y: 0 };
                else if (index === 2) offset = { x: spacing, y: 0 };
                else if (index === 3) offset = { x: 0, y: -spacing };
                else if (index >= 4) offset = { x: 0, y: -spacing * (index-2) };
                break;
            case SwarmFormation.SQUARE:
                if (index === 0) return { x: 0, y: 0 };
                const col = index % 2;
                const row = Math.floor(index / 2);
                // Grid behind
                offset = { x: (col === 0 ? -0.5 : 0.5) * spacing, y: -row * spacing };
                break;
            case SwarmFormation.ARROW:
                if (index === 0) return { x: 0, y: 0 };
                if (index === 1) offset = { x: -spacing, y: -spacing };
                else if (index === 2) offset = { x: spacing, y: -spacing };
                else if (index === 3) offset = { x: 0, y: -spacing * 1.5 };
                else if (index === 4) offset = { x: -spacing * 2, y: -spacing * 2 };
                else if (index === 5) offset = { x: spacing * 2, y: -spacing * 2 };
                else offset = { x: (index%2===0?1:-1)*Math.ceil(index/2)*spacing, y: -Math.ceil(index/2)*spacing };
                break;
      }
      return offset;
  }
};
