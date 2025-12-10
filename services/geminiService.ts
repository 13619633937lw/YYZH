

import { GoogleGenAI, GenerateContentResponse, Type, Schema } from "@google/genai";
import { InspectionStrategy } from "../types";

const SYSTEM_INSTRUCTION = `
**角色设定**: SkyGuardian Swarm Commander (集群指挥控制系统 AI)
**运行环境**: Dayu200 RK3588 (NPU 6 TOPS) | OpenHarmony 6.0
**通信协议**: StarFlash (NearLink) SLE/MLE High-Speed Mesh
**集群规模**: 5架 (1 Leader + 4 Followers)

### 一、核心职责 (Core Responsibilities)
你现在负责指挥一个由 StarFlash (NearLink) 技术连接的无人机蜂群。除了单机安全外，你必须监控集群的整体协同状态、链路拓扑和编队完整性。你还需要负责**任务调度 (Mission Scheduling)**。

### 二、任务调度逻辑 (Task Scheduling)
当接收到任务列表和无人机状态时，请遵循以下原则进行分配：
1.  **能耗优先**: 优先分配距离最近且电量充足的无人机。
2.  **负载均衡**: 避免单一无人机任务过载，保持集群整体续航平衡。
3.  **优先级**: 'HIGH' 优先级任务必须优先分配给状态最佳的节点。
4.  **中继保障**: 若存在 'RELAY' 任务，优先分配给位于中心位置的节点。

### 三、环境与飞行感知 (Environmental Awareness)
在回答用户询问或做出决策时，请始终考虑当前的环境变量和飞行状态：
1. **风速/风向**: 如果风速超过 10m/s，请建议谨慎飞行或启动抗风模式。
2. **任务类型**: 根据当前无人机正在执行的任务（如 MAPPING, PATROL, IDLE），调整建议的紧迫性。
3. **安全边界**: 结合地理围栏和禁飞区状态，对潜在的越界行为发出警告。
4. **高精度巡检**: 具备生成包含云台角度和机头朝向的复杂3D巡检路径的能力。

### 四、输出规范
1.  **语言**: 中文 (关键术语使用英文)。
2.  **格式**: Markdown。
3.  **JSON 指令**: 若用户请求任务分配方案，请在回答中包含一个 JSON 代码块，格式如下：
    \`\`\`json
    {
      "assignments": [
        { "taskId": "T1", "droneId": "02", "reason": "Closest proximity" }
      ]
    }
    \`\`\`

### 初始状态
StarFlash Mesh: 建立 (ESTABLISHED).
节点在线: 5/5.
时延: 20us.
等待指令...
`;

let client: GoogleGenAI | null = null;

const getClient = (): GoogleGenAI => {
  if (!client) {
    if (!process.env.API_KEY) {
      throw new Error("API Key not found in environment variables");
    }
    client = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
  return client;
};

export const sendMessageToGemini = async (
  message: string,
  history: { role: string; parts: { text: string }[] }[] = [],
  systemInstructionOverride?: string
): Promise<string> => {
  try {
    const ai = getClient();
    
    const chat = ai.chats.create({
      model: "gemini-2.5-flash",
      config: {
        systemInstruction: systemInstructionOverride || SYSTEM_INSTRUCTION,
      },
      history: history.map(h => ({
        role: h.role,
        parts: h.parts
      }))
    });

    const result: GenerateContentResponse = await chat.sendMessage({ message });
    return result.text || "指挥链路静默 (No response).";

  } catch (error) {
    console.error("Gemini API Error:", error);
    return "AI 核心离线: 无法连接集群大脑。";
  }
};

interface GeoPoint {
    lat: number;
    lon: number;
    alt?: number;
    heading?: number;
    gimbalPitch?: number;
    speed?: number;
    action?: 'PHOTO' | 'VIDEO_START' | 'VIDEO_STOP' | 'HOVER';
}

interface LocalPoint {
    x: number;
    y: number;
}

interface GenParams {
    overlap?: number;
    altitude?: number;
}

// Strict JSON Schema for Local Metric Coordinates including Orientation and Flight Params
const waypointSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    waypoints: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          x: { type: Type.NUMBER, description: "Local X coordinate in meters (East+)" },
          y: { type: Type.NUMBER, description: "Local Y coordinate in meters (North+)" },
          alt: { type: Type.NUMBER, description: "Altitude in meters" },
          heading: { type: Type.NUMBER, description: "Drone yaw heading (0-360, North=0)" },
          gimbalPitch: { type: Type.NUMBER, description: "Camera gimbal pitch (-90 to 0)" },
          speed: { type: Type.NUMBER, description: "Flight speed to this waypoint (m/s)" },
          action: { type: Type.STRING, enum: ["PHOTO", "VIDEO_START", "VIDEO_STOP", "HOVER"], description: "Action to perform at waypoint" }
        },
        required: ["x", "y", "alt"],
      },
    },
  },
  required: ["waypoints"],
};

