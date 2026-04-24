'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface NodeData {
  id: string;
  lat: number;
  lng: number;
  label: string;
  pos: THREE.Vector3;
}

const GLOBAL_NODES = [
  { lat: 40.7128, lng: -74.0060, label: "Statue of Liberty" },
  { lat: 34.0522, lng: -118.2437, label: "Hollywood Sign" },
  { lat: 37.7749, lng: -122.4194, label: "Golden Gate Bridge" },
  { lat: 41.8781, lng: -87.6298, label: "Willis Tower" },
  { lat: 25.7617, lng: -80.1918, label: "Art Deco District" },
  { lat: 43.6510, lng: -79.3470, label: "CN Tower" },
  { lat: 49.2827, lng: -123.1207, label: "Stanley Park" },
  { lat: 19.4326, lng: -99.1332, label: "Aztec Ruins" },
  { lat: 23.1136, lng: -82.3666, label: "Classic Cars" },
  { lat: 4.7110, lng: -74.0721, label: "Andes Mountains" },
  { lat: -12.0464, lng: -77.0428, label: "Incan Heritage" },
  { lat: -22.9068, lng: -43.1729, label: "Christ the Redeemer" },
  { lat: -34.6037, lng: -58.3816, label: "Tango Clubs" },
  { lat: -33.4489, lng: -70.6693, label: "Andean Wineries" },
  { lat: 51.5074, lng: -0.1278, label: "Big Ben" },
  { lat: 48.8566, lng: 2.3522, label: "Eiffel Tower" },
  { lat: 40.4168, lng: -3.7038, label: "Prado Museum" },
  { lat: 41.9028, lng: 12.4964, label: "Colosseum" },
  { lat: 52.5200, lng: 13.4050, label: "Brandenburg Gate" },
  { lat: 37.9838, lng: 23.7275, label: "Parthenon" },
  { lat: 55.7558, lng: 37.6173, label: "Red Square" },
  { lat: 59.3293, lng: 18.0686, label: "Nordic Design" },
  { lat: 64.1466, lng: -21.9426, label: "Geothermal Springs" },
  { lat: 30.0444, lng: 31.2357, label: "Pyramids of Giza" },
  { lat: 6.5244, lng: 3.3792, label: "Afrobeats" },
  { lat: -1.2921, lng: 36.8219, label: "Safari Parks" },
  { lat: -33.9249, lng: 18.4241, label: "Table Mountain" },
  { lat: 33.5731, lng: -7.5898, label: "Hassan II Mosque" },
  { lat: 14.7167, lng: -17.4677, label: "African Renaissance" },
  { lat: 25.2048, lng: 55.2708, label: "Burj Khalifa" },
  { lat: 35.6892, lng: 51.3890, label: "Persian Carpets" },
  { lat: 41.0082, lng: 28.9784, label: "Hagia Sophia" },
  { lat: 19.0760, lng: 72.8777, label: "Bollywood" },
  { lat: 28.6139, lng: 77.2090, label: "Taj Mahal" },
  { lat: 13.7563, lng: 100.5018, label: "Street Food Market" },
  { lat: 1.3521, lng: 103.8198, label: "Marina Bay Sands" },
  { lat: -6.2088, lng: 106.8456, label: "Tropical Archipelago" },
  { lat: 14.5995, lng: 120.9842, label: "Jeepneys" },
  { lat: 35.6762, lng: 139.6503, label: "Shibuya Crossing" },
  { lat: 35.0116, lng: 135.7681, label: "Shinto Shrines" },
  { lat: 37.5665, lng: 126.9780, label: "K-Pop Culture" },
  { lat: 39.9042, lng: 116.4074, label: "Great Wall" },
  { lat: 31.2304, lng: 121.4737, label: "The Bund" },
  { lat: 22.3193, lng: 114.1694, label: "Victoria Peak" },
  { lat: 25.0330, lng: 121.5654, label: "Taipei 101" },
  { lat: -33.8688, lng: 151.2093, label: "Opera House" },
  { lat: -37.8136, lng: 144.9631, label: "Coffee Culture" },
  { lat: -36.8485, lng: 174.7633, label: "Sky Tower" },
  { lat: -17.7134, lng: 178.0650, label: "Coral Reefs" },
  { lat: 21.3069, lng: -157.8583, label: "Waikiki Beach" },
  { lat: 61.2181, lng: -149.9003, label: "Glaciers" },
  { lat: 24.7136, lng: 46.6753, label: "Desert Dunes" },
  { lat: 31.7683, lng: 35.2137, label: "Old City Walls" },
  { lat: 38.7223, lng: -9.1393, label: "Fado Music" },
  { lat: 53.3498, lng: -6.2603, label: "Celtic History" },
  { lat: 55.9533, lng: -3.1883, label: "Edinburgh Castle" },
  { lat: 59.9139, lng: 10.7522, label: "Viking Ships" },
  { lat: 60.1695, lng: 24.9354, label: "Saunas" },
  { lat: 47.3769, lng: 8.5417, label: "Lake Zurich" }
];

