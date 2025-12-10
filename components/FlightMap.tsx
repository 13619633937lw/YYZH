

import React, { useEffect, useRef, useState } from 'react';
import { Waypoint, FlightMode, NoFlyZone, SearchResult, Drone, SwarmTask, Obstacle, MappingSession, MappingStatus } from '../types';
import { Maximize2, MapPin, X, Plus, Layers, Map as MapIcon, Globe, Navigation, Crosshair, Search, ZoomIn, ZoomOut, LocateFixed, Locate, Move, Zap, Flag, Radio, Target, Scan, Boxes, Grid as GridIcon, ScanEye, Mountain, Thermometer, Wind as WindIcon, Eye, EyeOff, Network, Brain, Activity, RadioReceiver, Briefcase, User, Ruler, PenTool, Box, ArrowUpRight, Camera, Upload } from 'lucide-react';
import { CoordinateService } from '../services/coordinateService';
import * as THREE from 'three';
// Dynamic imports for loaders are handled inside useEffect to ensure three/addons map is ready,
// but we declare them here for clarity if we were using a bundler. 
// For CDN usage with importmap, we import directly.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

interface FlightMapProps {
  yaw: number; 
  waypoints: Waypoint[];
  mode: FlightMode;
  drones: Drone[];
  selectedDroneId: string;
  onSelectDrone: (id: string) => void;
  geofenceRadius: number;
  onWaypointClick: (id: number) => void;
  onMapBackgroundClick?: (x: number, y: number) => void; 
  onWaypointUpdate?: (id: number, x: number, y: number) => void;
  onGenerateSurvey?: () => void; 
  selectedWaypointId?: number | null;
  geofenceStatus: 'ACTIVE' | 'WARNING' | 'BREACHED' | 'DISABLED';
  className?: string;
  isPip?: boolean;
  isPlanning?: boolean; 
  onClick?: () => void;
  noFlyZones?: NoFlyZone[];
  obstacles?: Obstacle[];
  tasks?: SwarmTask[];
  // Environmental Simulation
  windSpeed?: number;
  windDirection?: number;
  isSensorLive?: boolean;
  // Mapping
  mappingSession?: MappingSession;
  // Regional Inspection
  isDrawing?: boolean;
  polygonPoints?: {lat: number, lon: number}[];
  // View Control
  forcedViewCenter?: {lat: number, lon: number, timestamp: number} | null;
  // Target Tracking
  selectedTargetId?: number | null;
  onSelectTarget?: (id: number | null) => void;
}

type BaseMapType = 'TACTICAL' | 'LIGHT' | 'SATELLITE';
type ViewMode = '2D' | '3D';

const MOCK_POIS: SearchResult[] = [
    { id: 1, name: "百度科技园", address: "海淀区西北旺东路10号", lat: 40.057030, lon: 116.294615, type: 'PLACE' },
    { id: 2, name: "颐和园", address: "新建宫门路19号", lat: 40.002, lon: 116.273, type: 'PLACE' },
    { id: 3, name: "首都国际机场", address: "顺义区", lat: 40.080, lon: 116.587, type: 'AIRPORT' },
    { id: 4, name: "中关村软件园三期", address: "海淀区", lat: 40.052, lon: 116.289, type: 'PLACE' },
    { id: 5, name: "军事禁飞区 A", address: "军事管理区", lat: 40.060, lon: 116.300, type: 'RESTRICTED' },
];