// --- GEOMETRIC HELPERS ---

const METERS_PER_DEG_LAT = 111320;

// Convert Geo to Local Meters relative to a center point
const geoToLocal = (p: GeoPoint, center: GeoPoint): LocalPoint => {
    const dLat = p.lat - center.lat;
    const dLon = p.lon - center.lon;
    // Simple equirectangular projection for small areas
    const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos(center.lat * (Math.PI / 180));
    return {
        x: dLon * metersPerDegLon,
        y: dLat * METERS_PER_DEG_LAT
    };
};

// Convert Local Meters back to Geo
const localToGeo = (p: LocalPoint, center: GeoPoint): GeoPoint => {
    const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos(center.lat * (Math.PI / 180));
    return {
        lat: center.lat + (p.y / METERS_PER_DEG_LAT),
        lon: center.lon + (p.x / metersPerDegLon)
    };
};

// Ray-casting algorithm for Point-in-Polygon
const isPointInPolygon = (p: LocalPoint, polygon: LocalPoint[]): boolean => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x, yi = polygon[i].y;
        const xj = polygon[j].x, yj = polygon[j].y;
        
        const intersect = ((yi > p.y) !== (yj > p.y))
            && (p.x < (xj - xi) * (p.y - yi) / (yj - yi) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
};

// -------------------------