export default function GlobeVisualization() {
  const containerRef = useRef<HTMLDivElement>(null);
  const hoverPopupRef = useRef<HTMLDivElement>(null);
  const randomPopupRef = useRef<HTMLDivElement>(null);

  const hoverTextRef = useRef<HTMLSpanElement>(null);
  const randomTextRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const currentContainer = containerRef.current;
    if (!currentContainer) return;

    const width = currentContainer.clientWidth;
    const height = currentContainer.clientHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 240;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio);
    currentContainer.appendChild(renderer.domElement);

    const globeRadius = 65;

    const textureLoader = new THREE.TextureLoader();
    const earthTexture = textureLoader.load('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg');

    const globeGeometry = new THREE.SphereGeometry(globeRadius, 64, 64);

    const globeMaterial = new THREE.MeshPhongMaterial({
      map: earthTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      shininess: 15,
    });
    const globe = new THREE.Mesh(globeGeometry, globeMaterial);
    scene.add(globe);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
    directionalLight.position.set(100, 100, 150);
    scene.add(directionalLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;

    const generatedNodes: NodeData[] = GLOBAL_NODES.map((data, i) => {
      const phi = (90 - data.lat) * (Math.PI / 180);
      const theta = (data.lng + 180) * (Math.PI / 180);
      const x = -(globeRadius * Math.sin(phi) * Math.cos(theta));
      const z = globeRadius * Math.sin(phi) * Math.sin(theta);
      const y = globeRadius * Math.cos(phi);
      return { id: `n-${i}`, lat: data.lat, lng: data.lng, label: data.label, pos: new THREE.Vector3(x, y, z) };
    });

    const nodeGeometry = new THREE.SphereGeometry(0.8, 16, 16);
    const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const nodeMeshes = generatedNodes.map((n) => {
      const mesh = new THREE.Mesh(nodeGeometry, nodeMaterial.clone());
      mesh.position.copy(n.pos);
      mesh.userData = { label: n.label };
      globe.add(mesh);
      return mesh;
    });

    const createArc = (p1: THREE.Vector3, p2: THREE.Vector3) => {
      const distance = p1.distanceTo(p2);
      const points = [];
      const numPoints = Math.max(20, Math.floor(distance));

      for (let i = 0; i <= numPoints; i++) {
        const t = i / numPoints;
        const p = p1.clone().lerp(p2, t).normalize();
        const height = globeRadius + Math.sin(t * Math.PI) * (distance * 0.15 + 1.5);
        p.multiplyScalar(height);
        points.push(p);
      }

      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const material = new THREE.LineBasicMaterial({
        color: 0xa9b5df,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        linewidth: 1
      });
      return new THREE.Line(geometry, material);
    };

    const hubIndices = [0, 14, 29, 38, 45];
    const maxConnectionDistance = globeRadius * 1.5;

    for (let i = 0; i < generatedNodes.length; i++) {
      const distances = generatedNodes.map((n, idx) => ({ idx, dist: generatedNodes[i].pos.distanceTo(n.pos) }));
      distances.sort((a, b) => a.dist - b.dist);

      let connectionsMade = 0;
      for (let j = 1; j < distances.length; j++) {
        if (distances[j].dist < maxConnectionDistance) {
          const targetIdx = distances[j].idx;
          globe.add(createArc(generatedNodes[i].pos, generatedNodes[targetIdx].pos));
          connectionsMade++;
        }
        if (connectionsMade >= 2) break;
      }

      if (!hubIndices.includes(i) && Math.random() > 0.4) {
        let closestHub = hubIndices[0];
        let minHubDist = Infinity;
        for (const hubIdx of hubIndices) {
          const dist = generatedNodes[i].pos.distanceTo(generatedNodes[hubIdx].pos);
          if (dist < minHubDist) {
            minHubDist = dist;
            closestHub = hubIdx;
          }
        }
        if (minHubDist < maxConnectionDistance * 1.2) {
          globe.add(createArc(generatedNodes[i].pos, generatedNodes[closestHub].pos));
        }
      }
    }

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-1000, -1000);

    const onMouseMove = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / height) * 2 + 1;
    };

    window.addEventListener('mousemove', onMouseMove);

    let activeRandomMesh: THREE.Mesh | null = null;
    let randomPopupTimeout: NodeJS.Timeout;

    const pickRandomNode = () => {
      const frontNodes = nodeMeshes.filter(mesh => {
        const worldPos = new THREE.Vector3();
        mesh.getWorldPosition(worldPos);
        const camDir = camera.position.clone().normalize();
        const nodeDir = worldPos.clone().normalize();
        return nodeDir.dot(camDir) > 0.3;
      });

      if (frontNodes.length === 0) {
        randomPopupTimeout = setTimeout(pickRandomNode, 500);
        return;
      }

      activeRandomMesh = frontNodes[Math.floor(Math.random() * frontNodes.length)];
      if (randomPopupRef.current) randomPopupRef.current.style.opacity = '1';

      randomPopupTimeout = setTimeout(() => {
        if (randomPopupRef.current) randomPopupRef.current.style.opacity = '0';
        setTimeout(() => {
          activeRandomMesh = null;
          randomPopupTimeout = setTimeout(pickRandomNode, 1500 + Math.random() * 2000);
        }, 300);
      }, 3500);
    };

    randomPopupTimeout = setTimeout(pickRandomNode, 2000);

    const activeVector = new THREE.Vector3();

    let frameId: number;
    const animate = () => {
      frameId = requestAnimationFrame(animate);

      raycaster.setFromCamera(mouse, camera);
      const globeHit = raycaster.intersectObject(globe);
      controls.autoRotate = globeHit.length === 0;

      controls.update();

      const intersects = raycaster.intersectObjects(nodeMeshes);

      if (intersects.length > 0) {
        const obj = intersects[0].object as THREE.Mesh;
        (obj.material as THREE.MeshBasicMaterial).color.set(0xf9b17a);
        obj.scale.set(1.8, 1.8, 1.8);
        currentContainer.style.cursor = 'pointer';

        obj.getWorldPosition(activeVector);
        activeVector.project(camera);

        if (hoverPopupRef.current && hoverTextRef.current) {
          hoverPopupRef.current.style.display = 'block';
          hoverPopupRef.current.style.left = `${(activeVector.x + 1) * width / 2}px`;
          hoverPopupRef.current.style.top = `${-(activeVector.y - 1) * height / 2}px`;
          hoverTextRef.current.innerText = obj.userData.label;
        }
      } else {
        nodeMeshes.forEach(m => {
          (m.material as THREE.MeshBasicMaterial).color.set(0xffffff);
          m.scale.set(1, 1, 1);
        });
        currentContainer.style.cursor = globeHit.length > 0 ? 'grab' : 'default';
        if (hoverPopupRef.current) hoverPopupRef.current.style.display = 'none';
      }

      if (activeRandomMesh && randomPopupRef.current && randomTextRef.current) {
        activeRandomMesh.getWorldPosition(activeVector);

        const camDir = camera.position.clone().normalize();
        const nodeDir = activeVector.clone().normalize();

        if (nodeDir.dot(camDir) > 0.05) {
          activeVector.project(camera);
          randomPopupRef.current.style.display = 'block';
          randomPopupRef.current.style.left = `${(activeVector.x + 1) * width / 2}px`;
          randomPopupRef.current.style.top = `${-(activeVector.y - 1) * height / 2}px`;
          randomTextRef.current.innerText = activeRandomMesh.userData.label;
        } else {
          randomPopupRef.current.style.display = 'none';
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!currentContainer) return;
      const w = currentContainer.clientWidth;
      const h = currentContainer.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', handleResize);
      clearTimeout(randomPopupTimeout);
      cancelAnimationFrame(frameId);

      renderer.forceContextLoss();
      renderer.dispose();

      if (currentContainer && renderer.domElement) {
        currentContainer.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-[800px]">
      <div
        ref={hoverPopupRef}
        className="absolute z-50 pointer-events-none hidden"
        style={{ transform: 'translate(-50%, -150%)' }}
      >
        <div className="bg-white/10 backdrop-blur-md border border-white/20 text-white font-medium px-3 py-1.5 rounded-lg shadow-[0_8px_32px_rgba(0,0,0,0.5)] flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-[#f9b17a]" />
          <span ref={hoverTextRef} className="text-[11px] tracking-wide whitespace-nowrap"></span>
        </div>
      </div>
      <div
        ref={randomPopupRef}
        className="absolute z-40 pointer-events-none hidden transition-opacity duration-300"
        style={{ transform: 'translate(-50%, -150%)', opacity: 0 }}
      >
        <div className="bg-white/10 backdrop-blur-md border border-white/20 text-white font-medium px-3 py-1.5 rounded-lg shadow-[0_8px_32px_rgba(0,0,0,0.5)] flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-[#f9b17a] animate-pulse" />
          <span ref={randomTextRef} className="text-[11px] tracking-wide whitespace-nowrap"></span>
        </div>
      </div>
    </div>
  );
}