
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { LightShowProject } from '../types';

interface SwarmEditorProps {
    project: LightShowProject | null;
    currentTime: number;
}

export const SwarmEditor: React.FC<SwarmEditorProps> = ({ project, currentTime }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const dronesRef = useRef<THREE.InstancedMesh | null>(null);

    useEffect(() => {
        if (!containerRef.current) return;

        // 1. Scene Setup
        const width = containerRef.current.clientWidth;
        const height = containerRef.current.clientHeight;
        
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x020617); // Slate-950 match
        // Grid
        scene.add(new THREE.GridHelper(200, 50, 0x1e293b, 0x0f172a));

        const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
        camera.position.set(50, 50, 50);
        camera.lookAt(0, 10, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(width, height);
        containerRef.current.appendChild(renderer.domElement);

        // 2. Swarm Instancing (Performance for 10k drones)
        const geometry = new THREE.SphereGeometry(0.5, 8, 8);
        const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const dronesMesh = new THREE.InstancedMesh(geometry, material, 10000);
        dronesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(dronesMesh);

        sceneRef.current = scene;
        cameraRef.current = camera;
        rendererRef.current = renderer;
        dronesRef.current = dronesMesh;

        // 3. Animation Loop
        const animate = () => {
            requestAnimationFrame(animate);
            // Simple orbit
            const time = Date.now() * 0.0005;
            camera.position.x = Math.cos(time) * 80;
            camera.position.z = Math.sin(time) * 80;
            camera.lookAt(0, 10, 0);
            renderer.render(scene, camera);
        };
        animate();

        return () => {
            renderer.dispose();
            if (containerRef.current) containerRef.current.innerHTML = '';
        };
    }, []);

    // 4. Frame Update Logic
    useEffect(() => {
        if (!dronesRef.current || !project) return;

        const count = Math.min(project.droneCount, 10000);
        const dummy = new THREE.Object3D();
        const color = new THREE.Color();

        // Mock Simulation of positions based on time
        for (let i = 0; i < count; i++) {
            // In a real impl, we'd interpolate keyframes here
            const t = currentTime / 1000;
            const x = (i % 20 - 10) * 5 + Math.sin(t + i) * 2;
            const z = (Math.floor(i / 20) - 10) * 5 + Math.cos(t + i) * 2;
            const y = 10 + Math.sin(t * 2 + i) * 5;

            dummy.position.set(x, y, z);
            dummy.scale.setScalar(1 + Math.sin(t * 5));
            dummy.updateMatrix();
            dronesRef.current.setMatrixAt(i, dummy.matrix);
            
            // Color Cycle
            color.setHSL((i / count + t * 0.1) % 1, 1, 0.5);
            dronesRef.current.setColorAt(i, color);
        }
        dronesRef.current.instanceMatrix.needsUpdate = true;
        if (dronesRef.current.instanceColor) dronesRef.current.instanceColor.needsUpdate = true;

    }, [currentTime, project]);

    return <div ref={containerRef} className="w-full h-full rounded-lg overflow-hidden border border-slate-800 shadow-inner" />;
};