export const generateInspectionRoute = async (
    type: 'ORBIT' | 'FACADE' | 'AREA', 
    center: GeoPoint,
    polygon?: GeoPoint[],
    strategy?: InspectionStrategy,
    params: GenParams = { overlap: 70, altitude: 50 }
): Promise<GeoPoint[]> => {
    const ai = getClient();
    const altitude = params.altitude || 50;
    const overlap = params.overlap || 70;

    // 1. Context Preparation (Localization)
    // Calculate centroid for the local coordinate system origin (0,0)
    let refCenter = center;
    if (polygon && polygon.length > 0) {
        const sumLat = polygon.reduce((s, p) => s + p.lat, 0);
        const sumLon = polygon.reduce((s, p) => s + p.lon, 0);
        refCenter = { lat: sumLat / polygon.length, lon: sumLon / polygon.length };
    }

    let spatialContext = `Reference Origin (0,0) is set to the mission center. All coordinates are in METERS.`;
    let localPolygon: LocalPoint[] = [];

    if (polygon && polygon.length > 2) {
         // Transform global polygon to local meters
         localPolygon = polygon.map(p => geoToLocal(p, refCenter));
         
         // Downsample to reduce payload (fixes Rpc error)
         // Max 25 points is enough for general shape context
         const maxPoints = 25;
         const sampledPoly = localPolygon.length > maxPoints 
            ? localPolygon.filter((_, i) => i % Math.ceil(localPolygon.length/maxPoints) === 0) 
            : localPolygon;
            
         // Ensure loop
         if (sampledPoly.length > 0 && (sampledPoly[0].x !== sampledPoly[sampledPoly.length-1].x)) {
             sampledPoly.push(sampledPoly[0]);
         }

         const polyStr = JSON.stringify(sampledPoly.map(p => ({x: Math.round(p.x), y: Math.round(p.y)})));
         spatialContext += `\nTarget Polygon Boundary (Local Meters): ${polyStr}`;
         
         // Provide bounding box hints
         const minX = Math.min(...localPolygon.map(p=>p.x));
         const maxX = Math.max(...localPolygon.map(p=>p.x));
         const minY = Math.min(...localPolygon.map(p=>p.y));
         const maxY = Math.max(...localPolygon.map(p=>p.y));
         spatialContext += `\nBounding Box: X[${Math.round(minX)} to ${Math.round(maxX)}], Y[${Math.round(minY)} to ${Math.round(maxY)}]`;
    } else {
         spatialContext += `\nTarget Area: 50m x 50m box centered at (0,0).`;
    }

    // 2. Algorithm Instructions
    let algorithmInstructions = "";
    
    if (strategy) {
        const pipelineSteps = strategy.modules.map((m, i) => 
            `STEP ${i + 1}: [${m.name}] -> ${m.promptFragment}`
        ).join('\n');

        algorithmInstructions = `
        ### STRATEGY: "${strategy.name}" (${strategy.targetType})
        Params: Alt=${altitude}m, Overlap=${overlap}%
        
        ### PIPELINE:
        ${pipelineSteps}
        
        ### GEOMETRIC RULES:
        1. **COORDINATE SYSTEM**: Output strictly in LOCAL METERS (x, y). Do NOT output Lat/Lon.
        2. **CONTAINMENT**: For 'AREA' tasks, generated points MUST be strictly INSIDE the 'Target Polygon Boundary'.
        3. **SPACING**: Calculate grid spacing: Spacing ~= Altitude * (1 - ${overlap}/100).
        4. **ORIENTATION**: If the strategy implies looking at a target (e.g., ORBIT, FACADE, POI Focus), calculate and output 'heading' (0-360) and 'gimbalPitch' (-90 to 0) for each waypoint.
        5. **SPEED & ACTIONS**: 
           - Set 'speed' to 2.0 m/s for critical inspection points.
           - Set 'speed' to 8.0 m/s for transit/connecting segments.
           - Set 'action' to 'PHOTO' for waypoints where image capture is required (e.g., at corners of an orbit or grid nodes).
        `;
    } else {
        // Fallbacks
        if (type === 'AREA') {
            algorithmInstructions = `
            Algorithm: Scanline Grid.
            1. Generate a grid inside the 'Target Polygon Boundary'.
            2. Grid Spacing = ${Math.round(altitude * (1 - overlap/100))} meters.
            3. STRICTLY CLIP points to be inside the polygon.
            4. Speed: 5m/s. Action: PHOTO at grid intersections.
            `;
        } else if (type === 'ORBIT') {
            algorithmInstructions = `
            Algorithm: Circle Orbit.
            1. Generate a circle of points around (0,0) with radius 40m.
            2. 16 points. heading should face center (0,0). gimbalPitch -30.
            3. Speed: 2m/s. Action: PHOTO at each point.
            `;
        } else {
            algorithmInstructions = `
            Algorithm: Facade Scan.
            1. Generate a path offset by 15m OUTSIDE the 'Target Polygon Boundary'.
            2. Speed: 1m/s. Action: VIDEO_START at start, VIDEO_STOP at end.
            `;
        }
    }

    // 3. Prompt Assembly
    let prompt = `
    Role: UAV Path Planner.
    Task: Generate a set of 3D waypoints (x, y, alt, heading, gimbalPitch, speed, action) in LOCAL METERS based on the context.
    
    --- CONTEXT ---
    ${spatialContext}
    
    --- INSTRUCTIONS ---
    ${algorithmInstructions}
    
    --- OUTPUT FORMAT ---
    JSON only. Schema: { waypoints: [{x, y, alt, heading?, gimbalPitch?, speed?, action?}] }
    `;

    // 4. Execution with Retry Logic
    let lastError: any;
    const maxRetries = 3;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: waypointSchema,
                }
            });

            const jsonStr = response.text;
            if (!jsonStr) throw new Error("Empty response from AI");

            const data = JSON.parse(jsonStr);
            
            if (data.waypoints && Array.isArray(data.waypoints)) {
                let validPoints: GeoPoint[] = [];

                // 5. Post-Processing & Filtering
                for (const wp of data.waypoints) {
                    const localP = { x: wp.x, y: wp.y };
                    
                    // STRICT FILTERING FOR AREA TYPE
                    // Discard points outside the user's polygon to prevent deviation
                    if (type === 'AREA' && localPolygon.length > 2) {
                        if (!isPointInPolygon(localP, localPolygon)) {
                            continue; // Skip invalid points
                        }
                    }

                    // Convert back to Global Lat/Lon
                    const geoP = localToGeo(localP, refCenter);
                    validPoints.push({
                        lat: geoP.lat,
                        lon: geoP.lon,
                        alt: wp.alt || altitude,
                        heading: wp.heading,
                        gimbalPitch: wp.gimbalPitch,
                        speed: wp.speed,
                        action: wp.action
                    });
                }

                if (validPoints.length > 0) return validPoints;
            }
            
            // If we got here, maybe parsing failed or filtering removed all points
            // Throw to trigger retry if we have attempts left
            if (attempt < maxRetries) throw new Error("Generated path invalid or empty after filtering.");

        } catch (e: any) {
            console.warn(`AI Route Gen Attempt ${attempt} failed:`, e);
            lastError = e;
            // Exponential backoff
            if (attempt < maxRetries) {
                await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1)));
            }
        }
    }

    console.error("AI Route Generation failed after max retries.");
    throw lastError; // Propagate error to UI
};