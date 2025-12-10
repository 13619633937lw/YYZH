
import React, { useEffect, useRef, useState } from 'react';
import { 
  Target, X, Aperture, Brain, Scan, Camera, RotateCcw, 
  MoveHorizontal, MoveVertical, CheckCircle2, 
  ZoomIn, Settings, Sun, Moon, Palette,
  Video, Download, Loader2, Ruler
} from 'lucide-react';
import { TelemetryData, PayloadData, TriggerMode } from '../types';
import { CameraControl } from './CameraControl';
import * as THREE from 'three';

interface VideoFeedProps {
  telemetry: TelemetryData;
  className?: string;
  isPip?: boolean;
  onGimbalControl?: (update: Partial<PayloadData>) => void;
  onSyncSwarm?: () => void;
  droneId?: string;
  selectedTargetId?: number | null;
  onSelectTarget?: (id: number | null) => void;
}

type SaveStatus = 'NONE' | 'SAVING' | 'SAVED';

export const VideoFeed: React.FC<VideoFeedProps> = ({ telemetry, className = '', isPip = false, onGimbalControl, onSyncSwarm, droneId = '01', selectedTargetId, onSelectTarget }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hud3dContainerRef = useRef<HTMLDivElement>(null); 
  
  const telemetryRef = useRef(telemetry);
  const trackedObjectIdRef = useRef<number | null>(null);
  
  useEffect(() => { telemetryRef.current = telemetry; }, [telemetry]);
  useEffect(() => { trackedObjectIdRef.current = selectedTargetId || null; }, [selectedTargetId]);

  // --- LOCAL CONTROL STATE (Smooth Interaction) ---
  const [localGimbal, setLocalGimbal] = useState({ pitch: 0, yaw: 0, zoom: 1 });
  const [isInteracting, setIsInteracting] = useState({ pitch: false, yaw: false, zoom: false });

  // Sync local state with telemetry ONLY when not interacting
  useEffect(() => {
      setLocalGimbal(prev => ({
          pitch: isInteracting.pitch ? prev.pitch : telemetry.payload.gimbalPitch,
          yaw: isInteracting.yaw ? prev.yaw : telemetry.payload.gimbalYaw,
          zoom: isInteracting.zoom ? prev.zoom : telemetry.payload.zoomLevel,
      }));
  }, [telemetry.payload.gimbalPitch, telemetry.payload.gimbalYaw, telemetry.payload.zoomLevel, isInteracting]);

  // ROI State
  const [isRoiEnabled, setIsRoiEnabled] = useState(false);
  const [isRoiEditing, setIsRoiEditing] = useState(false);
  const [roiBox, setRoiBox] = useState({ x: 40, y: 40, w: 20, h: 20 }); 
  const roiBoxRef = useRef(roiBox);
  const roiDragRef = useRef<{ startX: number, startY: number, initialBox: typeof roiBox, mode: 'MOVE' | 'RESIZE' | 'NONE', handle?: string }>({ startX: 0, startY: 0, initialBox: {x:0,y:0,w:0,h:0}, mode: 'NONE' });

  useEffect(() => { roiBoxRef.current = roiBox; }, [roiBox]);

  // LRF State
  const [isLrfActive, setIsLrfActive] = useState(false);
  const [lrfTarget, setLrfTarget] = useState<{x: number, y: number, slant: number, horizontal: number, el: number} | null>(null);

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('NONE');
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // AI State
  const [isAiEnabled, setIsAiEnabled] = useState(true);
  const isAiEnabledRef = useRef(isAiEnabled);
  useEffect(() => { isAiEnabledRef.current = isAiEnabled; }, [isAiEnabled]);
  
  // Settings Panel State
  const [isCameraControlOpen, setIsCameraControlOpen] = useState(false);

  const { triggerMode, cameraInput, exposure, focus, focusMode } = telemetry.payload;

  // Auto-center Yaw Logic (Reset timer on local interaction)
  const lastYawInteractionRef = useRef<number>(Date.now());

  const handleControlChange = (key: 'gimbalPitch' | 'gimbalYaw' | 'zoomLevel', val: number) => {
      // Update local state immediately for smooth UI
      const stateKey = key === 'gimbalPitch' ? 'pitch' : key === 'gimbalYaw' ? 'yaw' : 'zoom';
      setIsInteracting(prev => ({ ...prev, [stateKey]: true }));
      setLocalGimbal(prev => ({ ...prev, [stateKey]: val }));
      
      // Update activity timer
      if (key === 'gimbalYaw') lastYawInteractionRef.current = Date.now();
      
      // Send command
      if (onGimbalControl) onGimbalControl({ [key]: val });
  };

  const handleControlRelease = (key: 'gimbalPitch' | 'gimbalYaw' | 'zoomLevel') => {
      const stateKey = key === 'gimbalPitch' ? 'pitch' : key === 'gimbalYaw' ? 'yaw' : 'zoom';
      setIsInteracting(prev => ({ ...prev, [stateKey]: false }));
  };

  // Recording Timer
  useEffect(() => {
      let interval: ReturnType<typeof setInterval>;
      if (isRecording) {
          interval = setInterval(() => {
              setRecordingTime(prev => prev + 1);
          }, 1000);
      }
      return () => clearInterval(interval);
  }, [isRecording]);

  // Cleanup recording on unmount
  useEffect(() => {
      return () => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
              mediaRecorderRef.current.stop();
          }
      };
  }, []);

  const getSupportedMimeType = () => {
      const types = [
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/webm;codecs=h264',
          'video/webm',
          'video/mp4'
      ];
      return types.find(t => MediaRecorder.isTypeSupported(t)) || '';
  };

  const startRecording = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const mimeType = getSupportedMimeType();
      if (!mimeType) {
          console.error("MediaRecorder not supported or no supported mime type found.");
          alert("Recording not supported on this browser.");
          return;
      }

      try {
          const stream = canvas.captureStream(30); // 30 FPS
          const mediaRecorder = new MediaRecorder(stream, { mimeType });
          
          chunksRef.current = [];
          mediaRecorder.ondataavailable = (e) => {
              if (e.data.size > 0) chunksRef.current.push(e.data);
          };

          mediaRecorder.onstop = () => {
              const blob = new Blob(chunksRef.current, { type: mimeType.split(';')[0] });
              const url = URL.createObjectURL(blob);
              setRecordedVideoUrl(url);
              setSaveStatus('SAVED');
              setTimeout(() => {
                 setSaveStatus(prev => prev === 'SAVED' ? 'NONE' : prev);
              }, 3000);
          };

          mediaRecorder.start();
          mediaRecorderRef.current = mediaRecorder;
          setIsRecording(true);
          setRecordingTime(0);
          setSaveStatus('NONE');
          setRecordedVideoUrl(null);
      } catch (e) {
          console.error("Failed to start recording:", e);
      }
  };

  const stopRecording = () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
          setIsRecording(false);
          setSaveStatus('SAVING');
      }
  };

  const downloadRecording = () => {
      if (recordedVideoUrl) {
          const a = document.createElement('a');
          a.href = recordedVideoUrl;
          a.download = `mission_rec_${new Date().toISOString().replace(/:/g, '-')}.webm`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      }
  };

  const formatTime = (seconds: number) => {
      const m = Math.floor(seconds / 60).toString().padStart(2, '0');
      const s = (seconds % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
  };

  // Smoothing State for Tracked Object
  const smoothedTrackedObjectRef = useRef<{x: number, y: number, w: number, h: number} | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    smoothedTrackedObjectRef.current = null;
  }, [selectedTargetId]);

  const getFilterStyle = () => {
    const focusBlurPx = focusMode === 'MANUAL' ? (1.0 - focus) * 4 : 0;
    const brightnessPct = 100 * Math.pow(2, exposure); 
    const baseBlur = `blur(${focusBlurPx}px)`;
    
    switch (cameraInput) {
        case 'IR':
            return `sepia(100%) hue-rotate(90deg) saturate(150%) brightness(${brightnessPct}%) contrast(120%) ${baseBlur}`;
        case 'THERMAL':
            return `url(#thermal-gradient) contrast(150%) brightness(${brightnessPct}%) ${baseBlur}`;
        case 'RGB':
        default:
            return `brightness(${brightnessPct}%) contrast(105%) saturate(110%) ${baseBlur}`;
    }
  };

  const detectedTargets = isAiEnabled ? telemetry.aiTargets : [];

  // ROI Mouse Handlers
  const handleRoiMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!isRoiEditing) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      
      const roiPx = {
          x: (roiBox.x / 100) * rect.width,
          y: (roiBox.y / 100) * rect.height,
          w: (roiBox.w / 100) * rect.width,
          h: (roiBox.h / 100) * rect.height
      };
      
      const handleSize = 10;
      let mode: 'MOVE' | 'RESIZE' | 'NONE' = 'NONE';
      let handle = '';

      if (
          mouseX >= roiPx.x + roiPx.w - handleSize && mouseX <= roiPx.x + roiPx.w + handleSize &&
          mouseY >= roiPx.y + roiPx.h - handleSize && mouseY <= roiPx.y + roiPx.h + handleSize
      ) {
          mode = 'RESIZE';
          handle = 'SE';
      }
      else if (
          mouseX >= roiPx.x && mouseX <= roiPx.x + roiPx.w &&
          mouseY >= roiPx.y && mouseY <= roiPx.y + roiPx.h
      ) {
          mode = 'MOVE';
      }

      if (mode !== 'NONE') {
          roiDragRef.current = {
              startX: mouseX,
              startY: mouseY,
              initialBox: { ...roiBox },
              mode,
              handle
          };
      }
  };

  const handleRoiMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      if (isRoiEditing && roiDragRef.current.mode === 'NONE') {
           const roiPx = {
              x: (roiBox.x / 100) * rect.width,
              y: (roiBox.y / 100) * rect.height,
              w: (roiBox.w / 100) * rect.width,
              h: (roiBox.h / 100) * rect.height
          };
          const handleSize = 10;
          if (
              mouseX >= roiPx.x + roiPx.w - handleSize && mouseX <= roiPx.x + roiPx.w + handleSize &&
              mouseY >= roiPx.y + roiPx.h - handleSize && mouseY <= roiPx.y + roiPx.h + handleSize
          ) {
              canvas.style.cursor = 'nwse-resize';
          } else if (
              mouseX >= roiPx.x && mouseX <= roiPx.x + roiPx.w &&
              mouseY >= roiPx.y && mouseY <= roiPx.y + roiPx.h
          ) {
              canvas.style.cursor = 'move';
          } else {
              canvas.style.cursor = isLrfActive ? 'crosshair' : 'default';
          }
      } else if (isLrfActive && !isRoiEditing) {
          canvas.style.cursor = 'crosshair';
      }

      if (isRoiEditing && roiDragRef.current.mode !== 'NONE') {
          const dxPx = mouseX - roiDragRef.current.startX;
          const dyPx = mouseY - roiDragRef.current.startY;
          
          const dxPct = (dxPx / rect.width) * 100;
          const dyPct = (dyPx / rect.height) * 100;
          
          let newBox = { ...roiDragRef.current.initialBox };
          
          if (roiDragRef.current.mode === 'MOVE') {
              newBox.x = Math.max(0, Math.min(100 - newBox.w, newBox.x + dxPct));
              newBox.y = Math.max(0, Math.min(100 - newBox.h, newBox.y + dyPct));
          } else if (roiDragRef.current.mode === 'RESIZE') {
              newBox.w = Math.max(5, Math.min(100 - newBox.x, newBox.w + dxPct));
              newBox.h = Math.max(5, Math.min(100 - newBox.y, newBox.h + dyPct));
          }
          setRoiBox(newBox);
      }
  };

  const handleRoiMouseUp = () => {
      roiDragRef.current.mode = 'NONE';
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isRoiEditing) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();

      // Tactical Rangefinder (LRF) Logic
      if (isLrfActive) {
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          
          const fovV = 40 / localGimbal.zoom; // Use local zoom
          const cy = rect.height / 2;
          const pctY = (y - cy) / (rect.height / 2);
          const angleOffset = -pctY * (fovV / 2);
          const totalPitch = localGimbal.pitch + angleOffset;
          
          let slant = 0;
          let horizontal = 0;
          
          if (totalPitch >= -0.5 && telemetry.altitude > 1) { 
               slant = 9999;
               horizontal = 9999;
          } else if (telemetry.altitude < 0.5) {
               slant = 0;
               horizontal = 0;
          } else {
               const depression = Math.abs(totalPitch) * (Math.PI / 180);
               slant = telemetry.altitude / Math.sin(depression);
               horizontal = telemetry.altitude / Math.tan(depression);
          }
          
          setLrfTarget({
              x: (x / rect.width) * 100,
              y: (y / rect.height) * 100,
              slant,
              horizontal,
              el: totalPitch
          });
          return;
      }

      if (!isAiEnabled || isPip) return;
      
      const width = canvas.width;
      const height = canvas.height;
      const pixelsPerDegree = 5;
      const pitchShift = localGimbal.pitch * pixelsPerDegree; // Use local pitch
      const yawShift = localGimbal.yaw * pixelsPerDegree * 2; // Use local yaw
      
      const cx = width / 2;
      const cy = height / 2;
      const mx = (e.clientX - rect.left);
      const my = (e.clientY - rect.top);
      
      const ix = (mx - cx) / localGimbal.zoom + cx;
      const iy = (my - cy) / localGimbal.zoom + cy;

      let clickedId = null;

      for (const t of detectedTargets) {
          const tx = ((t.x / 100) * width) - yawShift;
          const ty = ((t.y / 100) * height) + pitchShift;
          const tw = (t.w / 100) * width;
          const th = (t.h / 100) * height;
          
          if (ix >= tx - tw/2 && ix <= tx + tw/2 && iy >= ty - th/2 && iy <= ty + th/2) {
              clickedId = t.id;
              break;
          }
      }
      
      if (onSelectTarget) {
          onSelectTarget(clickedId === selectedTargetId ? null : clickedId);
      }
  };

  // --- THREE.JS ATTITUDE INDICATOR (ARTIFICIAL HORIZON) ---
  useEffect(() => {
      if (isPip || !hud3dContainerRef.current) return;
      const width = 128; 
      const height = 128;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, width/height, 0.1, 1000);
      camera.position.set(0, 1.5, 4);
      camera.lookAt(0, 0, 0);

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);
      hud3dContainerRef.current.appendChild(renderer.domElement);

      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      scene.add(ambientLight);
      const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
      dirLight.position.set(1, 2, 1);
      scene.add(dirLight);

      // Drone Group
      const droneGroup = new THREE.Group();
      scene.add(droneGroup);

      // Body
      const bodyGeo = new THREE.BoxGeometry(1, 0.3, 1.5);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3, metalness: 0.8 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      droneGroup.add(body);

      // Arms (Quad configuration)
      const armGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8);
      const armMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
      const arm1 = new THREE.Mesh(armGeo, armMat);
      arm1.rotation.z = Math.PI / 2;
      arm1.rotation.y = Math.PI / 4;
      droneGroup.add(arm1);
      const arm2 = new THREE.Mesh(armGeo, armMat);
      arm2.rotation.z = Math.PI / 2;
      arm2.rotation.y = -Math.PI / 4;
      droneGroup.add(arm2);

      // Propellers
      const propGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.05, 8);
      const propMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.4 });
      const positions = [
          {x: 0.88, z: -0.88}, {x: -0.88, z: -0.88}, 
          {x: 0.88, z: 0.88}, {x: -0.88, z: 0.88}
      ];
      positions.forEach(pos => {
          const prop = new THREE.Mesh(propGeo, propMat);
          prop.position.set(pos.x, 0.2, pos.z);
          droneGroup.add(prop);
      });

      // Artificial Horizon (Fixed Ground Reference)
      const gridHelper = new THREE.PolarGridHelper(8, 8, 4, 32, 0x475569, 0x1e293b);
      gridHelper.position.y = -1; // Place below drone
      scene.add(gridHelper);

      // North/East Indicators on Horizon
      const axisGeo = new THREE.BufferGeometry();
      const axisVertices = new Float32Array([
          0, -1, -4, 0, -1, 4, // N-S
          -4, -1, 0, 4, -1, 0  // W-E
      ]);
      axisGeo.setAttribute('position', new THREE.BufferAttribute(axisVertices, 3));
      const axisMat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.5 });
      const axes = new THREE.LineSegments(axisGeo, axisMat);
      scene.add(axes);

      let animId: number;
      const animate3d = () => {
          animId = requestAnimationFrame(animate3d);
          const t = telemetryRef.current;
          if (t) {
              droneGroup.rotation.x = -t.pitch * (Math.PI / 180);
              droneGroup.rotation.z = -t.roll * (Math.PI / 180);
              droneGroup.rotation.y = -t.yaw * (Math.PI / 180);
          }

          // Animate props
          droneGroup.children.slice(3).forEach((prop, i) => {
              prop.rotation.y += 0.8 * (i % 2 === 0 ? 1 : -1);
          });

          renderer.render(scene, camera);
      };
      animate3d();

      return () => {
          cancelAnimationFrame(animId);
          renderer.dispose();
          if (hud3dContainerRef.current) hud3dContainerRef.current.innerHTML = '';
      };
  }, [isPip]);

  // --- 2D CANVAS RENDERER ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let animationFrameId: number;

    const render = () => {
      // READ REFS
      const telemetry = telemetryRef.current;
      const trackedObjId = trackedObjectIdRef.current;
      const isAi = isAiEnabledRef.current;
      const roi = roiBoxRef.current;
      
      // Use Ref for Payload or Local State?
      // Inside render loop, we should use the props/telemetry for the "Video" view (what camera actually sees)
      // BUT for the HUD, we should probably show the TARGET value (local state) if interacting.
      // However, physically, the video feed lags behind the control. 
      // So displaying telemetry (delayed) matches the video frame better.
      const payload = telemetry.payload;
      const { gimbalPitch, gimbalYaw, zoomLevel } = payload;

      if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
      }
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);
      
      // Zoom Transform
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(zoomLevel, zoomLevel);
      ctx.translate(-width / 2, -height / 2);

      const pixelsPerDegree = 5;
      const pitchShift = gimbalPitch * pixelsPerDegree;
      const yawShift = gimbalYaw * pixelsPerDegree * 2;

      // 1. Synthetic Vision Background (Rotates with Roll)
      ctx.save();
      ctx.translate(width/2, height/2);
      ctx.rotate(-telemetry.roll * Math.PI / 180); 
      ctx.translate(-width/2, -height/2);

      const totalPitch = telemetry.pitch + gimbalPitch;
      const horizonOffset = totalPitch * pixelsPerDegree; 
      const horizonY = height / 2 + horizonOffset;

      const gradient = ctx.createLinearGradient(0, -height, 0, height*2);
      gradient.addColorStop(0, '#020617'); 
      gradient.addColorStop(0.49, '#1e293b'); 
      gradient.addColorStop(0.5, '#334155'); 
      gradient.addColorStop(1, '#0f172a'); 
      
      ctx.fillStyle = gradient;
      ctx.fillRect(-width, horizonY - height*2, width*3, height*2); 
      ctx.fillStyle = '#1e1b15'; 
      ctx.fillRect(-width, horizonY, width*3, height*2); 

      // Synthetic Grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      const speedOffset = (Date.now() / 5) % 100;
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const y = horizonY + (i * 50 * (i/5)) + speedOffset; 
        if (y > horizonY && y < height*2) {
             ctx.moveTo(-width, y);
             ctx.lineTo(width*2, y);
        }
      }
      const vpX = width / 2;
      for (let i = -10; i <= 10; i++) {
          const x = vpX + (i * 300);
          ctx.moveTo(x, height*2);
          ctx.lineTo(vpX, horizonY);
      }
      ctx.stroke();

      // Horizon Line
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-width, horizonY);
      ctx.lineTo(width*2, horizonY);
      ctx.stroke();

      ctx.restore(); 

      // 3. Targets
      if (isAi) {
          const targets = telemetry.aiTargets;
          targets.forEach(target => {
              const isTracked = target.id === trackedObjId;
              let { x, y, w, h } = target;
              
              if (isTracked && smoothedTrackedObjectRef.current) {
                  const alpha = 0.2;
                  smoothedTrackedObjectRef.current.x += (x - smoothedTrackedObjectRef.current.x) * alpha;
                  smoothedTrackedObjectRef.current.y += (y - smoothedTrackedObjectRef.current.y) * alpha;
                  smoothedTrackedObjectRef.current.w += (w - smoothedTrackedObjectRef.current.w) * alpha;
                  smoothedTrackedObjectRef.current.h += (h - smoothedTrackedObjectRef.current.h) * alpha;
                  x = smoothedTrackedObjectRef.current.x; y = smoothedTrackedObjectRef.current.y;
                  w = smoothedTrackedObjectRef.current.w; h = smoothedTrackedObjectRef.current.h;
              } else if (isTracked && !smoothedTrackedObjectRef.current) {
                  smoothedTrackedObjectRef.current = { x, y, w, h };
              }

              const tx = ((x / 100) * width) - yawShift;
              const ty = ((y / 100) * height) + pitchShift;
              const tw = (w / 100) * width;
              const th = (h / 100) * height;
              
              let activeColor = target.type === 'HOSTILE' ? '#ef4444' : target.type === 'FRIENDLY' ? '#22c55e' : '#fbbf24';

              ctx.strokeStyle = activeColor;
              ctx.lineWidth = isTracked ? 2 : 1;
              if (!isTracked) ctx.setLineDash([4, 4]);
              ctx.strokeRect(tx - tw/2, ty - th/2, tw, th);
              ctx.setLineDash([]);
              
              if (isTracked) {
                  ctx.beginPath();
                  const d = 10;
                  ctx.moveTo(tx - tw/2, ty - th/2 + d); ctx.lineTo(tx - tw/2, ty - th/2); ctx.lineTo(tx - tw/2 + d, ty - th/2);
                  ctx.moveTo(tx + tw/2 - d, ty - th/2); ctx.lineTo(tx + tw/2, ty - th/2); ctx.lineTo(tx + tw/2, ty - th/2 + d);
                  ctx.moveTo(tx - tw/2, ty + th/2 - d); ctx.lineTo(tx - tw/2, ty + th/2); ctx.lineTo(tx - tw/2 + d, ty + th/2);
                  ctx.moveTo(tx + tw/2 - d, ty + th/2); ctx.lineTo(tx + tw/2, ty + th/2); ctx.lineTo(tx + tw/2, ty + th/2 - d);
                  ctx.stroke();
              }
          });
      }
      
      // ROI Box
      if (isRoiEnabled) {
          const rx = (roi.x / 100) * width;
          const ry = (roi.y / 100) * height;
          const rw = (roi.w / 100) * width;
          const rh = (roi.h / 100) * height;
          ctx.strokeStyle = isRoiEditing ? '#22d3ee' : 'rgba(34, 211, 238, 0.5)';
          ctx.lineWidth = 1;
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(rx, ry, rw, rh);
          ctx.setLineDash([]);
          if (isRoiEditing) {
              ctx.fillStyle = '#22d3ee';
              ctx.fillRect(rx + rw - 6, ry + rh - 6, 6, 6);
          }
      }

      ctx.restore(); // End Zoom

      // --- HUD OVERLAY (Fixed to Screen, No Zoom) ---
      if (!isPip) {
          const cx = width / 2;
          const cy = height / 2;
          const scaleColor = 'rgba(34, 211, 238, 0.9)'; 
          
          // 1. Compass Tape (Top)
          const tapeY = 30;
          const tapeW = 300;
          const heading = telemetry.heading;
          ctx.save();
          ctx.beginPath();
          ctx.rect(cx - tapeW/2, tapeY, tapeW, 30);
          ctx.clip(); 
          
          ctx.font = '12px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = scaleColor;
          ctx.strokeStyle = scaleColor;
          ctx.lineWidth = 1;

          const pxPerDeg = 5;
          const startDeg = Math.floor(heading - 35);
          const endDeg = Math.floor(heading + 35);

          for (let d = startDeg; d <= endDeg; d++) {
             const x = cx + (d - heading) * pxPerDeg;
             let normalizedD = d % 360;
             if (normalizedD < 0) normalizedD += 360;
             
             if (normalizedD % 10 === 0) {
                 ctx.beginPath(); ctx.moveTo(x, tapeY+20); ctx.lineTo(x, tapeY+30); ctx.stroke();
                 let label = normalizedD.toString();
                 if (normalizedD === 0) label = 'N';
                 if (normalizedD === 90) label = 'E';
                 if (normalizedD === 180) label = 'S';
                 if (normalizedD === 270) label = 'W';
                 ctx.fillText(label, x, tapeY + 15);
             } else if (normalizedD % 5 === 0) {
                 ctx.beginPath(); ctx.moveTo(x, tapeY+25); ctx.lineTo(x, tapeY+30); ctx.stroke();
             }
          }
          ctx.restore();
          
          ctx.fillStyle = '#fbbf24'; 
          ctx.beginPath();
          ctx.moveTo(cx, tapeY + 32); ctx.lineTo(cx - 5, tapeY + 40); ctx.lineTo(cx + 5, tapeY + 40);
          ctx.fill();
          
          // 2. Pitch Ladder
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-telemetry.roll * Math.PI / 180);
          
          const pitchPx = telemetry.pitch * 5; 
          ctx.translate(0, pitchPx); 
          
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
          ctx.lineWidth = 1;
          ctx.font = '10px monospace';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
          ctx.textAlign = 'right';

          for (let p = -90; p <= 90; p += 10) {
              if (p === 0) {
                  ctx.beginPath(); ctx.moveTo(-100, 0); ctx.lineTo(100, 0); ctx.stroke();
              } else {
                  const y = -p * 5; 
                  if (y + pitchPx > -height/2 && y + pitchPx < height/2) {
                      const w = p % 20 === 0 ? 60 : 30;
                      ctx.beginPath(); 
                      ctx.moveTo(-w, y); ctx.lineTo(-w/2, y); ctx.lineTo(-w/2, y + (p > 0 ? 5 : -5));
                      ctx.stroke();
                      ctx.beginPath();
                      ctx.moveTo(w, y); ctx.lineTo(w/2, y); ctx.lineTo(w/2, y + (p > 0 ? 5 : -5));
                      ctx.stroke();
                      ctx.fillText(p.toString(), -w - 5, y + 3);
                  }
              }
          }
          ctx.restore();

          // 3. FPM
          const fpmX = cx; 
          const fpmY = cy; 
          ctx.strokeStyle = '#22c55e'; 
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(fpmX, fpmY, 8, 0, Math.PI * 2);
          ctx.moveTo(fpmX - 15, fpmY); ctx.lineTo(fpmX - 8, fpmY);
          ctx.moveTo(fpmX + 8, fpmY); ctx.lineTo(fpmX + 15, fpmY);
          ctx.moveTo(fpmX, fpmY - 8); ctx.lineTo(fpmX, fpmY - 15);
          ctx.stroke();

          // 4. Altitude Tape
          const altX = width - 60;
          const alt = telemetry.altitude;
          ctx.save();
          ctx.beginPath(); ctx.rect(altX, cy - 100, 50, 200); ctx.clip();
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(altX, cy - 100, 50, 200);
          ctx.strokeStyle = scaleColor; ctx.beginPath(); ctx.moveTo(altX, cy - 100); ctx.lineTo(altX, cy + 100); ctx.stroke();
          
          const pxPerMeter = 10;
          const startAlt = Math.floor(alt - 10);
          const endAlt = Math.floor(alt + 10);
          
          ctx.textAlign = 'left';
          ctx.fillStyle = scaleColor;
          for (let a = startAlt; a <= endAlt; a++) {
              const y = cy - (a - alt) * pxPerMeter;
              if (a % 5 === 0) {
                  ctx.beginPath(); ctx.moveTo(altX, y); ctx.lineTo(altX + 10, y); ctx.stroke();
                  ctx.fillText(a.toString(), altX + 15, y + 3);
              } else {
                  ctx.beginPath(); ctx.moveTo(altX, y); ctx.lineTo(altX + 5, y); ctx.stroke();
              }
          }
          ctx.restore();
          ctx.fillStyle = '#0f172a'; ctx.strokeStyle = scaleColor;
          ctx.fillRect(altX - 5, cy - 10, 45, 20); ctx.strokeRect(altX - 5, cy - 10, 45, 20);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.font = 'bold 12px monospace';
          ctx.fillText(alt.toFixed(1), altX + 35, cy + 4);

          // 5. Speed Tape
          const spdX = 60;
          const spd = telemetry.speed;
          ctx.save();
          ctx.beginPath(); ctx.rect(spdX - 50, cy - 100, 50, 200); ctx.clip();
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(spdX - 50, cy - 100, 50, 200);
          ctx.strokeStyle = scaleColor; ctx.beginPath(); ctx.moveTo(spdX, cy - 100); ctx.lineTo(spdX, cy + 100); ctx.stroke();
          
          const pxPerSpd = 10;
          const startSpd = Math.max(0, Math.floor(spd - 10));
          const endSpd = Math.floor(spd + 10);
          
          ctx.textAlign = 'right';
          ctx.fillStyle = scaleColor;
          for (let s = startSpd; s <= endSpd; s++) {
              const y = cy - (s - spd) * pxPerSpd;
              if (s % 5 === 0) {
                  ctx.beginPath(); ctx.moveTo(spdX, y); ctx.lineTo(spdX - 10, y); ctx.stroke();
                  ctx.fillText(s.toString(), spdX - 15, y + 3);
              } else {
                  ctx.beginPath(); ctx.moveTo(spdX, y); ctx.lineTo(spdX - 5, y); ctx.stroke();
              }
          }
          ctx.restore();
          ctx.fillStyle = '#0f172a'; ctx.strokeStyle = scaleColor;
          ctx.fillRect(spdX - 40, cy - 10, 45, 20); ctx.strokeRect(spdX - 40, cy - 10, 45, 20);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = 'bold 12px monospace';
          ctx.fillText(spd.toFixed(1), spdX - 35, cy + 4);
      }
      
      animationFrameId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [isPip, isRoiEnabled, isRoiEditing, isLrfActive, localGimbal]); 

  const trackedTarget = detectedTargets.find(t => t.id === selectedTargetId);

  return (
    <div className={`relative bg-black overflow-hidden group select-none ${className}`}>
      {/* SVG Filters */}
      <svg className="absolute w-0 h-0 pointer-events-none">
        <defs>
            <filter id="thermal-gradient">
                <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 1 0" />
                <feComponentTransfer>
                    <feFuncR type="table" tableValues="0 0 0 1 1 1" />
                    <feFuncG type="table" tableValues="0 0 1 1 1 1" />
                    <feFuncB type="table" tableValues="1 0 0 0 0 1" />
                </feComponentTransfer>
            </filter>
        </defs>
      </svg>

      <canvas 
        ref={canvasRef} 
        className="w-full h-full object-cover transition-[filter] duration-200"
        onMouseDown={handleRoiMouseDown}
        onMouseMove={handleRoiMouseMove}
        onMouseUp={handleRoiMouseUp}
        onClick={handleCanvasClick}
        style={{ filter: getFilterStyle(), cursor: isLrfActive && !isRoiEditing ? 'crosshair' : 'default' }}
      />
      
      {/* 3D Attitude Indicator Container */}
      {!isPip && (
          <div 
            ref={hud3dContainerRef} 
            className="absolute bottom-6 left-6 w-32 h-32 z-20 pointer-events-none opacity-80" 
            title="3D Attitude Indicator"
          />
      )}

      {/* Large Recording Button (Right Side) */}
      {!isPip && (
          <button
              onClick={(e) => { e.stopPropagation(); isRecording ? stopRecording() : startRecording(); }}
              className="absolute right-6 top-1/2 -translate-y-1/2 z-30 group"
              title={isRecording ? "停止录制" : "开始录制"}
          >
              <div className={`w-16 h-16 rounded-full border-4 flex items-center justify-center transition-all duration-300 shadow-lg ${
                  isRecording 
                  ? 'border-red-500/50 bg-red-900/30 scale-110' 
                  : 'border-white/20 bg-black/20 hover:border-white/50 hover:bg-black/40'
              }`}>
                  <div className={`transition-all duration-300 ${
                      isRecording 
                      ? 'w-6 h-6 bg-red-500 rounded-sm animate-pulse' 
                      : 'w-12 h-12 bg-red-600 rounded-full border-4 border-transparent'
                  }`}></div>
              </div>
              {isRecording && (
                  <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 whitespace-nowrap">
                      <div className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded animate-pulse">
                          REC {formatTime(recordingTime)}
                      </div>
                  </div>
              )}
          </button>
      )}

      {!isPip && (
          <div className="absolute top-6 left-6 pointer-events-none flex flex-col gap-2 z-10">
              <div className="flex items-center gap-2">
                  <div className="bg-slate-900/50 backdrop-blur px-3 py-1 rounded border border-slate-700/50 text-cyan-400 font-mono text-xl font-bold w-fit shadow-lg tracking-widest flex items-center gap-2">
                        <span className="text-xs text-slate-500 font-bold">ID</span>
                        {droneId}
                  </div>
                  <div className="bg-slate-900/50 backdrop-blur px-3 py-1 rounded border border-slate-700/50 text-slate-200 font-mono text-xl font-bold w-fit shadow-lg tracking-widest">
                      {currentTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </div>
              </div>

              {/* Status Indicators row */}
              <div className="flex flex-wrap gap-2 items-center">
                  <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs bg-slate-900/50 backdrop-blur px-3 py-1.5 rounded border border-cyan-500/30 w-fit">
                      <Aperture className="w-4 h-4 animate-spin-slow" />
                      <span className="font-bold tracking-wider">{cameraInput} MODE</span>
                  </div>
                  
                  {isRecording && (
                      <div className="flex items-center gap-2 text-red-400 font-mono text-xs bg-slate-900/50 backdrop-blur px-3 py-1.5 rounded border border-red-500/30 w-fit animate-pulse">
                          <div className="w-2 h-2 rounded-full bg-red-500"></div>
                          <span className="font-bold tracking-wider">REC {formatTime(recordingTime)}</span>
                      </div>
                  )}

                  {saveStatus === 'SAVING' && (
                      <div className="flex items-center gap-2 text-yellow-400 font-mono text-xs bg-slate-900/50 backdrop-blur px-3 py-1.5 rounded border border-yellow-500/30 w-fit">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span className="font-bold tracking-wider">SAVING...</span>
                      </div>
                  )}

                  {saveStatus === 'SAVED' && (
                      <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs bg-slate-900/50 backdrop-blur px-3 py-1.5 rounded border border-emerald-500/30 w-fit">
                          <CheckCircle2 className="w-3 h-3" />
                          <span className="font-bold tracking-wider">SAVED</span>
                      </div>
                  )}
              </div>
              
              {/* Quick Sensor Controls */}
              <div className="pointer-events-auto flex items-center gap-1 bg-slate-900/50 backdrop-blur p-1 rounded border border-slate-700/50 w-fit mt-1 mb-1">
                  <button 
                    onClick={() => { 
                        if(onGimbalControl) onGimbalControl({ cameraInput: 'RGB', sensorMode: 'STD', exposureMode: 'AUTO' }); 
                    }} 
                    className={`p-1.5 rounded transition-all ${cameraInput === 'RGB' ? 'bg-cyan-600 text-white shadow-lg' : 'text-slate-400 hover:text-cyan-400 hover:bg-slate-800'}`}
                  >
                      <Sun className="w-4 h-4" />
                  </button>
                  <button onClick={() => { if(onGimbalControl) onGimbalControl({ cameraInput: 'IR', sensorMode: 'NVG' }); }} className={`p-1.5 rounded transition-all ${cameraInput === 'IR' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-400 hover:text-emerald-400 hover:bg-slate-800'}`}><Moon className="w-4 h-4" /></button>
                  <button onClick={() => { if(onGimbalControl) onGimbalControl({ cameraInput: 'THERMAL', sensorMode: 'THERMAL' }); }} className={`p-1.5 rounded transition-all ${cameraInput === 'THERMAL' ? 'bg-orange-600 text-white shadow-lg' : 'text-slate-400 hover:text-orange-400 hover:bg-slate-800'}`}><Palette className="w-4 h-4" /></button>
                  
                  <div className="w-px h-4 bg-slate-700 mx-1"></div>
                  
                  <button 
                    onClick={() => setIsCameraControlOpen(!isCameraControlOpen)}
                    className={`p-1.5 rounded transition-all ${isCameraControlOpen ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
                    title="Camera Settings"
                  >
                      <Settings className="w-4 h-4" />
                  </button>
              </div>
              
              {isCameraControlOpen && (
                  <div className="absolute top-36 left-0 z-50 pointer-events-auto">
                      <CameraControl 
                        payload={telemetry.payload} 
                        droneId={droneId}
                        onUpdate={(u) => onGimbalControl && onGimbalControl(u)} 
                        onSyncSwarm={onSyncSwarm}
                        onClose={() => setIsCameraControlOpen(false)}
                      />
                  </div>
              )}
              
              <div className="flex items-center gap-2 pointer-events-auto">
                  <button 
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded border w-fit transition-all ${isRecording ? 'bg-red-600/80 border-red-500 text-white animate-pulse' : 'bg-slate-900/50 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800'}`}
                  >
                      <Video className="w-4 h-4" />
                      <span className="font-bold tracking-wider">{isRecording ? 'STOP REC' : 'REC VIDEO'}</span>
                  </button>
                  
                  {recordedVideoUrl && !isRecording && (
                      <button 
                        onClick={downloadRecording}
                        className="flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded border w-fit transition-all bg-emerald-600/80 border-emerald-500 text-white shadow-lg hover:bg-emerald-500"
                      >
                          <Download className="w-4 h-4" />
                          <span className="font-bold tracking-wider">DOWNLOAD</span>
                      </button>
                  )}

                  <button className={`flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded border w-fit transition-all ${triggerMode !== TriggerMode.MANUAL ? 'bg-emerald-900/40 border-emerald-500 text-emerald-300' : 'bg-slate-900/50 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800'}`}>
                      <Camera className="w-4 h-4" />
                      <span className="font-bold tracking-wider">PHOTO</span>
                  </button>
              </div>
              
              <div className="flex items-center gap-2 pointer-events-auto mt-1">
                  <button onClick={(e) => { e.stopPropagation(); setIsAiEnabled(!isAiEnabled); }} className={`flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded border w-fit transition-all ${isAiEnabled ? 'bg-purple-900/40 border-purple-500 text-purple-300' : 'bg-slate-900/50 border-slate-700 text-slate-500 hover:text-slate-300'}`}>
                      {isAiEnabled ? <Brain className="w-4 h-4 animate-pulse" /> : <Brain className="w-4 h-4" />}
                      <span className="font-bold tracking-wider">AI PERCEPTION: {isAiEnabled ? 'ACTIVE' : 'STANDBY'}</span>
                  </button>
                  
                  <button 
                    onClick={(e) => { e.stopPropagation(); setIsRoiEnabled(!isRoiEnabled); if(!isRoiEnabled) setIsRoiEditing(false); }} 
                    className={`flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded border w-fit transition-all ${isRoiEnabled ? 'bg-cyan-900/40 border-cyan-500 text-cyan-300' : 'bg-slate-900/50 border-slate-700 text-slate-500 hover:text-slate-300'}`}
                  >
                      <Scan className="w-4 h-4" />
                      <span className="font-bold tracking-wider">ROI: {isRoiEnabled ? 'ON' : 'OFF'}</span>
                  </button>

                  {isRoiEnabled && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); setIsRoiEditing(!isRoiEditing); }} 
                        className={`flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded border w-fit transition-all ${isRoiEditing ? 'bg-amber-900/40 border-amber-500 text-amber-300' : 'bg-slate-900/50 border-slate-700 text-slate-500 hover:text-slate-300'}`}
                      >
                          <MoveHorizontal className="w-4 h-4" />
                          <span className="font-bold tracking-wider">{isRoiEditing ? 'EDITING' : 'DRAG ADJ'}</span>
                      </button>
                  )}

                  <button 
                        onClick={(e) => { e.stopPropagation(); setIsLrfActive(!isLrfActive); setLrfTarget(null); }} 
                        className={`flex items-center gap-2 font-mono text-xs px-3 py-1.5 rounded border w-fit transition-all ${isLrfActive ? 'bg-amber-900/40 border-amber-500 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]' : 'bg-slate-900/50 border-slate-700 text-slate-500 hover:text-slate-300'}`}
                    >
                        <Ruler className="w-4 h-4" />
                        <span className="font-bold tracking-wider">LRF: {isLrfActive ? 'ON' : 'OFF'}</span>
                    </button>
              </div>
          </div>
      )}

      {/* On-Screen Controls (Gimbal & Zoom) with LOCAL STATE SMOOTHING */}
      {!isPip && !isCameraControlOpen && (
          <>
            {/* Pitch Slider (Right Vertical) */}
            <div className="absolute right-28 top-1/2 -translate-y-1/2 h-64 w-12 flex flex-col items-center justify-center z-20 pointer-events-auto animate-in fade-in slide-in-from-right-4 duration-500 group">
                <MoveVertical className="absolute -top-8 text-cyan-500/50 w-5 h-5 group-hover:text-cyan-400 transition-colors" />
                <div className="relative h-full w-full flex items-center justify-center">
                    <div className="absolute right-0 h-full flex flex-col justify-between py-[10px] items-end pr-2"><span className="text-[10px] font-mono text-slate-500">30°</span><span className="text-[10px] font-mono text-slate-500">-90°</span></div>
                    <input 
                        type="range" min="-90" max="30" 
                        value={localGimbal.pitch} 
                        onChange={(e) => handleControlChange('gimbalPitch', Number(e.target.value))}
                        onPointerUp={() => handleControlRelease('gimbalPitch')} 
                        className="w-56 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer -rotate-90 accent-cyan-400 hover:accent-cyan-300 ring-1 ring-slate-700/50 opacity-50 hover:opacity-100 transition-opacity" 
                    />
                    <div className="absolute -left-12 bg-slate-900/90 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-bold px-2 py-1 rounded shadow-lg opacity-0 hover:opacity-100 transition-opacity">{localGimbal.pitch.toFixed(0)}°</div>
                </div>
            </div>

            {/* Zoom Slider (Left Vertical) */}
            <div className="absolute left-16 top-1/2 -translate-y-1/2 h-64 w-12 flex flex-col items-center justify-center z-20 pointer-events-auto animate-in fade-in slide-in-from-left-4 duration-500 group">
                <ZoomIn className="absolute -top-8 text-emerald-500/50 w-5 h-5 group-hover:text-emerald-400 transition-colors" />
                <div className="relative h-full w-full flex items-center justify-center">
                    <div className="absolute left-0 h-full flex flex-col justify-between py-[10px] items-start pl-2"><span className="text-[10px] font-mono text-slate-500">5.0x</span><span className="text-[10px] font-mono text-slate-500">1.0x</span></div>
                    <input 
                        type="range" min="1" max="5" step="0.1" 
                        value={localGimbal.zoom} 
                        onChange={(e) => handleControlChange('zoomLevel', Number(e.target.value))} 
                        onPointerUp={() => handleControlRelease('zoomLevel')}
                        className="w-56 h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer -rotate-90 accent-emerald-400 hover:accent-emerald-300 ring-1 ring-slate-700/50 opacity-50 hover:opacity-100 transition-opacity" 
                    />
                    <div className="absolute -right-12 bg-slate-900/90 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold px-2 py-1 rounded shadow-lg opacity-0 hover:opacity-100 transition-opacity">{localGimbal.zoom.toFixed(1)}x</div>
                </div>
            </div>

            {/* Yaw Slider (Bottom Horizontal) */}
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 w-64 h-12 flex flex-col items-center justify-center z-20 pointer-events-auto animate-in fade-in slide-in-from-bottom-4 duration-500 group">
                <div className="relative w-full flex flex-col items-center justify-center">
                    <input 
                        type="range" min="-180" max="180" 
                        value={localGimbal.yaw} 
                        onChange={(e) => handleControlChange('gimbalYaw', Number(e.target.value))} 
                        onPointerUp={() => handleControlRelease('gimbalYaw')}
                        className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-purple-400 hover:accent-purple-300 ring-1 ring-slate-700/50 opacity-50 hover:opacity-100 transition-opacity" 
                    />
                    <div className="flex justify-between w-full text-[10px] font-mono text-slate-500 mt-1">
                        <span>-180°</span>
                        <MoveHorizontal className="w-4 h-4 text-purple-500/50 group-hover:text-purple-400 transition-colors" />
                        <span>+180°</span>
                    </div>
                    <div className="absolute -top-8 bg-slate-900/90 border border-purple-500/30 text-purple-400 text-xs font-mono font-bold px-2 py-1 rounded shadow-lg opacity-0 hover:opacity-100 transition-opacity">{localGimbal.yaw.toFixed(0)}°</div>
                </div>
            </div>
          </>
      )}

      {/* On-Screen Yaw Reset Button */}
      {!isPip && !isCameraControlOpen && (
        <button
            onClick={(e) => { e.stopPropagation(); handleControlChange('gimbalYaw', 0); setTimeout(() => handleControlRelease('gimbalYaw'), 100); }}
            className={`absolute bottom-[100px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-600 text-cyan-400 shadow-lg backdrop-blur hover:bg-cyan-600 hover:text-white hover:border-cyan-400 transition-all duration-300 transform ${Math.abs(localGimbal.yaw) > 1 ? 'opacity-100 translate-y-0 ring-2 ring-cyan-500/50' : 'opacity-0 translate-y-4 pointer-events-none'}`}
            title="Reset Yaw"
        >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold font-mono">CTR</span>
        </button>
      )}
      
      {/* Tracked Target Overlay */}
      {trackedTarget && !isPip && !isLrfActive && (
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
              <div className="relative">
                  {/* Pulse effect */}
                  <div className={`absolute -inset-4 border-2 rounded-lg animate-ping opacity-20 ${trackedTarget.type === 'HOSTILE' ? 'border-red-500' : trackedTarget.type === 'FRIENDLY' ? 'border-emerald-500' : 'border-yellow-500'}`}></div>
                  
                  {/* Card Container */}
                  <div className={`backdrop-blur-md border rounded-lg shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden min-w-[280px] ${trackedTarget.type === 'HOSTILE' ? 'bg-slate-900/90 border-red-500 text-red-100 shadow-red-900/20' : trackedTarget.type === 'FRIENDLY' ? 'bg-slate-900/90 border-emerald-500 text-emerald-100 shadow-emerald-900/20' : 'bg-slate-900/90 border-yellow-500 text-yellow-100 shadow-yellow-900/20'}`}>
                      
                      {/* Header */}
                      <div className={`p-3 border-b flex items-center justify-between ${trackedTarget.type === 'HOSTILE' ? 'bg-red-950/80 border-red-500/30' : trackedTarget.type === 'FRIENDLY' ? 'bg-emerald-950/80 border-emerald-500/30' : 'bg-yellow-950/80 border-yellow-500/30'}`}>
                          <div className={`flex items-center gap-2 font-black tracking-widest uppercase text-sm animate-pulse ${trackedTarget.type === 'HOSTILE' ? 'text-red-500' : trackedTarget.type === 'FRIENDLY' ? 'text-emerald-500' : 'text-yellow-500'}`}>
                            <Target className="w-4 h-4" /> 
                            TARGET LOCKED
                          </div>
                          <div className="text-[10px] font-mono opacity-70">ID: {trackedTarget.id.toString().padStart(4, '0')}</div>
                      </div>

                      {/* Body */}
                      <div className="p-4 flex flex-col items-center gap-1">
                          <div className="text-2xl font-bold font-mono text-white tracking-widest uppercase drop-shadow-md">{trackedTarget.label}</div>
                          <div className="text-xs font-mono opacity-80 mb-2">{trackedTarget.type} DETECTED</div>
                          
                          <div className="grid grid-cols-2 gap-2 w-full mt-2">
                              <div className={`bg-black/40 p-2 rounded text-center border ${trackedTarget.type === 'HOSTILE' ? 'border-red-500/20' : trackedTarget.type === 'FRIENDLY' ? 'border-emerald-500/20' : 'border-yellow-500/20'}`}>
                                  <div className="text-[10px] opacity-70 font-mono mb-1">RANGE</div>
                                  <div className="text-xl font-mono text-white font-bold">{trackedTarget.distance.toFixed(1)} <span className="text-xs opacity-70">m</span></div>
                              </div>
                              <div className={`bg-black/40 p-2 rounded text-center border ${trackedTarget.type === 'HOSTILE' ? 'border-red-500/20' : trackedTarget.type === 'FRIENDLY' ? 'border-emerald-500/20' : 'border-yellow-500/20'}`}>
                                  <div className="text-[10px] opacity-70 font-mono mb-1">CONFIDENCE</div>
                                  <div className="text-xl font-mono text-white font-bold">{(trackedTarget.confidence * 100).toFixed(0)}<span className="text-xs opacity-70">%</span></div>
                              </div>
                          </div>
                      </div>

                      {/* Footer / Action */}
                      <div className={`p-3 bg-black/20 border-t flex justify-center ${trackedTarget.type === 'HOSTILE' ? 'border-red-500/20' : trackedTarget.type === 'FRIENDLY' ? 'border-emerald-500/20' : 'border-yellow-500/20'}`}>
                          <button 
                            onClick={(e) => { e.stopPropagation(); onSelectTarget && onSelectTarget(null); }}
                            className={`pointer-events-auto w-full text-white text-xs py-2 rounded uppercase font-bold tracking-wider flex items-center justify-center gap-2 transition-colors shadow-lg ${trackedTarget.type === 'HOSTILE' ? 'bg-red-600 hover:bg-red-500 shadow-red-900/20' : trackedTarget.type === 'FRIENDLY' ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/20' : 'bg-yellow-600 hover:bg-yellow-500 shadow-yellow-900/20'}`}
                          >
                              <X className="w-4 h-4" /> UNLOCK TARGET
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* LRF Overlay */}
      {lrfTarget && !isPip && (
        <div 
            className="absolute z-20 pointer-events-none flex flex-col items-center"
            style={{ left: `${lrfTarget.x}%`, top: `${lrfTarget.y}%`, transform: 'translate(-50%, -50%)' }}
        >
            <div className="w-6 h-6 border-2 border-red-500 rounded-full flex items-center justify-center relative animate-in zoom-in duration-200">
                <div className="w-1 h-1 bg-red-500 rounded-full"></div>
                <div className="absolute top-full left-1/2 w-px h-8 bg-red-500/50"></div>
            </div>
            <div className="mt-8 bg-black/80 border border-red-500/50 p-2 rounded text-[10px] font-mono text-red-100 shadow-lg min-w-[120px] backdrop-blur-sm">
                <div className="font-bold border-b border-red-500/30 mb-1 text-red-400 flex justify-between">
                    <span>LASER RNG</span>
                    <Ruler className="w-3 h-3" />
                </div>
                <div className="flex justify-between gap-2"><span>SLANT:</span><span className="font-bold">{lrfTarget.slant > 9000 ? '>9999' : lrfTarget.slant.toFixed(1)}m</span></div>
                <div className="flex justify-between gap-2"><span>HORIZ:</span><span className="font-bold">{lrfTarget.horizontal > 9000 ? '>9999' : lrfTarget.horizontal.toFixed(1)}m</span></div>
                <div className="flex justify-between gap-2"><span>ELEV:</span><span>{lrfTarget.el.toFixed(1)}°</span></div>
            </div>
        </div>
      )}
    </div>
  );
};