export const FlightMap: React.FC<FlightMapProps> = (props) => {
  const { 
    yaw, waypoints, mode, drones, selectedDroneId, onSelectDrone, geofenceRadius, geofenceStatus, isPip = false, isPlanning = false, noFlyZones = [], obstacles = [], tasks = [], className = '',
    windSpeed = 0, windDirection = 0, isSensorLive = false, mappingSession,
    isDrawing = false, polygonPoints = [], forcedViewCenter,
    selectedTargetId, onSelectTarget
  } = props;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const threeCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mousePosRef = useRef<{x: number, y: number} | null>(null);
  
  // Model Import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importedModel, setImportedModel] = useState<{url: string, ext: string} | null>(null);

  // Layer State
  const [baseMap, setBaseMap] = useState<BaseMapType>('TACTICAL');
  const [layers, setLayers] = useState({
      grid: true,
      nfz: true,
      obstacles: true,
      wind: true,
      targets: true,
      path: true,
      terrain: false,
      heatmap: false,
      waypoints: true,
      links: true,
      traffic: false,
      mapping: true,
      tasks: true,
      region: true // New layer for region polygon
  });
  const [showLayerMenu, setShowLayerMenu] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('2D');
  const [viewCenter, setViewCenter] = useState<{lat: number, lon: number}>({ lat: 40.057030, lon: 116.294615 });
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [isFollowingDrone, setIsFollowingDrone] = useState<boolean>(true);
  const [isCityVisible, setIsCityVisible] = useState(false);
  const [isLoadingCity, setIsLoadingCity] = useState(false);
  
  const [isDragging, setIsDragging] = useState(false);
  const [lastMousePos, setLastMousePos] = useState<{x: number, y: number} | null>(null);
  const pointerStartPosRef = useRef<{x: number, y: number} | null>(null);
  
  // Ruler / Tactical Measure State
  const [isRulerActive, setIsRulerActive] = useState(false);
  const [rulerPoint, setRulerPoint] = useState<{lat: number, lon: number} | null>(null);

  // Trail History for Tracking
  const targetTrailsRef = useRef<Map<number, {type: string, points: {lat: number, lon: number, time: number}[]}>>(new Map());
  
  // Wind Particles
  const windParticlesRef = useRef<{x: number, y: number, life: number, speedMult: number, offset: number, maxLife: number}[]>([]);
  
  // Traffic Flow Particles
  const trafficFlowRef = useRef<{x: number, y: number, t: number, lane: number}[]>([]);

  // Task Completion Animation Refs
  const prevTasksRef = useRef<SwarmTask[]>([]);
  const successAnimationsRef = useRef<Map<string, number>>(new Map()); // Map<DroneId, StartTimestamp>

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showResults, setShowResults] = useState(false);

  const propsRef = useRef(props);
  const viewStateRef = useRef({ center: viewCenter, zoom: zoomLevel, isFollow: isFollowingDrone });

  // Animation Refs for smooth HUD rotation
  const hudRotationRef = useRef(0);

  useEffect(() => {
      viewStateRef.current = { center: viewCenter, zoom: zoomLevel, isFollow: isFollowingDrone };
  }, [viewCenter, zoomLevel, isFollowingDrone]);

  // Handle programmatic view centering (e.g. from AI Route Generation)
  useEffect(() => {
      if (forcedViewCenter) {
          setViewCenter({ lat: forcedViewCenter.lat, lon: forcedViewCenter.lon });
          setIsFollowingDrone(false); // Stop following drone to see the new target/route
      }
  }, [forcedViewCenter]);

  useEffect(() => {
    propsRef.current = props;
    
    // Auto-Follow Selected Drone (Only if no target selected or follow drone is active)
    if (viewStateRef.current.isFollow && !selectedTargetId) {
        const selected = (props.drones && props.drones.length > 0) ? (props.drones.find(d => d.id === props.selectedDroneId) || props.drones[0]) : null;
        if (selected) {
            const droneGeo = CoordinateService.pctToGeo(selected.position.x, selected.position.y);
            setViewCenter(droneGeo);
        }
    } else if (selectedTargetId && drones && drones.length > 0) {
        // Track selected target if active
        // Find target geo
        let targetGeo: {lat: number, lon: number} | null = null;
        for (const drone of drones) {
            const t = drone.telemetry.aiTargets?.find(tg => tg.id === selectedTargetId);
            if (t) { targetGeo = t.geo; break; }
        }
        // Optional: Auto-pan to target? For now, we let user control, or we could update center
        if (targetGeo && isFollowingDrone) { // Track target if "Follow" is active
             setViewCenter(targetGeo);
        }
    }
  }, [props.drones, props.selectedDroneId, props.tasks, props.mappingSession, props.polygonPoints, props.isDrawing, selectedTargetId]);

  // Detect Task Completions for Animation
  useEffect(() => {
      if (tasks.length > 0) {
          tasks.forEach(task => {
              if (task.status === 'COMPLETED' && task.assignedDroneId) {
                  const prevTask = prevTasksRef.current.find(t => t.id === task.id);
                  // If it transitioned to completed
                  if (prevTask && prevTask.status !== 'COMPLETED') {
                      successAnimationsRef.current.set(task.assignedDroneId, Date.now());
                  }
              }
          });
          prevTasksRef.current = tasks;
      }
  }, [tasks]);

  useEffect(() => {
      if (searchQuery.length > 1) {
          const res = MOCK_POIS.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
          setSearchResults(res);
          setShowResults(true);
      } else {
          setSearchResults([]);
          setShowResults(false);
      }
  }, [searchQuery]);

  const handleZoom = (direction: 'IN' | 'OUT') => {
      setZoomLevel(prev => {
          const newZoom = direction === 'IN' ? prev * 1.2 : prev / 1.2;
          return Math.max(0.5, Math.min(newZoom, 5.0));
      });
      // Do not disable following on button zoom, allows zooming in on tracked drone
  };

  const handleCenterOnDrone = () => {
      const selected = (props.drones && props.drones.length > 0) ? (props.drones.find(d => d.id === props.selectedDroneId) || props.drones[0]) : null;
      if (selected) {
        const droneGeo = CoordinateService.pctToGeo(selected.position.x, selected.position.y);
        setViewCenter(droneGeo);
        // Do not reset zoom level, keep user's context
        setIsFollowingDrone(true);
        if (onSelectTarget) onSelectTarget(null); // Clear target selection
      }
  };

  const handleSelectLocation = (loc: SearchResult) => {
      setViewCenter({ lat: loc.lat, lon: loc.lon });
      setZoomLevel(2.0);
      setIsFollowingDrone(false);
      setSearchQuery(loc.name);
      setShowResults(false);
  };

  const toggleLayer = (key: keyof typeof layers) => {
      setLayers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleImportCity = () => {
      setIsLoadingCity(true);
      setTimeout(() => {
          setIsCityVisible(true);
          setIsLoadingCity(false);
      }, 1500); // Simulate loading delay
  };

  const handleUploadModelClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      const ext = file.name.split('.').pop()?.toLowerCase() || 'gltf';
      setImportedModel({ url, ext });
      setIsCityVisible(true); // Enable 3D model view
      setViewMode('3D'); // Auto switch
  };

  // ---------------- THREE.JS 3D VIEW LOGIC ---------------- //
  useEffect(() => {
      if (viewMode !== '3D' || !threeCanvasRef.current || !containerRef.current) return;
      
      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;

      // Init Scene
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0f172a); // Slate-950
      scene.fog = new THREE.Fog(0x0f172a, 100, 1500);

      // Init Camera
      const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 5000);
      camera.position.set(0, 200, 200); 
      camera.lookAt(0, 0, 0);

      // Init Renderer
      const renderer = new THREE.WebGLRenderer({ canvas: threeCanvasRef.current, alpha: true, antialias: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(window.devicePixelRatio);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      // Lights
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
      scene.add(ambientLight);

      const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
      dirLight.position.set(100, 200, 50);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
      dirLight.shadow.camera.near = 0.5;
      dirLight.shadow.camera.far = 1000;
      dirLight.shadow.camera.left = -500;
      dirLight.shadow.camera.right = 500;
      dirLight.shadow.camera.top = 500;
      dirLight.shadow.camera.bottom = -500;
      scene.add(dirLight);

      // Ground
      const gridHelper = new THREE.GridHelper(2000, 100, 0x334155, 0x1e293b);
      scene.add(gridHelper);
      
      const planeGeometry = new THREE.PlaneGeometry(2000, 2000);
      const planeMaterial = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9, metalness: 0.1 });
      const plane = new THREE.Mesh(planeGeometry, planeMaterial);
      plane.rotation.x = -Math.PI / 2;
      plane.receiveShadow = true;
      scene.add(plane);

      // --- PROCEDURAL OR IMPORTED CITY GENERATION ---
      let cityMesh: THREE.InstancedMesh | null = null;
      let importedModelMesh: THREE.Group | null = null;
      
      if (isCityVisible) {
          if (importedModel) {
              // Load External Model
              const loader = importedModel.ext === 'obj' ? new OBJLoader() : new GLTFLoader();
              
              loader.load(importedModel.url, (obj: any) => {
                  const model = importedModel.ext === 'obj' ? obj : obj.scene;
                  
                  // Auto-scale logic
                  const box = new THREE.Box3().setFromObject(model);
                  const size = box.getSize(new THREE.Vector3());
                  const maxDim = Math.max(size.x, size.z);
                  
                  // Scale to fit approx 800m area if huge or tiny
                  if (maxDim > 0) {
                      let scaleFactor = 1;
                      if (maxDim < 100) scaleFactor = 500 / maxDim; // Upscale tiny models
                      else if (maxDim > 2000) scaleFactor = 1000 / maxDim; // Downscale huge models
                      
                      model.scale.set(scaleFactor, scaleFactor, scaleFactor);
                  }
                  
                  // Center model
                  const center = box.getCenter(new THREE.Vector3());
                  model.position.x = -center.x;
                  model.position.z = -center.z;
                  model.position.y = 0; // Ground level

                  model.traverse((child: any) => {
                      if (child.isMesh) {
                          child.castShadow = true;
                          child.receiveShadow = true;
                          // If loaded model has no material or boring material, maybe override?
                          // Keep original for now.
                      }
                  });

                  scene.add(model);
                  importedModelMesh = model;
                  setIsLoadingCity(false);
              }, (xhr: any) => {
                  // Progress
              }, (error: any) => {
                  console.error('Model load error', error);
                  setIsLoadingCity(false);
              });

          } else {
              // Procedural City (Fallback)
              const buildingCount = 400;
              const geometry = new THREE.BoxGeometry(1, 1, 1);
              geometry.translate(0, 0.5, 0); // Pivot at bottom
              const material = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.2, metalness: 0.5 });
              cityMesh = new THREE.InstancedMesh(geometry, material, buildingCount);
              cityMesh.castShadow = true;
              cityMesh.receiveShadow = true;

              const dummy = new THREE.Object3D();
              const spread = 800;
              
              for (let i = 0; i < buildingCount; i++) {
                  const x = (Math.random() - 0.5) * spread;
                  const z = (Math.random() - 0.5) * spread;
                  // Avoid center runway area
                  if (Math.abs(x) < 50 && Math.abs(z) < 50) continue;

                  dummy.position.set(x, 0, z);
                  const scaleY = 10 + Math.random() * 50;
                  const scaleW = 10 + Math.random() * 20;
                  dummy.scale.set(scaleW, scaleY, scaleW);
                  dummy.updateMatrix();
                  cityMesh.setMatrixAt(i, dummy.matrix);
                  
                  // Vary color slightly
                  const color = new THREE.Color().setHSL(0.6, 0.1, 0.2 + Math.random() * 0.1);
                  cityMesh.setColorAt(i, color);
              }
              scene.add(cityMesh);
          }
      }

      // Caches for dynamic objects
      const droneMeshes: Map<string, THREE.Group> = new Map();
      const obstacleMeshes: THREE.Mesh[] = [];
      const frustumMeshes: THREE.Group[] = []; // Stores Waypoint Camera Cones (Pivots)
      const waypointMarkers: THREE.Mesh[] = [];
      let buildingMesh: THREE.Mesh | null = null;
      let lastPolygonPointsStr = ""; // Cache key for polygon updates
      let lastWaypointsStr = ""; // Cache key for waypoint updates
      
      // Init Waypoint Line
      const lineMaterial = new THREE.LineBasicMaterial({ color: 0x22d3ee, linewidth: 2 });
      const lineGeometry = new THREE.BufferGeometry();
      const line = new THREE.Line(lineGeometry, lineMaterial);
      scene.add(line);

      // Polygon Mesh (Region) - 2D Outline on Ground
      const polygonMaterial = new THREE.LineBasicMaterial({ color: 0xa855f7, linewidth: 2 });
      const polygonGeometry = new THREE.BufferGeometry();
      const polygonLine = new THREE.Line(polygonGeometry, polygonMaterial);
      scene.add(polygonLine);

      // Add Obstacles Initial
      const obsGeoCylinder = new THREE.CylinderGeometry(1, 1, 1, 16);
      const obsGeoBox = new THREE.BoxGeometry(1, 1, 1);
      const obsMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
      
      // Frustum Geometry
      const frustumGeo = new THREE.CylinderGeometry(0, 5, 10, 4, 1);
      frustumGeo.translate(0, -5, 0); 
      frustumGeo.rotateX(Math.PI / 2); 
      
      const frustumMat = new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0.3, wireframe: false, depthWrite: false });
      const frustumWireMat = new THREE.MeshBasicMaterial({ color: 0xffff00, wireframe: true, transparent: true, opacity: 0.6 });

      let animationId: number;

      const animate = () => {
           animationId = requestAnimationFrame(animate);
           if (!propsRef.current.drones) return; // Safety check

           const { drones, waypoints, obstacles = [], polygonPoints = [] } = propsRef.current;
           const { center, zoom } = viewStateRef.current;

           // Sync Obstacles
           if (obstacleMeshes.length !== obstacles.length) {
               obstacleMeshes.forEach(m => scene.remove(m));
               obstacleMeshes.length = 0;
               
               obstacles.forEach(obs => {
                   const r = (obs.radius / 10); 
                   const h = (obs.height / 2); 
                   let mesh;
                   if (obs.type === 'BUILDING') {
                       mesh = new THREE.Mesh(obsGeoBox, obsMat);
                       mesh.scale.set(r*2, h, r*2);
                   } else {
                       mesh = new THREE.Mesh(obsGeoCylinder, obsMat);
                       mesh.scale.set(r, h, r);
                   }
                   const local = CoordinateService.pctToLocal(obs.x, obs.y);
                   mesh.position.set(local.x, h/2, -local.y); 
                   mesh.castShadow = true;
                   mesh.receiveShadow = true;
                   scene.add(mesh);
                   obstacleMeshes.push(mesh);
               });
           }

           // Camera Control
           const centerPct = CoordinateService.geoToPct(center.lat, center.lon);
           const centerLocal = CoordinateService.pctToLocal(centerPct.x, centerPct.y);
           
           const camHeight = 300 / zoom;
           const camOffsetZ = 200 / zoom;
           
           const targetX = centerLocal.x;
           const targetZ = -centerLocal.y + camOffsetZ;
           
           camera.position.x += (targetX - camera.position.x) * 0.1;
           camera.position.y += (camHeight - camera.position.y) * 0.1;
           camera.position.z += (targetZ - camera.position.z) * 0.1;
           
           camera.lookAt(centerLocal.x, 0, -centerLocal.y);

           // Update Drones
           const activeIds = new Set(drones.map(d => d.id));
           for (const [id, group] of droneMeshes) {
               if (!activeIds.has(id)) {
                   scene.remove(group);
                   droneMeshes.delete(id);
               }
           }

           drones.forEach(drone => {
               let droneGroup = droneMeshes.get(drone.id);
               if (!droneGroup) {
                   droneGroup = new THREE.Group();
                   
                   const bodyGeo = new THREE.BoxGeometry(2, 0.5, 2);
                   const bodyMat = new THREE.MeshStandardMaterial({ 
                       color: drone.role === 'LEADER' ? 0xfbbf24 : 0x22d3ee,
                       emissive: drone.role === 'LEADER' ? 0x451a03 : 0x083344
                   });
                   const body = new THREE.Mesh(bodyGeo, bodyMat);
                   body.castShadow = true;
                   droneGroup.add(body);
                   
                   const armGeo = new THREE.BoxGeometry(5, 0.1, 0.5);
                   const armMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
                   const arm1 = new THREE.Mesh(armGeo, armMat);
                   const arm2 = new THREE.Mesh(armGeo, armMat);
                   arm2.rotation.y = Math.PI / 2;
                   droneGroup.add(arm1);
                   droneGroup.add(arm2);
                   
                   const propGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.05, 8);
                   const propMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.5 });
                   const positions = [
                       {x: 2.2, z: 0}, {x: -2.2, z: 0}, {x: 0, z: 2.2}, {x: 0, z: -2.2}
                   ];
                   positions.forEach(pos => {
                       const prop = new THREE.Mesh(propGeo, propMat);
                       prop.position.set(pos.x, 0.3, pos.z);
                       droneGroup!.add(prop);
                   });

                   scene.add(droneGroup);
                   droneMeshes.set(drone.id, droneGroup);
               }

               const local = CoordinateService.pctToLocal(drone.position.x, drone.position.y);
               
               try {
                   droneGroup.position.x += (local.x - droneGroup.position.x) * 0.2;
                   droneGroup.position.y += (drone.telemetry.altitude - droneGroup.position.y) * 0.2;
                   droneGroup.position.z += (-local.y - droneGroup.position.z) * 0.2;
                   
                   droneGroup.rotation.y = -drone.telemetry.yaw * (Math.PI / 180);
                   droneGroup.rotation.z = -(drone.telemetry.roll * Math.PI / 180);
                   droneGroup.rotation.x = -(drone.telemetry.pitch * Math.PI / 180);
                   
                   droneGroup.children.slice(3).forEach((prop, i) => {
                       prop.rotation.y += 0.5 * (i % 2 === 0 ? 1 : -1);
                   });
               } catch (e) {
               }
           });

           // Update Waypoints
           const currentWaypointsStr = JSON.stringify(waypoints.map(w => ({x:w.x, y:w.y, alt:w.alt, h:w.heading, p:w.gimbalPitch})));
           
           if (currentWaypointsStr !== lastWaypointsStr) {
               lastWaypointsStr = currentWaypointsStr;
               
               frustumMeshes.forEach(m => scene.remove(m));
               frustumMeshes.length = 0;
               waypointMarkers.forEach(m => scene.remove(m));
               waypointMarkers.length = 0;

               if (waypoints.length > 0) {
                   const points = waypoints.map(wp => {
                       const local = CoordinateService.pctToLocal(wp.x, wp.y);
                       const y = wp.alt || 30; 
                       return new THREE.Vector3(local.x, y, -local.y); 
                   });
                   lineGeometry.setFromPoints(points);

                   waypoints.forEach(wp => {
                       const local = CoordinateService.pctToLocal(wp.x, wp.y);
                       const y = wp.alt || 30;
                       const pos = new THREE.Vector3(local.x, y, -local.y);

                       const sphere = new THREE.Mesh(
                           new THREE.SphereGeometry(1.5, 16, 16),
                           new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
                       );
                       sphere.position.copy(pos);
                       scene.add(sphere);
                       waypointMarkers.push(sphere);

                       if (wp.heading !== undefined && wp.gimbalPitch !== undefined) {
                           const pivot = new THREE.Group();
                           pivot.position.copy(pos);
                           pivot.rotation.y = -wp.heading * (Math.PI / 180);

                           const pitchGroup = new THREE.Group();
                           pitchGroup.rotation.x = wp.gimbalPitch * (Math.PI / 180);
                           pivot.add(pitchGroup);

                           const cone = new THREE.Mesh(frustumGeo, frustumMat);
                           const wire = new THREE.Mesh(frustumGeo, frustumWireMat);
                           
                           pitchGroup.add(cone);
                           pitchGroup.add(wire);
                           
                           scene.add(pivot);
                           frustumMeshes.push(pivot);
                       }
                   });

               } else {
                   lineGeometry.setFromPoints([]);
               }
           }

           // Update Polygon
           const currentPolyStr = JSON.stringify(polygonPoints);
           if (currentPolyStr !== lastPolygonPointsStr) {
               lastPolygonPointsStr = currentPolyStr;
               
               if (polygonPoints.length > 2) {
                   const outlinePoints = polygonPoints.map(p => {
                       const pct = CoordinateService.geoToPct(p.lat, p.lon);
                       const local = CoordinateService.pctToLocal(pct.x, pct.y);
                       return new THREE.Vector3(local.x, 2, -local.y);
                   });
                   outlinePoints.push(outlinePoints[0]); 
                   polygonGeometry.setFromPoints(outlinePoints);

                   if (buildingMesh) {
                       scene.remove(buildingMesh);
                       buildingMesh.geometry.dispose();
                       (buildingMesh.material as THREE.Material).dispose();
                       buildingMesh = null;
                   }

                   const shape = new THREE.Shape();
                   polygonPoints.forEach((p, i) => {
                       const pct = CoordinateService.geoToPct(p.lat, p.lon);
                       const local = CoordinateService.pctToLocal(pct.x, pct.y);
                       if (i === 0) shape.moveTo(local.x, -local.y);
                       else shape.lineTo(local.x, -local.y);
                   });
                   shape.closePath();

                   const extrudeSettings = {
                       steps: 1,
                       depth: 60,
                       bevelEnabled: false,
                   };
                   const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
                   
                   const material = new THREE.MeshPhongMaterial({ 
                       color: 0xa855f7, 
                       transparent: true, 
                       opacity: 0.2, 
                       side: THREE.DoubleSide,
                       shininess: 100
                   });
                   buildingMesh = new THREE.Mesh(geometry, material);
                   buildingMesh.rotation.x = -Math.PI / 2;
                   
                   scene.add(buildingMesh);
               } else {
                   polygonGeometry.setFromPoints([]);
                   if (buildingMesh) {
                       scene.remove(buildingMesh);
                       buildingMesh.geometry.dispose();
                       (buildingMesh.material as THREE.Material).dispose();
                       buildingMesh = null;
                   }
               }
           }

           try {
               renderer.render(scene, camera);
           } catch (e) {
               console.warn("ThreeJS Render Error", e);
           }
      };
      
      animate();

      const handleResize = () => {
          if (containerRef.current) {
              const w = containerRef.current.clientWidth;
              const h = containerRef.current.clientHeight;
              camera.aspect = w / h;
              camera.updateProjectionMatrix();
              renderer.setSize(w, h);
          }
      };
      window.addEventListener('resize', handleResize);

      return () => { 
          cancelAnimationFrame(animationId);
          window.removeEventListener('resize', handleResize);
          renderer.dispose();
          // Clean up meshes
          droneMeshes.forEach(g => scene.remove(g));
          obstacleMeshes.forEach(m => scene.remove(m));
          frustumMeshes.forEach(m => scene.remove(m));
          waypointMarkers.forEach(m => scene.remove(m));
          scene.remove(line);
          scene.remove(polygonLine);
          scene.remove(plane);
          scene.remove(gridHelper);
          if (buildingMesh) scene.remove(buildingMesh);
          if (cityMesh) {
              scene.remove(cityMesh);
              cityMesh.geometry.dispose();
              (cityMesh.material as THREE.Material).dispose();
          }
          if (importedModelMesh) {
              scene.remove(importedModelMesh);
          }
      }
  }, [viewMode, isCityVisible, importedModel]); // Re-run when model imported or city toggled

  // ---------------- 2D RENDERER ---------------- //
  useEffect(() => {
    if (viewMode === '3D') return; 
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
        if (containerRef.current) {
            canvas.width = containerRef.current.clientWidth;
            canvas.height = containerRef.current.clientHeight;
        }
    };
    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    if (containerRef.current) resizeObserver.observe(containerRef.current);

    // Init Wind Particles (Streamlines)
    const initParticles = () => {
        windParticlesRef.current = Array.from({ length: 300 }).map(() => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            life: Math.random() * 100,
            maxLife: 60 + Math.random() * 60,
            speedMult: 0.8 + Math.random() * 0.4,
            offset: Math.random() * 1000
        }));
    };
    
    // Init Traffic Flow Particles
    const initTraffic = () => {
        trafficFlowRef.current = Array.from({ length: 20 }).map(() => ({
            x: Math.random(),
            y: Math.random(),
            t: Math.random(),
            lane: Math.floor(Math.random() * 3)
        }));
    };

    initParticles();
    initTraffic();

    let animationFrameId: number;

    const render = () => {
      try {
          const { 
              yaw, waypoints, mode, drones, selectedDroneId, geofenceRadius, geofenceStatus, isPip, isPlanning, noFlyZones = [], obstacles = [], tasks = [], windSpeed = 0, windDirection = 0, mappingSession, polygonPoints = [], isDrawing = false, selectedTargetId
          } = propsRef.current;
          
          if (!drones || drones.length === 0) return; // Wait for data

          const { center, zoom } = viewStateRef.current;
          const width = canvas.width;
          const height = canvas.height;
          hudRotationRef.current += 0.02;
          const time = Date.now() / 1000;
          const currentTimeMs = Date.now();

          const basePixelsPerMeter = width / 1000; 
          const currentScale = basePixelsPerMeter * zoom;
          const toScreen = (lat: number, lon: number) => 
              CoordinateService.geoToScreen(lat, lon, center.lat, center.lon, currentScale, width, height);

          ctx.clearRect(0, 0, width, height);
          
          // --- Background / Base Map ---
          if (baseMap === 'LIGHT') {
              ctx.fillStyle = '#f0f2f5'; 
              ctx.fillRect(0,0, width, height);
              
              // Simulated Features (Light Mode)
              const parkPos = toScreen(40.058, 116.296);
              ctx.fillStyle = '#d1fae5';
              ctx.beginPath(); ctx.arc(parkPos.x, parkPos.y, 200 * currentScale, 0, Math.PI * 2); ctx.fill();

              const lakePos = toScreen(40.055, 116.292);
              ctx.fillStyle = '#a6c8ff';
              ctx.beginPath(); ctx.ellipse(lakePos.x, lakePos.y, 150 * currentScale, 80 * currentScale, Math.PI/4, 0, Math.PI * 2); ctx.fill();

              ctx.lineCap = 'round';
              const drawRoad = (lat1: number, lon1: number, lat2: number, lon2: number, w: number, color: string) => {
                  const p1 = toScreen(lat1, lon1); const p2 = toScreen(lat2, lon2);
                  ctx.strokeStyle = color; ctx.lineWidth = w * currentScale; 
                  ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
              };
              drawRoad(40.050, 116.280, 40.065, 116.310, 12, '#ffffff');
              drawRoad(40.050, 116.280, 40.065, 116.310, 8, '#fbbf24');

          } else if (baseMap === 'SATELLITE') {
              ctx.fillStyle = '#1c1917'; // Very dark warm gray
              ctx.fillRect(0,0, width, height);

              // Simulated Satellite Texture (Noise)
              ctx.fillStyle = 'rgba(20, 83, 45, 0.1)'; // Green tint
              const shiftX = (center.lon * 5000) % 200 * currentScale; 
              const shiftY = (center.lat * 5000) % 200 * currentScale;
              for (let x = -shiftX; x < width; x += 150 * currentScale) {
                  for (let y = -shiftY; y < height; y += 150 * currentScale) {
                      if (Math.sin(x*y) > 0) ctx.fillRect(x,y, 100 * currentScale, 100 * currentScale);
                  }
              }
          } else {
              // TACTICAL (Default)
              ctx.fillStyle = '#0f172a'; 
              ctx.fillRect(0,0, width, height);
          }

          // --- MAPPING COVERAGE GRID (AI Mapping Module) ---
          if (layers.mapping && mappingSession && mappingSession.status !== MappingStatus.IDLE) {
              const gridSize = 50; 
              
              for(let gx=0; gx<gridSize; gx++) {
                  for(let gy=0; gy<gridSize; gy++) {
                      if (mappingSession.grid[gx][gy]) {
                          const pctX = gx * 2;
                          const pctY = gy * 2;
                          const geo = CoordinateService.pctToGeo(pctX, pctY);
                          const p = toScreen(geo.lat, geo.lon);
                          // Calculate size in pixels
                          const geoNext = CoordinateService.pctToGeo(pctX + 2, pctY + 2);
                          const pNext = toScreen(geoNext.lat, geoNext.lon);
                          
                          const w = pNext.x - p.x;
                          const h = pNext.y - p.y; 
                          
                          ctx.fillStyle = 'rgba(16, 185, 129, 0.3)'; // Green semi-transparent
                          ctx.fillRect(p.x, p.y, w, Math.abs(h));
                          
                          // Border for detail
                          if (zoomLevel > 2) {
                              ctx.strokeStyle = 'rgba(16, 185, 129, 0.1)';
                              ctx.strokeRect(p.x, p.y, w, Math.abs(h));
                          }
                      }
                  }
              }
              
              // Scanning Line Effect
              if (mappingSession.status === MappingStatus.MAPPING) {
                  const leader = drones.find(d => d.role === 'LEADER') || drones[0];
                  const leaderGeo = CoordinateService.pctToGeo(leader.position.x, leader.position.y);
                  const lp = toScreen(leaderGeo.lat, leaderGeo.lon);
                  
                  const scanSize = 100 * currentScale;
                  const grad = ctx.createLinearGradient(lp.x - scanSize, lp.y, lp.x + scanSize, lp.y);
                  grad.addColorStop(0, 'rgba(34, 211, 238, 0)');
                  grad.addColorStop(0.5, 'rgba(34, 211, 238, 0.5)');
                  grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
                  
                  ctx.fillStyle = grad;
                  ctx.save();
                  ctx.translate(lp.x, lp.y);
                  ctx.rotate((Date.now() / 500)); 
                  ctx.fillRect(-scanSize, -5, scanSize*2, 10);
                  ctx.restore();
              }
          }

          // --- Grid Layer ---
          if (layers.grid) {
              ctx.strokeStyle = baseMap === 'LIGHT' ? '#e2e8f0' : '#1e293b';
              ctx.lineWidth = 1;
              const gridSpacing = 100 * currentScale; 
              
              ctx.beginPath();
              const shiftX = (center.lon * 10000) % 100 * currentScale; 
              const shiftY = (center.lat * 10000) % 100 * currentScale;

              for (let x = -shiftX - gridSpacing; x < width; x += gridSpacing) {
                 ctx.moveTo(x, 0); ctx.lineTo(x, height);
              }
              for (let y = -shiftY - gridSpacing; y < height; y += gridSpacing) {
                 ctx.moveTo(0, y); ctx.lineTo(width, y);
              }
              ctx.stroke();
          }

          // --- REGION POLYGON (User Drawn) ---
          if (layers.region && polygonPoints.length > 0) {
              ctx.beginPath();
              polygonPoints.forEach((pt, i) => {
                  const p = toScreen(pt.lat, pt.lon);
                  if (i === 0) ctx.moveTo(p.x, p.y);
                  else ctx.lineTo(p.x, p.y);
              });
              if (polygonPoints.length > 2 && !isDrawing) ctx.closePath();
              
              ctx.fillStyle = 'rgba(168, 85, 247, 0.15)'; // Purple tint
              ctx.fill();
              ctx.strokeStyle = '#a855f7';
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 3]);
              ctx.stroke();
              ctx.setLineDash([]);

              // Vertices
              polygonPoints.forEach((pt) => {
                  const p = toScreen(pt.lat, pt.lon);
                  ctx.fillStyle = '#d8b4fe';
                  ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
              });

              // Dynamic Rubber Band Line
              if (isDrawing && polygonPoints.length > 0 && mousePosRef.current) {
                  const lastPt = polygonPoints[polygonPoints.length - 1];
                  const lastScreen = toScreen(lastPt.lat, lastPt.lon);
                  ctx.beginPath();
                  ctx.moveTo(lastScreen.x, lastScreen.y);
                  ctx.lineTo(mousePosRef.current.x, mousePosRef.current.y);
                  ctx.strokeStyle = '#a855f7'; // Purple
                  ctx.lineWidth = 1;
                  ctx.setLineDash([4, 4]);
                  ctx.stroke();
                  ctx.setLineDash([]);
              }
          }

          // --- Tasks Layer ---
          if (layers.tasks && tasks.length > 0) {
              tasks.forEach(task => {
                  if (task.status === 'COMPLETED') return; // Optionally hide completed

                  const taskGeo = CoordinateService.pctToGeo(task.position.x, task.position.y);
                  const p = toScreen(taskGeo.lat, taskGeo.lon);
                  
                  // Draw Association Line to Assigned Drone
                  if (task.assignedDroneId && task.status !== 'PENDING') {
                      const assignedDrone = drones.find(d => d.id === task.assignedDroneId);
                      if (assignedDrone) {
                          const droneGeo = CoordinateService.pctToGeo(assignedDrone.position.x, assignedDrone.position.y);
                          const droneP = toScreen(droneGeo.lat, droneGeo.lon);
                          
                          ctx.beginPath();
                          ctx.moveTo(p.x, p.y);
                          ctx.lineTo(droneP.x, droneP.y);
                          ctx.strokeStyle = task.status === 'IN_PROGRESS' ? '#10b981' : '#22d3ee';
                          ctx.lineWidth = 1;
                          ctx.setLineDash([4, 4]);
                          ctx.stroke();
                          ctx.setLineDash([]);
                      }
                  }

                  // Draw Task Icon/Marker
                  ctx.fillStyle = task.status === 'IN_PROGRESS' ? '#10b981' : task.status === 'ASSIGNED' ? '#22d3ee' : '#fbbf24';
                  
                  // Pulsing effect for active tasks
                  if (task.status === 'IN_PROGRESS') {
                      const pulse = 10 + Math.sin(time * 5) * 5;
                      ctx.beginPath();
                      ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
                      ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
                      ctx.fill();
                      ctx.fillStyle = '#10b981'; // Reset for icon
                  }

                  // Flag Icon Shape
                  ctx.beginPath();
                  ctx.moveTo(p.x, p.y);
                  ctx.lineTo(p.x, p.y - 15);
                  ctx.lineTo(p.x + 10, p.y - 10);
                  ctx.lineTo(p.x, p.y - 5);
                  ctx.fill();
                  
                  // Label
                  if (!isPip && zoomLevel > 0.8) {
                      ctx.fillStyle = '#fff';
                      ctx.font = '9px monospace';
                      ctx.textAlign = 'center';
                      ctx.fillText(task.type, p.x, p.y + 12);
                      if (task.assignedDroneId) {
                          ctx.fillStyle = '#94a3b8';
                          ctx.fillText(`[${task.assignedDroneId}]`, p.x, p.y + 22);
                      }
                  }
              });
          }

          // --- Terrain Layer (Simulated Contours) ---
          if (layers.terrain) {
              ctx.lineWidth = 1.5;
              ctx.strokeStyle = baseMap === 'LIGHT' ? 'rgba(100, 116, 139, 0.3)' : 'rgba(148, 163, 184, 0.2)';
              
              const peaks = [
                  { lat: 40.058, lon: 116.297, h: 50 },
                  { lat: 40.055, lon: 116.291, h: 30 }
              ];

              peaks.forEach(peak => {
                  const p = toScreen(peak.lat, peak.lon);
                  for (let r = 1; r <= 5; r++) {
                      ctx.beginPath();
                      const steps = 20;
                      for (let i = 0; i <= steps; i++) {
                          const angle = (i / steps) * Math.PI * 2;
                          const noise = Math.sin(angle * 3 + peak.h) * 10;
                          const radius = (r * 40 * currentScale) + noise;
                          const x = p.x + Math.cos(angle) * radius;
                          const y = p.y + Math.sin(angle) * radius;
                          if (i === 0) ctx.moveTo(x, y);
                          else ctx.lineTo(x, y);
                      }
                      ctx.stroke();
                  }
                  // Peak marker
                  ctx.fillStyle = baseMap === 'LIGHT' ? '#64748b' : '#94a3b8';
                  ctx.font = '10px monospace';
                  ctx.fillText(`${peak.h}m`, p.x, p.y);
              });
          }

          // --- Heatmap Layer (Simulated) ---
          if (layers.heatmap) {
              const hotspots = [
                  { lat: 40.056, lon: 116.295, r: 150, color: 'rgba(239, 68, 68, 0.4)' }, // High risk
                  { lat: 40.058, lon: 116.293, r: 100, color: 'rgba(234, 179, 8, 0.3)' }  // Med risk
              ];

              hotspots.forEach(spot => {
                  const p = toScreen(spot.lat, spot.lon);
                  const radius = spot.r * currentScale;
                  
                  const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
                  grad.addColorStop(0, spot.color);
                  grad.addColorStop(1, 'rgba(0,0,0,0)');
                  
                  ctx.fillStyle = grad;
                  ctx.beginPath();
                  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
                  ctx.fill();
              });
          }

          // --- TRAFFIC FLOW LAYER ---
          if (layers.traffic) {
              // ... existing traffic logic ...
              const lanes = [
                  { start: {lat: 40.050, lon: 116.280}, end: {lat: 40.065, lon: 116.310} },
                  { start: {lat: 40.060, lon: 116.285}, end: {lat: 40.052, lon: 116.305} },
                  { start: {lat: 40.055, lon: 116.300}, end: {lat: 40.060, lon: 116.290} }
              ];

              ctx.lineWidth = 1;
              
              trafficFlowRef.current.forEach(p => {
                  p.t = (p.t + 0.005) % 1;
                  const lane = lanes[p.lane % lanes.length];
                  const curLat = lane.start.lat + (lane.end.lat - lane.start.lat) * p.t;
                  const curLon = lane.start.lon + (lane.end.lon - lane.start.lon) * p.t;
                  
                  const noiseLat = Math.sin(p.t * 10 + p.x * 10) * 0.0002;
                  const noiseLon = Math.cos(p.t * 10 + p.y * 10) * 0.0002;

                  const screenP = toScreen(curLat + noiseLat, curLon + noiseLon);
                  
                  ctx.fillStyle = 'rgba(200, 200, 200, 0.5)';
                  ctx.beginPath();
                  ctx.arc(screenP.x, screenP.y, 2 * currentScale, 0, Math.PI * 2);
                  ctx.fill();
              });
          }

          // --- Wind Streamline Visualization ---
          if (layers.wind && windSpeed > 0.1) {
              const windRad = (windDirection * Math.PI) / 180;
              const wx = -Math.sin(windRad);
              const wy = Math.cos(windRad);
              
              // Color based on wind speed (Beaufort scale approx coloring)
              let color = 'hsla(180, 70%, 50%,'; // Cyan/Blue
              if (windSpeed > 10) color = 'hsla(0, 80%, 60%,'; // Red
              else if (windSpeed > 5) color = 'hsla(45, 90%, 60%,'; // Yellow/Orange

              ctx.lineWidth = 1.5;
              ctx.lineCap = 'round';
              
              const globalSpeedFactor = Math.min(windSpeed, 30) * 2; 

              windParticlesRef.current.forEach(p => {
                  // Update Life
                  p.life -= 1.0;
                  if (p.life <= 0) {
                      p.life = p.maxLife;
                      p.x = Math.random() * width;
                      p.y = Math.random() * height;
                  }

                  // Update Position
                  const moveSpeed = globalSpeedFactor * p.speedMult;
                  p.x += wx * moveSpeed;
                  p.y += wy * moveSpeed;

                  // Wrap around screen
                  if (p.x < -50) p.x = width + 50;
                  if (p.x > width + 50) p.x = -50;
                  if (p.y < -50) p.y = height + 50;
                  if (p.y > height + 50) p.y = -50;

                  // Draw Streamline (Fade in/out)
                  const alpha = Math.sin((p.life / p.maxLife) * Math.PI) * 0.6;
                  const trailLen = 15 + (windSpeed * 3);
                  
                  const tailX = p.x - wx * trailLen;
                  const tailY = p.y - wy * trailLen;

                  const gradient = ctx.createLinearGradient(tailX, tailY, p.x, p.y);
                  gradient.addColorStop(0, `${color} 0)`);
                  gradient.addColorStop(1, `${color} ${alpha})`);

                  ctx.strokeStyle = gradient;
                  ctx.beginPath();
                  ctx.moveTo(tailX, tailY);
                  ctx.lineTo(p.x, p.y);
                  ctx.stroke();
              });
          }

          // --- Obstacles ---
          if (layers.obstacles) {
              obstacles.forEach(obs => {
                  const obsGeo = CoordinateService.pctToGeo(obs.x, obs.y);
                  const p = toScreen(obsGeo.lat, obsGeo.lon);
                  const radiusPx = (obs.radius * basePixelsPerMeter) * zoom; 
                  
                  ctx.beginPath();
                  ctx.fillStyle = obs.type === 'BUILDING' ? '#475569' : '#0f766e';
                  
                  if (obs.type === 'BUILDING') {
                      ctx.fillRect(p.x - radiusPx, p.y - radiusPx, radiusPx * 2, radiusPx * 2);
                      ctx.strokeStyle = '#64748b';
                      ctx.lineWidth = 1;
                      ctx.strokeRect(p.x - radiusPx, p.y - radiusPx, radiusPx * 2, radiusPx * 2);
                  } else {
                      ctx.beginPath();
                      ctx.arc(p.x, p.y, radiusPx, 0, Math.PI * 2);
                      ctx.fill();
                  }
              });
          }

          // --- No-Fly Zones ---
          if (layers.nfz) {
              noFlyZones.forEach(nfz => {
                  const geo = CoordinateService.pctToGeo(nfz.x, nfz.y);
                  const p = toScreen(geo.lat, geo.lon);
                  const radiusMeters = (nfz.radius / 100) * 1000;
                  const radiusPx = radiusMeters * currentScale;

                  ctx.beginPath();
                  ctx.arc(p.x, p.y, radiusPx, 0, Math.PI * 2);
                  
                  let fillColor = 'rgba(239, 68, 68, 0.2)';
                  let strokeColor = '#ef4444';
                  if (nfz.level === 'WARNING') {
                      fillColor = 'rgba(234, 179, 8, 0.2)';
                      strokeColor = '#eab308';
                  }
                  ctx.fillStyle = fillColor;
                  ctx.fill();
                  ctx.strokeStyle = strokeColor;
                  ctx.lineWidth = 2;
                  ctx.stroke();
              });
          }

          // --- Geofence ---
          const homeGeo = CoordinateService.pctToGeo(50, 50);
          const homeScreen = toScreen(homeGeo.lat, homeGeo.lon);
          const fenceRadiusMeters = (geofenceRadius / 100) * 1000;
          const fenceRadiusPx = fenceRadiusMeters * currentScale;

          ctx.beginPath();
          ctx.arc(homeScreen.x, homeScreen.y, fenceRadiusPx, 0, Math.PI * 2);
          ctx.strokeStyle = geofenceStatus === 'BREACHED' ? '#ef4444' : 
                            geofenceStatus === 'WARNING' ? '#eab308' : 
                            geofenceStatus === 'DISABLED' ? 'rgba(148, 163, 184, 0.2)' : 
                            'rgba(239, 68, 68, 0.5)';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
          
          // Home Marker
          if (!isPip) {
              ctx.beginPath();
              ctx.fillStyle = '#3b82f6';
              ctx.arc(homeScreen.x, homeScreen.y, 4, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = baseMap === 'LIGHT' ? '#1e293b' : '#fff';
              ctx.font = 'bold 10px sans-serif';
              ctx.fillText("H", homeScreen.x, homeScreen.y - 8);
          }

          // --- AI Target Identification Boxes ---
          if (layers.targets) {
              const renderedTargetIds = new Set<number>();
              drones.forEach(drone => {
                  // Only render targets if drone has perception data
                  if (!drone.telemetry.aiTargets) return;
                  
                  drone.telemetry.aiTargets.forEach(target => {
                      if (renderedTargetIds.has(target.id)) return;
                      renderedTargetIds.add(target.id);
                      
                      const p = toScreen(target.geo.lat, target.geo.lon);
                      const isSelected = target.id === selectedTargetId;
                      
                      // Color Coding
                      let color = '#f59e0b'; // Neutral (Amber)
                      if (target.type === 'HOSTILE') color = '#ef4444'; // Red
                      else if (target.type === 'FRIENDLY') color = '#10b981'; // Green

                      // Draw Tactical Bracket Box
                      const boxSize = 24; // Fixed pixel size on map for clarity
                      const cornerSize = 6;
                      
                      ctx.strokeStyle = color;
                      ctx.lineWidth = isSelected ? 3 : 2;
                      ctx.lineCap = 'square';
                      
                      // Top Left
                      ctx.beginPath(); 
                      ctx.moveTo(p.x - boxSize/2, p.y - boxSize/2 + cornerSize); 
                      ctx.lineTo(p.x - boxSize/2, p.y - boxSize/2); 
                      ctx.lineTo(p.x - boxSize/2 + cornerSize, p.y - boxSize/2); 
                      ctx.stroke();

                      // Top Right
                      ctx.beginPath();
                      ctx.moveTo(p.x + boxSize/2 - cornerSize, p.y - boxSize/2);
                      ctx.lineTo(p.x + boxSize/2, p.y - boxSize/2);
                      ctx.lineTo(p.x + boxSize/2, p.y - boxSize/2 + cornerSize);
                      ctx.stroke();

                      // Bottom Right
                      ctx.beginPath();
                      ctx.moveTo(p.x + boxSize/2, p.y + boxSize/2 - cornerSize);
                      ctx.lineTo(p.x + boxSize/2, p.y + boxSize/2);
                      ctx.lineTo(p.x + boxSize/2 - cornerSize, p.y + boxSize/2);
                      ctx.stroke();

                      // Bottom Left
                      ctx.beginPath();
                      ctx.moveTo(p.x - boxSize/2 + cornerSize, p.y + boxSize/2);
                      ctx.lineTo(p.x - boxSize/2, p.y + boxSize/2);
                      ctx.lineTo(p.x - boxSize/2, p.y + boxSize/2 - cornerSize);
                      ctx.stroke();

                      // Center Dot
                      ctx.fillStyle = color;
                      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI*2); ctx.fill();

                      // Pulsing Selection Ring
                      if (isSelected) {
                           const pulse = 15 + Math.sin(time * 8) * 5;
                           ctx.beginPath(); 
                           ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2); 
                           ctx.strokeStyle = color; 
                           ctx.lineWidth = 1; 
                           ctx.setLineDash([2, 2]); 
                           ctx.stroke(); 
                           ctx.setLineDash([]);
                           
                           // Draw connection line to source drone
                           const dronePos = toScreen(drone.telemetry.latitude, drone.telemetry.longitude);
                           ctx.beginPath();
                           ctx.moveTo(dronePos.x, dronePos.y);
                           ctx.lineTo(p.x, p.y);
                           ctx.strokeStyle = color;
                           ctx.globalAlpha = 0.3;
                           ctx.lineWidth = 1;
                           ctx.setLineDash([4, 4]);
                           ctx.stroke();
                           ctx.setLineDash([]);
                           ctx.globalAlpha = 1.0;
                      }

                      // Label Box
                      if (!isPip && zoomLevel > 0.6) {
                          ctx.font = 'bold 10px monospace';
                          const label = `${target.label.toUpperCase()} [${target.distance.toFixed(0)}m]`;
                          const tm = ctx.measureText(label);
                          const boxW = tm.width + 12;
                          const boxH = 16;
                          const boxX = p.x + boxSize/2 + 4;
                          const boxY = p.y - boxH/2;

                          // Label Background
                          ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                          ctx.strokeStyle = color;
                          ctx.lineWidth = 1;
                          ctx.beginPath();
                          ctx.moveTo(boxX, boxY);
                          ctx.lineTo(boxX + boxW - 5, boxY);
                          ctx.lineTo(boxX + boxW, boxY + 5);
                          ctx.lineTo(boxX + boxW, boxY + boxH);
                          ctx.lineTo(boxX, boxY + boxH);
                          ctx.closePath();
                          ctx.fill();
                          ctx.stroke();

                          // Type Indicator Dot inside label
                          ctx.beginPath();
                          ctx.arc(boxX + 6, boxY + boxH/2, 2.5, 0, Math.PI*2);
                          ctx.fillStyle = color;
                          ctx.fill();

                          // Text
                          ctx.fillStyle = '#fff';
                          ctx.textAlign = 'left';
                          ctx.textBaseline = 'middle';
                          ctx.fillText(label, boxX + 12, boxY + boxH/2 + 1);
                      }
                  });
              });
          }

          // --- Waypoints & Path ---
          if (layers.waypoints && waypoints.length > 0) {
              ctx.beginPath();
              ctx.strokeStyle = (mode === FlightMode.AUTO_MISSION) ? '#22d3ee' : '#fbbf24';
              ctx.lineWidth = 2;
              ctx.setLineDash(isPlanning ? [] : [5, 5]);

              waypoints.forEach((wp, index) => {
                  const wpGeo = CoordinateService.pctToGeo(wp.x, wp.y);
                  const p = toScreen(wpGeo.lat, wpGeo.lon);
                  if (index === 0) ctx.moveTo(p.x, p.y);
                  else ctx.lineTo(p.x, p.y);
              });
              ctx.stroke();
              ctx.setLineDash([]);

              if (!isPip) {
                  waypoints.forEach((wp, index) => {
                      const wpGeo = CoordinateService.pctToGeo(wp.x, wp.y);
                      const p = toScreen(wpGeo.lat, wpGeo.lon);
                      
                      // WAYPOINT VISUALIZATION
                      // If it's a PHOTO action point, draw a camera icon or distinct marker
                      if (wp.action === 'PHOTO') {
                          ctx.fillStyle = '#ec4899'; // Pink for photo
                          // Draw rounded rect background
                          ctx.beginPath();
                          ctx.roundRect(p.x - 8, p.y - 6, 16, 12, 3);
                          ctx.fill();
                          // Draw lens circle
                          ctx.fillStyle = '#fff';
                          ctx.beginPath();
                          ctx.arc(p.x, p.y, 3, 0, Math.PI*2);
                          ctx.fill();
                      } else {
                          ctx.fillStyle = wp.type === 'SURVEY_GRID' ? '#a78bfa' : '#fbbf24';
                          ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
                      }
                      
                      // Heading Arrow (If available)
                      if (wp.heading !== undefined) {
                          const arrowLen = 15;
                          const rad = (wp.heading * Math.PI) / 180;
                          const hx = Math.sin(rad) * arrowLen;
                          const hy = -Math.cos(rad) * arrowLen;
                          
                          ctx.beginPath();
                          ctx.moveTo(p.x, p.y);
                          ctx.lineTo(p.x + hx, p.y + hy);
                          ctx.strokeStyle = '#a78bfa';
                          ctx.lineWidth = 1;
                          ctx.stroke();
                          
                          // Arrowhead
                          ctx.beginPath();
                          ctx.moveTo(p.x + hx, p.y + hy);
                          ctx.lineTo(p.x + hx - 3, p.y + hy + 3); 
                          ctx.stroke();
                          
                          // FOV Cone Visualization (If pitch is present, imply looking at something)
                          if (wp.gimbalPitch !== undefined) {
                              ctx.fillStyle = 'rgba(167, 139, 250, 0.1)';
                              ctx.beginPath();
                              ctx.moveTo(p.x, p.y);
                              ctx.arc(p.x, p.y, 30, rad - 0.3, rad + 0.3); // +/- approx 17 deg cone
                              ctx.fill();
                          }
                      }

                      // Label altitude if different
                      if (wp.alt && wp.alt !== 30) {
                          ctx.fillStyle = '#fff';
                          ctx.font = '9px monospace';
                          ctx.textAlign = 'right';
                          ctx.fillText(`${wp.alt}m`, p.x - 10, p.y - 8);
                      }
                      
                      // Label Speed if specified
                      if (wp.speed) {
                          ctx.fillStyle = '#22d3ee';
                          ctx.font = '9px monospace';
                          ctx.textAlign = 'left';
                          ctx.fillText(`${wp.speed}m/s`, p.x + 10, p.y - 8);
                      }

                      // Waypoint Label
                      if (zoomLevel > 0.8) {
                          ctx.fillStyle = '#fff';
                          ctx.font = '9px monospace';
                          ctx.textAlign = 'left';
                          ctx.fillText(wp.label || `WP ${wp.id}`, p.x + 8, p.y + 3);
                      }
                  });
              }
          }

          // --- Swarm Links ---
          if (layers.links) {
            const leader = drones.find(d => d.role === 'LEADER');
            if (leader) {
                const leaderGeo = CoordinateService.pctToGeo(leader.position.x, leader.position.y);
                const leaderP = toScreen(leaderGeo.lat, leaderGeo.lon);
                
                drones.forEach(drone => {
                    if (drone.id === leader.id) return;
                    const droneGeo = CoordinateService.pctToGeo(drone.position.x, drone.position.y);
                    const droneP = toScreen(droneGeo.lat, droneGeo.lon);
                    
                    const quality = drone.telemetry.linkStats.linkQuality;
                    const isWeak = quality < 40;
                    
                    // Draw Connection Line
                    ctx.beginPath();
                    ctx.moveTo(leaderP.x, leaderP.y);
                    ctx.lineTo(droneP.x, droneP.y);
                    ctx.strokeStyle = isWeak ? '#ef4444' : '#22d3ee'; 
                    ctx.lineWidth = 1;
                    
                    ctx.setLineDash([4, 4]);
                    ctx.lineDashOffset = -time * 15;
                    ctx.globalAlpha = Math.max(0.2, quality / 100 * 0.8);
                    ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.globalAlpha = 1.0;
                    
                    // Signal packet dot
                    const progress = (time * 0.5) % 1; 
                    const dotX = leaderP.x + (droneP.x - leaderP.x) * progress;
                    const dotY = leaderP.y + (droneP.y - leaderP.y) * progress;
                    ctx.beginPath();
                    ctx.arc(dotX, dotY, 2, 0, Math.PI * 2);
                    ctx.fillStyle = isWeak ? '#fbbf24' : '#22d3ee';
                    ctx.fill();
                });
            }
          }

          // --- Ruler Measurement ---
          if (isRulerActive && rulerPoint) {
              const selected = drones.find(d => d.id === selectedDroneId) || drones[0];
              if (selected) {
                  const droneGeo = CoordinateService.pctToGeo(selected.position.x, selected.position.y);
                  const startP = toScreen(droneGeo.lat, droneGeo.lon);
                  const endP = toScreen(rulerPoint.lat, rulerPoint.lon);

                  // Line
                  ctx.beginPath();
                  ctx.moveTo(startP.x, startP.y);
                  ctx.lineTo(endP.x, endP.y);
                  ctx.strokeStyle = '#f59e0b';
                  ctx.lineWidth = 2;
                  ctx.setLineDash([5, 3]);
                  ctx.stroke();
                  ctx.setLineDash([]);

                  // End Point Marker
                  ctx.beginPath();
                  ctx.moveTo(endP.x - 5, endP.y - 5); ctx.lineTo(endP.x + 5, endP.y + 5);
                  ctx.moveTo(endP.x + 5, endP.y - 5); ctx.lineTo(endP.x - 5, endP.y + 5);
                  ctx.lineWidth = 2;
                  ctx.stroke();

                  // Metrics
                  const startPct = selected.position;
                  const endPct = CoordinateService.geoToPct(rulerPoint.lat, rulerPoint.lon);
                  const dist = CoordinateService.calculateDistanceMeters(startPct.x, startPct.y, endPct.x, endPct.y);
                  const bearing = CoordinateService.calculateBearing(startP.x, startP.y, endP.x, endP.y);

                  // Label
                  const midX = (startP.x + endP.x) / 2;
                  const midY = (startP.y + endP.y) / 2;
                  const label = `${dist.toFixed(0)}m / ${bearing.toFixed(0)}°`;
                  
                  ctx.font = 'bold 11px monospace';
                  const m = ctx.measureText(label);
                  const p = 4;
                  
                  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
                  ctx.strokeStyle = '#f59e0b';
                  ctx.lineWidth = 1;
                  ctx.beginPath();
                  ctx.roundRect(midX - m.width/2 - p, midY - 10 - p, m.width + p*2, 20 + p*2, 4);
                  ctx.fill();
                  ctx.stroke();
                  
                  ctx.fillStyle = '#f59e0b';
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'middle';
                  ctx.fillText(label, midX, midY);
              }
          }

          // --- Drones & AI Brain ---
          drones.forEach(drone => {
              const droneGeo = CoordinateService.pctToGeo(drone.position.x, drone.position.y);
              const droneP = toScreen(droneGeo.lat, droneGeo.lon);
              const isSelected = drone.id === selectedDroneId;
              const isLeader = drone.role === 'LEADER';

              // Success Animation
              const animStart = successAnimationsRef.current.get(drone.id);
              if (animStart) {
                  const elapsed = Date.now() - animStart;
                  const duration = 2000;
                  if (elapsed < duration) {
                      const progress = elapsed / duration;
                      const radius = 20 + (progress * 50);
                      const alpha = 1 - progress;
                      ctx.beginPath(); ctx.arc(droneP.x, droneP.y, radius, 0, Math.PI * 2);
                      ctx.fillStyle = `rgba(16, 185, 129, ${alpha * 0.4})`; ctx.fill();
                      ctx.strokeStyle = `rgba(16, 185, 129, ${alpha})`; ctx.lineWidth = 2; ctx.stroke();
                  } else {
                      successAnimationsRef.current.delete(drone.id);
                  }
              }

              if (isSelected) {
                  // 1. Render AI Calculated Path (Green Dashed Line)
                  if (drone.telemetry.aiPath && drone.telemetry.aiPath.length > 0) {
                       ctx.beginPath();
                       drone.telemetry.aiPath.forEach((pt, i) => {
                           const ptGeo = CoordinateService.pctToGeo(pt.x, pt.y);
                           const ptScreen = toScreen(ptGeo.lat, ptGeo.lon);
                           if (i === 0) ctx.moveTo(droneP.x, droneP.y);
                           else ctx.lineTo(ptScreen.x, ptScreen.y);
                       });
                       ctx.strokeStyle = '#10b981'; // Green for AI Path
                       ctx.lineWidth = 2;
                       ctx.setLineDash([4, 4]);
                       ctx.stroke();
                       ctx.setLineDash([]);
                  }
                  
                  // 2. Render Adjusted Path (Enhanced Visualization)
                  if (drone.telemetry.adjustedPath && drone.telemetry.adjustedPath.length > 0) {
                       ctx.beginPath();
                       drone.telemetry.adjustedPath.forEach((pt, i) => {
                           const ptGeo = CoordinateService.pctToGeo(pt.x, pt.y);
                           const ptScreen = toScreen(ptGeo.lat, ptGeo.lon);
                           if (i === 0) ctx.moveTo(droneP.x, droneP.y);
                           ctx.lineTo(ptScreen.x, ptScreen.y);
                       });
                       
                       // Determine Style based on Decision
                       let strokeColor = '#f97316'; // Default Adjusted
                       let lineDash = [2, 4];
                       let lineWidth = 2;

                       if (drone.telemetry.aiDecision === 'OBSTACLE_AVOIDANCE') {
                           // Red/Amber Pulsing Line
                           const pulse = Math.sin(Date.now() / 200) * 0.5 + 0.5; // Fast pulse
                           strokeColor = `rgba(239, 68, 68, ${0.5 + pulse * 0.5})`; // Red to bright red
                           lineWidth = 3;
                           lineDash = [5, 3];
                       } else if (drone.telemetry.aiDecision === 'WIND_STABILIZATION') {
                           // Cyan/Blue Dashed
                           strokeColor = '#0ea5e9';
                           lineDash = [8, 4];
                       }

                       ctx.strokeStyle = strokeColor;
                       ctx.lineWidth = lineWidth;
                       ctx.setLineDash(lineDash);
                       ctx.stroke();
                       ctx.setLineDash([]);
                  }

                  // 4. Render AI Decision Text
                  if (!isPip && drone.telemetry.aiDecision && drone.telemetry.aiDecision !== 'IDLE') {
                      // ... existing label code
                      ctx.font = 'bold 10px monospace';
                      ctx.fillStyle = '#fff';
                      ctx.textAlign = 'center';
                      let bgColor = '#3b82f6';
                      if (drone.telemetry.aiDecision === 'OBSTACLE_AVOIDANCE') bgColor = '#ef4444';
                      else if (drone.telemetry.aiDecision === 'NFZ_AVOIDANCE') bgColor = '#f97316';
                      else if (drone.telemetry.aiDecision === 'WIND_STABILIZATION') bgColor = '#a855f7';
                      
                      const text = `AI: ${drone.telemetry.aiDecision}`;
                      const textWidth = ctx.measureText(text).width;
                      
                      ctx.fillStyle = bgColor;
                      ctx.fillRect(droneP.x - textWidth/2 - 4, droneP.y - 35, textWidth + 8, 14);
                      ctx.fillStyle = '#fff';
                      ctx.fillText(text, droneP.x, droneP.y - 25);

                      // NEW: Render Reason
                      if (drone.telemetry.aiDecisionReason) {
                          ctx.font = '9px monospace';
                          const reasonText = drone.telemetry.aiDecisionReason;
                          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                          ctx.fillText(reasonText, droneP.x, droneP.y - 14);
                      }
                  }

                  // EXPERT UPGRADE: VELOCITY VECTOR HUD
                  if (!isPip && drone.telemetry.velocity && (Math.abs(drone.telemetry.velocity.x) > 0.1 || Math.abs(drone.telemetry.velocity.y) > 0.1)) {
                      // Calculate screen vector from velocity (North/East logic inversion)
                      // Velocity X is East, Y is North (NED usually Z down, but let's stick to our map logic)
                      // Our Map: X+ is East, Y+ is South
                      // So Map Vector X = Vel X, Map Vector Y = -Vel Y
                      const velScale = 15.0; // Visual scale
                      const vecX = drone.telemetry.velocity.x * velScale;
                      const vecY = -drone.telemetry.velocity.y * velScale; 
                      
                      ctx.beginPath();
                      ctx.moveTo(droneP.x, droneP.y);
                      ctx.lineTo(droneP.x + vecX, droneP.y + vecY);
                      ctx.strokeStyle = '#22d3ee'; // Cyan for velocity vector
                      ctx.lineWidth = 2;
                      ctx.stroke();
                      
                      // Arrowhead
                      const angle = Math.atan2(vecY, vecX);
                      const headLen = 6;
                      ctx.beginPath();
                      ctx.moveTo(droneP.x + vecX, droneP.y + vecY);
                      ctx.lineTo(droneP.x + vecX - headLen * Math.cos(angle - Math.PI / 6), droneP.y + vecY - headLen * Math.sin(angle - Math.PI / 6));
                      ctx.moveTo(droneP.x + vecX, droneP.y + vecY);
                      ctx.lineTo(droneP.x + vecX - headLen * Math.cos(angle + Math.PI / 6), droneP.y + vecY - headLen * Math.sin(angle + Math.PI / 6));
                      ctx.stroke();
                      
                      // Label Speed
                      ctx.fillStyle = '#22d3ee';
                      ctx.font = '9px monospace';
                      ctx.fillText(`${drone.telemetry.speed.toFixed(1)} m/s`, droneP.x + vecX + 5, droneP.y + vecY);
                  }
              }

              // Drone Icon
              ctx.save();
              ctx.translate(droneP.x, droneP.y);
              ctx.rotate((drone.telemetry.yaw * Math.PI) / 180);
              ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8); ctx.closePath();
              if (mode === FlightMode.RTL) ctx.fillStyle = '#f87171';
              else if (isLeader) ctx.fillStyle = '#fbbf24';
              else ctx.fillStyle = '#06b6d4';
              ctx.fill();
              if (isSelected) {
                  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
                  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.strokeStyle = isLeader ? '#fbbf24' : '#22d3ee';
                  ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.stroke();
              } else {
                  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
              }
              ctx.restore();

              if (isLeader && !isPip) {
                  ctx.fillStyle = '#fbbf24'; ctx.textAlign = 'center'; ctx.font = '12px sans-serif'; ctx.fillText("★", droneP.x, droneP.y - 15);
              }
              if (!isPip && (isSelected || zoomLevel > 1.5)) {
                  ctx.fillStyle = baseMap === 'LIGHT' ? '#334155' : (isSelected ? '#fff' : 'rgba(255,255,255,0.7)');
                  ctx.font = '9px monospace'; ctx.textAlign = 'center'; ctx.fillText(drone.callsign, droneP.x, droneP.y + 18);
              }
          });
      } catch (e) {
          // Render error suppression
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();
    return () => {
        cancelAnimationFrame(animationFrameId);
        resizeObserver.disconnect();
    };
  }, [baseMap, layers, selectedTargetId, viewMode, obstacles, isRulerActive, rulerPoint, isDrawing, polygonPoints, forcedViewCenter]); 

  // --- Unified Pointer Event Handling (Touch + Mouse) ---
  
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (isPip) return;
      // Capture Pointer to track movement even outside div
      (e.target as Element).setPointerCapture(e.pointerId);
      
      setIsDragging(true);
      setLastMousePos({ x: e.clientX, y: e.clientY });
      pointerStartPosRef.current = { x: e.clientX, y: e.clientY };
      
      // Stop following drone if user interacts manually
      if (isFollowingDrone) setIsFollowingDrone(false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isPip && containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          mousePosRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };

          // Hover Logic (Only for mouse really, but safe for touch)
          if (!isDragging && e.pointerType === 'mouse') {
              const mx = e.clientX - rect.left;
              const my = e.clientY - rect.top;
              const width = rect.width;
              const height = rect.height;
              const basePixelsPerMeter = width / 1000;
              const currentScale = basePixelsPerMeter * zoomLevel;

              let cursor = (isPlanning || isRulerActive || isDrawing) ? 'crosshair' : 'move';

              // Check Waypoint Hover
              if (layers.waypoints) {
                  for (const wp of waypoints) {
                      const wpGeo = CoordinateService.pctToGeo(wp.x, wp.y);
                      const p = CoordinateService.geoToScreen(wpGeo.lat, wpGeo.lon, viewCenter.lat, viewCenter.lon, currentScale, width, height);
                      if (Math.sqrt(Math.pow(mx - p.x, 2) + Math.pow(my - p.y, 2)) < 15) {
                          cursor = 'pointer';
                          break;
                      }
                  }
              }
              // Check Target Hover
              if (layers.targets) {
                  for (const drone of drones) {
                      if (!drone.telemetry.aiTargets) continue;
                      for (const t of drone.telemetry.aiTargets) {
                          const p = CoordinateService.geoToScreen(t.geo.lat, t.geo.lon, viewCenter.lat, viewCenter.lon, currentScale, width, height);
                          if (Math.sqrt(Math.pow(mx - p.x, 2) + Math.pow(my - p.y, 2)) < 24) {
                              cursor = 'pointer';
                              break;
                          }
                      }
                  }
              }

              containerRef.current.style.cursor = cursor;
          }
      }

      // Dragging Logic
      if (isDragging && lastMousePos) {
          const dx = e.clientX - lastMousePos.x;
          const dy = e.clientY - lastMousePos.y;
          
          const width = containerRef.current?.clientWidth || 800;
          const basePixelsPerMeter = width / 1000; 
          const currentScale = basePixelsPerMeter * zoomLevel;
          
          const metersX = -dx / currentScale; 
          const metersY = dy / currentScale; 
          
          const dLat = metersY / 111320;
          const dLon = metersX / (111320 * Math.cos(viewCenter.lat * Math.PI / 180));
          
          setViewCenter(prev => ({ lat: prev.lat + dLat, lon: prev.lon + dLon }));
          setLastMousePos({ x: e.clientX, y: e.clientY });
      }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      (e.target as Element).releasePointerCapture(e.pointerId);
      setIsDragging(false);
      setLastMousePos(null);

      // Check if it was a Tap/Click (minimal movement)
      if (pointerStartPosRef.current && !isPip) {
          const dx = e.clientX - pointerStartPosRef.current.x;
          const dy = e.clientY - pointerStartPosRef.current.y;
          const dist = Math.sqrt(dx*dx + dy*dy);

          if (dist < 10 && containerRef.current) {
               // IT IS A TAP!
               const rect = containerRef.current.getBoundingClientRect();
               const mx = e.clientX - rect.left;
               const my = e.clientY - rect.top;
               const width = rect.width;
               const height = rect.height;
               const basePixelsPerMeter = width / 1000; 
               const currentScale = basePixelsPerMeter * zoomLevel;

               // Drawing Polygon?
               if (isDrawing) {
                   const clickGeo = CoordinateService.screenToGeo(mx, my, viewCenter.lat, viewCenter.lon, currentScale, width, height);
                   if (props.onMapBackgroundClick) props.onMapBackgroundClick(clickGeo.lat, clickGeo.lon); 
                   return;
               }

               // 1. Check Target Click (Higher Priority)
               let clickedTargetId = null;
               if (layers.targets) {
                   for (const drone of drones) {
                       if (!drone.telemetry.aiTargets) continue;
                       for (const t of drone.telemetry.aiTargets) {
                            const p = CoordinateService.geoToScreen(t.geo.lat, t.geo.lon, viewCenter.lat, viewCenter.lon, currentScale, width, height);
                            if (Math.sqrt(Math.pow(mx - p.x, 2) + Math.pow(my - p.y, 2)) < 30) {
                                clickedTargetId = t.id;
                                break;
                            }
                       }
                       if (clickedTargetId) break;
                   }
               }

               if (clickedTargetId && onSelectTarget) {
                   onSelectTarget(clickedTargetId === selectedTargetId ? null : clickedTargetId);
                   return;
               }

               // 2. Check Drone Click
               let clickedDroneId = null;
               for (const drone of drones) {
                   const droneGeo = CoordinateService.pctToGeo(drone.position.x, drone.position.y);
                   const p = CoordinateService.geoToScreen(droneGeo.lat, droneGeo.lon, viewCenter.lat, viewCenter.lon, currentScale, width, height);
                   if (Math.sqrt(Math.pow(mx - p.x, 2) + Math.pow(my - p.y, 2)) < 30) { // Larger hit area for touch
                       clickedDroneId = drone.id; 
                       break; 
                   }
               }

               if (clickedDroneId) {
                   onSelectDrone(clickedDroneId);
                   if (onSelectTarget) onSelectTarget(null); 
                   return;
               }

               // 3. Ruler Click
               if (isRulerActive) {
                   const clickGeo = CoordinateService.screenToGeo(mx, my, viewCenter.lat, viewCenter.lon, currentScale, width, height);
                   setRulerPoint(clickGeo);
                   return;
               }

               // 4. Waypoint Click Detection
               if (layers.waypoints) {
                   for (const wp of waypoints) {
                       const wpGeo = CoordinateService.pctToGeo(wp.x, wp.y);
                       const p = CoordinateService.geoToScreen(wpGeo.lat, wpGeo.lon, viewCenter.lat, viewCenter.lon, currentScale, width, height);
                       if (Math.sqrt(Math.pow(mx - p.x, 2) + Math.pow(my - p.y, 2)) < 20) {
                           if (props.onWaypointClick) {
                               props.onWaypointClick(wp.id);
                               return;
                           }
                       }
                   }
               }

               // 5. Background Click
               const clickGeo = CoordinateService.screenToGeo(mx, my, viewCenter.lat, viewCenter.lon, currentScale, width, height);
               const clickPct = CoordinateService.geoToPct(clickGeo.lat, clickGeo.lon);
               
               if (isPlanning && props.onMapBackgroundClick) {
                   props.onMapBackgroundClick(clickPct.x, clickPct.y);
               } else if (onSelectTarget) {
                   onSelectTarget(null); // Deselect if clicking empty space
               }
          }
      }
      pointerStartPosRef.current = null;
  };
  
  const handleWheel = (e: React.WheelEvent) => {
      if (isPip) return;
      handleZoom(e.deltaY > 0 ? 'OUT' : 'IN');
  };

  const selectedDrone = (drones && drones.length > 0) ? (drones.find(d => d.id === selectedDroneId) || drones[0]) : null;
  const selectedTargetData = (selectedTargetId && drones) ? drones.flatMap(d => d.telemetry.aiTargets || []).find(t => t.id === selectedTargetId) : null;

  return (
    <div 
        ref={containerRef} 
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        className={`relative overflow-hidden touch-none ${isPlanning || isRulerActive || isDrawing ? 'cursor-crosshair' : 'cursor-move'} transition-all duration-300 group ${className} ${
            geofenceStatus === 'BREACHED' && !isPip ? 'border-4 border-red-500 shadow-[inset_0_0_50px_rgba(239,68,68,0.5)]' : ''
        }`}
    >
        {/* Hidden File Input for Model Import */}
        <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept=".gltf,.glb,.obj" 
            className="hidden" 
        />

        {/* Wind HUD Overlay */}
        {!isPip && layers.wind && (
             <div className={`absolute top-4 right-20 z-10 backdrop-blur border rounded-lg p-2 flex items-center gap-2 shadow-lg h-10 transition-colors ${isSensorLive ? 'bg-emerald-950/80 border-emerald-500/50' : 'bg-slate-900/80 border-slate-700'}`}>
                 <div className={`text-[10px] font-bold uppercase flex items-center gap-1 ${isSensorLive ? 'text-emerald-400' : 'text-slate-400'}`}>
                     {isSensorLive ? <RadioReceiver className="w-3 h-3 animate-pulse" /> : <WindIcon className="w-3 h-3" />}
                 </div>
                 <div className={`relative w-6 h-6 flex items-center justify-center border rounded-full ${isSensorLive ? 'border-emerald-500/50' : 'border-slate-700'}`}>
                      <Navigation 
                        className={`w-4 h-4 ${isSensorLive ? 'text-emerald-400' : 'text-cyan-500'}`} 
                        style={{ transform: `rotate(${windDirection}deg)` }} 
                        fill="currentColor"
                      />
                 </div>
                 <div className="flex flex-col leading-none">
                     <div className={`text-xs font-mono font-bold ${isSensorLive ? 'text-emerald-400' : 'text-white'}`}>{windSpeed.toFixed(1)} <span className="text-[8px] text-slate-500">m/s</span></div>
                 </div>
             </div>
        )}

        {/* Target Detail Overlay */}
        {selectedTargetData && !isPip && (
            <div className="absolute bottom-24 left-4 z-30 bg-slate-900/90 border border-slate-700 p-4 rounded-lg shadow-xl backdrop-blur max-w-xs animate-in slide-in-from-bottom-2 pointer-events-auto">
                 <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-white flex items-center gap-2 text-sm"><Target className="w-4 h-4 text-red-500" /> 目标详情 (Target #{selectedTargetData.id})</h3>
                    <button onClick={() => onSelectTarget && onSelectTarget(null)} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
                 </div>
                 <div className="space-y-2 text-xs">
                     <div className="flex justify-between"><span className="text-slate-400">类型:</span><span className={`font-bold ${selectedTargetData.type === 'HOSTILE' ? 'text-red-500' : selectedTargetData.type === 'FRIENDLY' ? 'text-emerald-500' : 'text-yellow-500'}`}>{selectedTargetData.type}</span></div>
                     <div className="flex justify-between"><span className="text-slate-400">类别:</span><span className="text-white">{selectedTargetData.label}</span></div>
                     <div className="flex justify-between"><span className="text-slate-400">距离:</span><span className="font-mono text-cyan-400">{selectedTargetData.distance.toFixed(1)}m</span></div>
                     <div className="flex justify-between"><span className="text-slate-400">置信度:</span><span className="font-mono text-white">{(selectedTargetData.confidence * 100).toFixed(0)}%</span></div>
                     <div className="flex justify-between"><span className="text-slate-400">坐标:</span><span className="font-mono text-slate-300">{selectedTargetData.geo.lat.toFixed(6)}, {selectedTargetData.geo.lon.toFixed(6)}</span></div>
                 </div>
            </div>
        )}
        
        {/* Layer Toggle Button */}
        <div className="absolute top-4 right-4 z-10 pointer-events-auto">
            <button 
                onClick={() => setShowLayerMenu(!showLayerMenu)}
                className={`p-2 rounded-lg shadow-lg border transition-all ${showLayerMenu ? 'bg-cyan-900/80 border-cyan-500 text-white' : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-white'}`}
            >
                <Layers className="w-5 h-5" />
            </button>
            
            {showLayerMenu && (
                <div className="absolute top-12 right-0 bg-slate-900/95 border border-slate-700 rounded-lg shadow-xl p-3 w-48 backdrop-blur-sm animate-in slide-in-from-top-2">
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-2 px-1">Base Map</div>
                    <div className="flex gap-1 mb-3">
                        <button onClick={() => setBaseMap('TACTICAL')} className={`flex-1 py-1 text-[10px] rounded border ${baseMap === 'TACTICAL' ? 'bg-cyan-900/50 border-cyan-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>TACTICAL</button>
                        <button onClick={() => setBaseMap('LIGHT')} className={`flex-1 py-1 text-[10px] rounded border ${baseMap === 'LIGHT' ? 'bg-slate-200 border-slate-300 text-slate-900' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>LIGHT</button>
                        <button onClick={() => setBaseMap('SATELLITE')} className={`flex-1 py-1 text-[10px] rounded border ${baseMap === 'SATELLITE' ? 'bg-emerald-900/50 border-emerald-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>SAT</button>
                    </div>
                    
                    <div className="h-px bg-slate-800 my-2"></div>
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-2 px-1">Overlays</div>
                    <div className="space-y-1">
                        {Object.entries(layers).map(([key, active]) => (
                            <button 
                                key={key}
                                onClick={() => toggleLayer(key as keyof typeof layers)}
                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs transition-colors ${active ? 'bg-slate-800 text-cyan-400' : 'text-slate-500 hover:bg-slate-800/50'}`}
                            >
                                <span className="uppercase font-mono">{key}</span>
                                <div className={`w-2 h-2 rounded-full ${active ? 'bg-cyan-400' : 'bg-slate-600'}`}></div>
                            </button>
                        ))}
                    </div>
                    
                    <div className="h-px bg-slate-800 my-2"></div>
                    
                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-2 px-1">Digital Twin</div>
                    <div className="flex gap-1 mb-2">
                        <button 
                            onClick={() => setIsCityVisible(!isCityVisible)} 
                            disabled={viewMode !== '3D'}
                            className={`flex-1 flex items-center justify-between px-2 py-1.5 rounded text-xs transition-colors ${isCityVisible && viewMode === '3D' ? 'bg-purple-900/50 text-purple-300' : 'text-slate-500 hover:bg-slate-800/50'}`}
                        >
                            <span>3D ENV</span>
                            {isLoadingCity ? <div className="w-2 h-2 rounded-full bg-purple-500 animate-ping"></div> : <div className={`w-2 h-2 rounded-full ${isCityVisible ? 'bg-purple-500' : 'bg-slate-600'}`}></div>}
                        </button>
                        <button 
                            onClick={handleUploadModelClick}
                            disabled={viewMode !== '3D'}
                            className="p-1.5 rounded bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
                            title="Import .obj/.gltf Model"
                        >
                            <Upload className="w-3 h-3" />
                        </button>
                    </div>

                    <div className="h-px bg-slate-800 my-2"></div>
                    <button onClick={() => setViewMode(viewMode === '2D' ? '3D' : '2D')} className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-bold flex items-center justify-center gap-2">
                        {viewMode === '2D' ? <Box className="w-3 h-3" /> : <MapIcon className="w-3 h-3" />}
                        SWITCH TO {viewMode === '2D' ? '3D VIEW' : '2D MAP'}
                    </button>
                </div>
            )}
        </div>

        {/* 3D Canvas Layer */}
        <canvas ref={threeCanvasRef} className={`absolute inset-0 z-0 pointer-events-none transition-opacity duration-500 ${viewMode === '3D' ? 'opacity-100' : 'opacity-0'}`} />
        
        {/* 2D Canvas Layer */}
        <canvas ref={canvasRef} className={`absolute inset-0 z-0 transition-opacity duration-500 ${viewMode === '2D' ? 'opacity-100' : 'opacity-0'}`} />

        {/* Search Bar - Moved to Bottom Left */}
        {!isPip && (
            <div className="absolute bottom-6 left-4 z-10 w-64 pointer-events-auto">
                <div className="relative">
                    <input 
                        type="text" 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search location..." 
                        className="w-full bg-slate-900/80 backdrop-blur border border-slate-700 rounded-lg py-2 pl-9 pr-3 text-xs text-white focus:outline-none focus:border-cyan-500 transition-colors"
                    />
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2" />
                    {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-2 top-2 text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>}
                </div>
                {showResults && searchResults.length > 0 && (
                    <div className="absolute bottom-full left-0 w-full mb-2 bg-slate-900 border border-slate-700 rounded-lg shadow-xl overflow-hidden animate-in slide-in-from-bottom-2">
                        {searchResults.map(res => (
                            <button 
                                key={res.id} 
                                onClick={() => handleSelectLocation(res)}
                                className="w-full text-left px-4 py-2 hover:bg-slate-800 border-b border-slate-800 last:border-0"
                            >
                                <div className="text-xs font-bold text-white">{res.name}</div>
                                <div className="text-[10px] text-slate-500 truncate">{res.address}</div>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        )}

        {/* Map Controls - Moved to Top Left */}
        {!isPip && (
            <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 pointer-events-auto">
                <button 
                    onClick={handleCenterOnDrone} 
                    className={`p-2 backdrop-blur border rounded-lg transition-all shadow-lg ${isFollowingDrone ? 'bg-cyan-900/50 border-cyan-500 text-cyan-400 shadow-cyan-900/20' : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-cyan-400 hover:border-cyan-500'}`} 
                    title="Center on Drone"
                >
                    {isFollowingDrone ? <LocateFixed className="w-5 h-5" /> : <Locate className="w-5 h-5" />}
                </button>
                <button 
                    onClick={() => setIsRulerActive(!isRulerActive)} 
                    className={`p-2 bg-slate-900/80 backdrop-blur border border-slate-700 rounded-lg transition-all shadow-lg ${isRulerActive ? 'text-amber-400 border-amber-500' : 'text-slate-400 hover:text-white'}`} 
                    title="Measure Distance"
                >
                    <Ruler className="w-5 h-5" />
                </button>
                <div className="flex flex-col bg-slate-900/80 backdrop-blur border border-slate-700 rounded-lg overflow-hidden shadow-lg">
                    <button onClick={() => handleZoom('IN')} className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white border-b border-slate-700"><ZoomIn className="w-5 h-5" /></button>
                    <button onClick={() => handleZoom('OUT')} className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white"><ZoomOut className="w-5 h-5" /></button>
                </div>
            </div>
        )}
    </div>
  );
};