import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PCB } from '../types';
import { Play, Square, RefreshCw, AlertTriangle, CheckCircle2, Cpu, Zap, Activity, Compass, Flame, RotateCcw, ShieldAlert, Maximize2, Minimize2 } from 'lucide-react';

interface PCBStage3DProps {
  currentPCB: PCB | null;
  conveyorIsRunning: boolean;
  conveyorSpeed: number; // multiplier
  onStartConveyor: () => void;
  onStopConveyor: () => void;
  onTriggerInspection: () => void;
  inspectionState: 'IDLE' | 'MOVING_TO_STATION' | 'SCANNING' | 'DECIDING' | 'REJECTING' | 'PASSING_OK';
  scanProgress: number; // 0 to 100
}

export const PCBStage3D: React.FC<PCBStage3DProps> = ({
  currentPCB,
  conveyorIsRunning,
  conveyorSpeed,
  onStartConveyor,
  onStopConveyor,
  onTriggerInspection,
  inspectionState,
  scanProgress,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Full Screen Mode State & Sync
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      const elem = document.getElementById('pcb-stage-3d-system');
      if (elem) {
        if (elem.requestFullscreen) {
          elem.requestFullscreen().catch(() => {});
        } else if ((elem as any).webkitRequestFullscreen) {
          (elem as any).webkitRequestFullscreen();
        } else if ((elem as any).msRequestFullscreen) {
          (elem as any).msRequestFullscreen();
        }
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      } else if ((document as any).msExitFullscreen) {
        (document as any).msExitFullscreen();
      }
      setIsFullscreen(false);
    }
    
    // Trigger window resize event on transition
    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
    setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNative = !!document.fullscreenElement;
      setIsFullscreen(isNative);
      // Ensure canvas updates instantly on native exit
      setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Stats for overlay
  const [motorTemp, setMotorTemp] = useState(31.5);
  const [localOkCount, setLocalOkCount] = useState(0);
  const [localDefectCount, setLocalDefectCount] = useState(0);
  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);
  const [pressure, setPressure] = useState(6.2);

  // References for Three.js animations
  const pcbGroupRef = useRef<THREE.Group | null>(null);
  const gearsRef = useRef<THREE.Mesh[]>([]);
  const rollersRef = useRef<THREE.Mesh[]>([]);
  const laserRef = useRef<THREE.Mesh | null>(null);
  const laserBeamRef = useRef<THREE.Mesh | null>(null);
  const pistonShaftRef = useRef<THREE.Mesh | null>(null);
  const pistonBumperRef = useRef<THREE.Mesh | null>(null);
  const aoiDomeLightRef = useRef<THREE.PointLight | null>(null);
  const statusIndicatorLightRef = useRef<THREE.PointLight | null>(null);
  
  // Strobe state for warning flashing
  const warningFlashRef = useRef<boolean>(false);

  // Physical tracking of the PCB falling animation
  const pcbAnimStateRef = useRef<{
    phase: 'riding' | 'falling' | 'sliding' | 'dispatched';
    elapsed: number;
    startX: number;
    startY: number;
    startZ: number;
    rotX: number;
    rotY: number;
    rotZ: number;
  }>({
    phase: 'riding',
    elapsed: 0,
    startX: 0,
    startY: 0,
    startZ: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
  });

  // Track PCB ID changes to update statistics
  useEffect(() => {
    if (!currentPCB) {
      pcbAnimStateRef.current = {
        phase: 'riding',
        elapsed: 0,
        startX: -6,
        startY: 0.35,
        startZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
      };
      return;
    }

    const pos = currentPCB.conveyorPosition;

    // Transition A: Rejecting reaches piston coordinate (75%)
    if (inspectionState === 'REJECTING' && pos >= 74.5 && pcbAnimStateRef.current.phase === 'riding') {
      pcbAnimStateRef.current = {
        phase: 'falling',
        elapsed: 0,
        startX: 3.0, // position around 75% translates to X = 3
        startY: 0.35,
        startZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
      };

      if (lastLoggedId !== currentPCB.id) {
        setLocalDefectCount((prev) => prev + 1);
        setLastLoggedId(currentPCB.id);
      }
    }

    // Transition B: OK reaches end coordinate (92%)
    if (inspectionState === 'PASSING_OK' && pos >= 92 && pcbAnimStateRef.current.phase === 'riding') {
      pcbAnimStateRef.current = {
        phase: 'sliding',
        elapsed: 0,
        startX: 5.04, // 92% translates to X = 5.04
        startY: 0.35,
        startZ: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
      };

      if (lastLoggedId !== currentPCB.id) {
        setLocalOkCount((prev) => prev + 1);
        setLastLoggedId(currentPCB.id);
      }
    }
  }, [currentPCB, inspectionState, lastLoggedId]);

  // Handle Motor temperature and pressure simulation
  useEffect(() => {
    let interval: number;
    if (conveyorIsRunning) {
      interval = window.setInterval(() => {
        setMotorTemp((prev) => Math.min(68.5, prev + Math.random() * 0.4 * conveyorSpeed));
        setPressure((p) => Math.max(5.8, Math.min(6.5, p + (Math.random() - 0.5) * 0.1)));
      }, 1000);
    } else {
      interval = window.setInterval(() => {
        setMotorTemp((prev) => Math.max(31.2, prev - Math.random() * 0.2));
        setPressure((p) => Math.max(6.1, Math.min(6.3, p + (Math.random() - 0.5) * 0.05)));
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [conveyorIsRunning, conveyorSpeed]);

  // Main Three.js setup
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    // Get exact dimension of parent container
    const width = container.clientWidth;
    const height = isFullscreen ? (container.clientHeight || 550) : 460;

    // 1. Scene & Camera Setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09090b'); // Matches zinc-950

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    // Positioned overhead in isometric angle
    camera.position.set(0, 8, 11);

    // 2. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 3. Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.05; // Prevent camera from going underground
    controls.minDistance = 5;
    controls.maxDistance = 25;
    controls.target.set(0, -0.5, 0);

    // 4. Lights Setup
    // Soft overall ambient light
    const ambientLight = new THREE.AmbientLight('#ffffff', 0.15);
    scene.add(ambientLight);

    // Overhead directional light representing factory ambient lighting
    const dirLight = new THREE.DirectionalLight('#ffffff', 0.6);
    dirLight.position.set(5, 15, 5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 25;
    dirLight.shadow.camera.left = -8;
    dirLight.shadow.camera.right = 8;
    dirLight.shadow.camera.top = 8;
    dirLight.shadow.camera.bottom = -8;
    scene.add(dirLight);

    // Blue-cyan industrial room glow from back
    const blueGlow = new THREE.PointLight('#06b6d4', 0.35, 15);
    blueGlow.position.set(-6, 3, -4);
    scene.add(blueGlow);

    // AOI Camera Spotlight inside dome - shines bright down onto center (0, 0, 0)
    const aoiSpotlight = new THREE.SpotLight('#ffffff', 1.5, 8, Math.PI / 4, 0.4, 1.2);
    aoiSpotlight.position.set(0, 3.5, 0);
    aoiSpotlight.target.position.set(0, 0, 0);
    aoiSpotlight.castShadow = true;
    scene.add(aoiSpotlight);
    scene.add(aoiSpotlight.target);

    // Dynamic colored point light inside dome for AOI state indicators
    const domePointLight = new THREE.PointLight('#10b981', 0.8, 6);
    domePointLight.position.set(0, 2.5, 0);
    scene.add(domePointLight);
    aoiDomeLightRef.current = domePointLight;

    // Strobe Alert Point Light (red) located on top of the dome structure
    const alarmLight = new THREE.PointLight('#ef4444', 0.0, 10);
    alarmLight.position.set(0, 4.0, 0);
    scene.add(alarmLight);
    statusIndicatorLightRef.current = alarmLight;

    // 5. Creating static SMT Station 3D Meshes

    // Conveyor Bed Frame (Metallic Box)
    const conveyorWidth = 13.0;
    const conveyorHeight = 0.6;
    const conveyorDepth = 1.6;

    const frameGeo = new THREE.BoxGeometry(conveyorWidth, conveyorHeight, conveyorDepth);
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#27272a', // Zinc-800
      roughness: 0.35,
      metalness: 0.8,
    });
    const conveyorFrame = new THREE.Mesh(frameGeo, frameMat);
    conveyorFrame.position.set(0, 0, 0);
    conveyorFrame.receiveShadow = true;
    conveyorFrame.castShadow = true;
    scene.add(conveyorFrame);

    // Conveyor Rubber Belt Track (Black thin sheet sitting on top)
    const beltGeo = new THREE.BoxGeometry(conveyorWidth - 0.05, 0.08, conveyorDepth - 0.08);
    const beltMat = new THREE.MeshStandardMaterial({
      color: '#111113', // Deep charcoal
      roughness: 0.9,
      metalness: 0.05,
    });
    const conveyorBelt = new THREE.Mesh(beltGeo, beltMat);
    conveyorBelt.position.set(0, 0.31, 0);
    conveyorBelt.receiveShadow = true;
    scene.add(conveyorBelt);

    // Rollers on ends (Cylinders)
    const rollerGeo = new THREE.CylinderGeometry(0.25, 0.25, conveyorDepth - 0.05, 16);
    const rollerMat = new THREE.MeshStandardMaterial({
      color: '#71717a', // Steel
      roughness: 0.15,
      metalness: 0.95,
    });

    const leftRoller = new THREE.Mesh(rollerGeo, rollerMat);
    leftRoller.rotation.x = Math.PI / 2;
    leftRoller.position.set(-conveyorWidth / 2 + 0.2, 0, 0);
    leftRoller.castShadow = true;
    scene.add(leftRoller);

    const rightRoller = new THREE.Mesh(rollerGeo, rollerMat);
    rightRoller.rotation.x = Math.PI / 2;
    rightRoller.position.set(conveyorWidth / 2 - 0.2, 0, 0);
    rightRoller.castShadow = true;
    scene.add(rightRoller);

    rollersRef.current = [leftRoller, rightRoller];

    // Conveyor structural support legs
    const legGeo = new THREE.BoxGeometry(0.4, 2.5, 0.4);
    const footGeo = new THREE.BoxGeometry(0.8, 0.15, 0.8);
    const legPositions = [
      [-5, -1.25, 0.6],
      [-5, -1.25, -0.6],
      [5, -1.25, 0.6],
      [5, -1.25, -0.6],
    ];

    legPositions.forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(x, y, z);
      leg.castShadow = true;
      scene.add(leg);

      const foot = new THREE.Mesh(footGeo, frameMat);
      foot.position.set(x, y - 1.25, z);
      foot.castShadow = true;
      scene.add(foot);
    });

    // 4 Mechanical Gears underneath belt
    const gearGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 12);
    const gearMat = new THREE.MeshStandardMaterial({
      color: '#52525b', // Muted silver
      roughness: 0.4,
      metalness: 0.85,
    });

    const gearPositions = [-4.5, -1.5, 1.5, 4.5];
    gearsRef.current = [];

    gearPositions.forEach((x, index) => {
      const gear = new THREE.Mesh(gearGeo, gearMat);
      // Place them on front face of conveyor belt
      gear.position.set(x, -0.5, 0.82);
      gear.rotation.x = Math.PI / 2;
      gear.castShadow = true;
      scene.add(gear);
      gearsRef.current.push(gear);

      // Axle nut
      const axleGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.15, 6);
      const axle = new THREE.Mesh(axleGeo, rollerMat);
      axle.position.set(x, -0.5, 0.9);
      axle.rotation.x = Math.PI / 2;
      scene.add(axle);
    });

    // Conveyor Side safety yellow-black stripes (Procedural geometry approach)
    const stripeMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b', // Yellow
      roughness: 0.5,
    });
    const blackStripeMat = new THREE.MeshStandardMaterial({
      color: '#09090b', // Black
      roughness: 0.5,
    });

    // Render a high-contrast danger rail along the front
    const railFrameGeo = new THREE.BoxGeometry(conveyorWidth + 0.1, 0.12, 0.03);
    const dangerRail = new THREE.Mesh(railFrameGeo, stripeMat);
    dangerRail.position.set(0, 0.2, 0.82);
    scene.add(dangerRail);

    // Add black diagonal steps to create warning pattern
    for (let i = 0; i < 20; i++) {
      const sliceGeo = new THREE.BoxGeometry(0.15, 0.12, 0.01);
      const blackSlice = new THREE.Mesh(sliceGeo, blackStripeMat);
      blackSlice.position.set(-conveyorWidth / 2 + 0.3 + (i * 0.65), 0.2, 0.84);
      blackSlice.rotation.y = 0.05;
      blackSlice.rotation.z = -0.45; // angle of stripe
      scene.add(blackSlice);
    }

    // 6. AOI Camera Inspection Dome Structure (Centered over X = 0)
    // Mechanical support arches (arcos metálicos de la estación)
    const archMat = new THREE.MeshStandardMaterial({
      color: '#3f3f46', // Zinc-700
      roughness: 0.2,
      metalness: 0.9,
    });

    const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.8, 0.25), archMat);
    archLeft.position.set(-1.2, 1.5, 0);
    archLeft.castShadow = true;
    scene.add(archLeft);

    const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.8, 0.25), archMat);
    archRight.position.set(1.2, 1.5, 0);
    archRight.castShadow = true;
    scene.add(archRight);

    const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.25, 0.25), archMat);
    archTop.position.set(0, 3.4, 0);
    archTop.castShadow = true;
    scene.add(archTop);

    // Industrial Dome Hermetic Enclosure (Semicircular glass-like chamber)
    const domeEnclosureGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.5, 16, 1, true, 0, Math.PI);
    const domeEnclosureMat = new THREE.MeshPhysicalMaterial({
      color: '#0e7490', // Teal transparent shield
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.6,
      side: THREE.DoubleSide,
    });
    const domeEnclosure = new THREE.Mesh(domeEnclosureGeo, domeEnclosureMat);
    domeEnclosure.rotation.z = Math.PI / 2;
    domeEnclosure.rotation.x = Math.PI;
    domeEnclosure.position.set(0, 1.5, 0);
    scene.add(domeEnclosure);

    // Gantry Robot Slider Camera Mount (Moves along X axis based on target PCB)
    const gantryCarriage = new THREE.Group();
    scene.add(gantryCarriage);

    const carriageBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.4, 0.6),
      new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.8, roughness: 0.3 })
    );
    carriageBody.position.set(0, 3.1, 0);
    carriageBody.castShadow = true;
    gantryCarriage.add(carriageBody);

    // Metal cylindrical rod representing camera height
    const cameraCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.8, 16),
      new THREE.MeshStandardMaterial({ color: '#71717a', metalness: 0.9, roughness: 0.1 })
    );
    cameraCyl.position.set(0, 2.6, 0);
    cameraCyl.castShadow = true;
    gantryCarriage.add(cameraCyl);

    // Ring lens with glowing neon indicator on face
    const lensRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.15, 16),
      new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.8, roughness: 0.2 })
    );
    lensRing.position.set(0, 2.15, 0);
    lensRing.castShadow = true;
    gantryCarriage.add(lensRing);

    // 7. Laser Scan Cone (Teal translucent cone emitted when scanning)
    const laserConeGeo = new THREE.ConeGeometry(0.9, 1.8, 24, 1, true);
    const laserConeMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee', // Cyan
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const laserCone = new THREE.Mesh(laserConeGeo, laserConeMat);
    laserCone.position.set(0, 1.25, 0);
    laserCone.visible = false;
    scene.add(laserCone);
    laserRef.current = laserCone;

    // Laser horizontal sweep beam line
    const laserLineGeo = new THREE.BoxGeometry(1.6, 0.03, 0.6);
    const laserLineMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
    });
    const laserBeam = new THREE.Mesh(laserLineGeo, laserLineMat);
    laserBeam.position.set(0, 0.35, 0);
    laserBeam.visible = false;
    scene.add(laserBeam);
    laserBeamRef.current = laserBeam;

    // 8. Rejection Pneumatic Cylinder Actuator (Placed at X = 3.0)
    const pistonGroup = new THREE.Group();
    pistonGroup.position.set(3.0, 1.8, 0);
    scene.add(pistonGroup);

    // Heavy main body block (Solenoid valve)
    const pistonBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.7, 0.5),
      new THREE.MeshStandardMaterial({ color: '#52525b', metalness: 0.85, roughness: 0.2 })
    );
    pistonBody.position.set(0, 0, 0);
    pistonBody.castShadow = true;
    pistonGroup.add(pistonBody);

    // Chrome retractable shaft cylinder
    const pistonShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: '#d4d4d8', metalness: 0.98, roughness: 0.05 })
    );
    pistonShaft.position.set(0, -0.4, 0); // moves down on trigger
    pistonShaft.castShadow = true;
    pistonGroup.add(pistonShaft);
    pistonShaftRef.current = pistonShaft;

    // Red solid pusher bumper pad
    const padBumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.15, 0.7),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.6, metalness: 0.1 })
    );
    padBumper.position.set(0, -0.85, 0);
    padBumper.castShadow = true;
    pistonGroup.add(padBumper);
    pistonBumperRef.current = padBumper;

    // Dual air feedpipes winding back
    const pipeMat = new THREE.MeshStandardMaterial({ color: '#312e81', roughness: 0.3 }); // Dark blue plastic
    const pipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), pipeMat);
    pipe1.position.set(-0.28, 0.2, 0);
    pipe1.rotation.z = Math.PI / 3;
    pistonGroup.add(pipe1);

    const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), pipeMat);
    pipe2.position.set(0.28, 0.1, 0);
    pipe2.rotation.z = -Math.PI / 3;
    pistonGroup.add(pipe2);

    // 9. Scrap Rejects Bin & Slide Chute (Below X = 3)
    const chuteMat = new THREE.MeshStandardMaterial({
      color: '#1f2937', // Grey
      roughness: 0.4,
      metalness: 0.8,
      side: THREE.DoubleSide,
    });

    const rejectChute = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 1.2), chuteMat);
    rejectChute.position.set(3.0, -0.15, -1.0);
    rejectChute.rotation.x = -Math.PI / 5; // Sloped outwards
    scene.add(rejectChute);

    // Deep bin box (Red highlight)
    const scrapBinGroup = new THREE.Group();
    scrapBinGroup.position.set(3.0, -1.5, -1.75);
    scene.add(scrapBinGroup);

    // Red outer tub
    const scrapOuter = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.0, 1.3),
      new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.4 })
    );
    scrapOuter.castShadow = true;
    scrapBinGroup.add(scrapOuter);

    // Internal dark hollow area
    const scrapInner = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.9, 1.15),
      new THREE.MeshBasicMaterial({ color: '#09090b' })
    );
    scrapInner.position.set(0, 0.1, 0);
    scrapBinGroup.add(scrapInner);

    // 10. Conforme (OK) Output Slide Chute & Bin (Right of track at X = 5.8)
    const okChute = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.8), chuteMat);
    okChute.position.set(6.25, -0.1, 0);
    okChute.rotation.z = -Math.PI / 6; // Sloped to the right
    scene.add(okChute);

    const okBinGroup = new THREE.Group();
    okBinGroup.position.set(7.35, -1.5, 0);
    scene.add(okBinGroup);

    // Green outer tub
    const okOuter = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.0, 1.3),
      new THREE.MeshStandardMaterial({ color: '#064e3b', roughness: 0.4 })
    );
    okOuter.castShadow = true;
    okBinGroup.add(okOuter);

    // Internal dark hollow area
    const okInner = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.9, 1.15),
      new THREE.MeshBasicMaterial({ color: '#09090b' })
    );
    okInner.position.set(0, 0.1, 0);
    okBinGroup.add(okInner);


    // 11. DYNAMIC COMPONENT: Physical PCB Board Group
    // We will instanciate the mesh once and reposition it continuously
    const pcbGroup = new THREE.Group();
    pcbGroupRef.current = pcbGroup;
    scene.add(pcbGroup);

    // Circuit board plate
    const boardPlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.08, 0.95),
      new THREE.MeshStandardMaterial({
        color: '#14532d', // Default green
        roughness: 0.25,
        metalness: 0.1,
      })
    );
    boardPlate.castShadow = true;
    boardPlate.receiveShadow = true;
    pcbGroup.add(boardPlate);

    // Add gold connectors along the front and back edge of the board
    const goldMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.9, roughness: 0.1 });
    for (let j = 0; j < 6; j++) {
      const pinFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.05), goldMat);
      pinFront.position.set(-0.6 + (j * 0.24), 0.045, 0.465);
      pcbGroup.add(pinFront);

      const pinBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.05), goldMat);
      pinBack.position.set(-0.6 + (j * 0.24), 0.045, -0.465);
      pcbGroup.add(pinBack);
    }

    // Add basic SMT components (Processors, microcontrollers, capacitors)
    const chipMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4, metalness: 0.2 });
    const mainCPU = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 0.35), chipMat);
    mainCPU.position.set(-0.25, 0.09, 0.05);
    mainCPU.castShadow = true;
    pcbGroup.add(mainCPU);

    const goldCore = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.15), goldMat);
    goldCore.position.set(-0.25, 0.145, 0.05);
    pcbGroup.add(goldCore);

    // Minor SMT capacitors
    const cap1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.15), new THREE.MeshStandardMaterial({ color: '#b45309' }));
    cap1.position.set(0.2, 0.09, 0.2);
    pcbGroup.add(cap1);

    const cap2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.15), new THREE.MeshStandardMaterial({ color: '#b45309' }));
    cap2.position.set(0.35, 0.09, 0.2);
    pcbGroup.add(cap2);

    const cap3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.1 }));
    cap3.position.set(0.3, 0.1, -0.15);
    cap3.rotation.y = Math.PI / 4;
    pcbGroup.add(cap3);

    // 12. Active on-board Status indicator Light
    const boardLedGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8);
    const boardLedMat = new THREE.MeshBasicMaterial({ color: '#10b981' });
    const boardLed = new THREE.Mesh(boardLedGeo, boardLedMat);
    boardLed.position.set(-0.55, 0.09, -0.25);
    pcbGroup.add(boardLed);


    // Handle window resizing cleanly
    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = isFullscreen ? (container.clientHeight || 550) : 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);


    // 13. ANIMATION RENDER LOOP (At 60 FPS)
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const render = () => {
      const elapsed = clock.getElapsedTime();
      const delta = clock.getDelta();

      // A. Spin Gears and Rollers if Conveyor is Active
      if (conveyorIsRunning) {
        gearsRef.current.forEach((gear) => {
          gear.rotation.y += conveyorSpeed * 0.04; // rotate around cylinder axis
        });
        rollersRef.current.forEach((roller) => {
          roller.rotation.y += conveyorSpeed * 0.04;
        });
      }

      // B. Update AOI Dome Dynamic Light Indicators based on State
      if (inspectionState === 'SCANNING') {
        // Scanning: Fluctuating neon cyan illumination
        domePointLight.color.setHex(0x06b6d4); // Cyan
        domePointLight.intensity = 1.0 + Math.sin(elapsed * 25) * 0.3;
        
        // Turn on laser scan cone meshes
        laserCone.visible = true;
        laserBeam.visible = true;

        // Position camera carriage exactly at center (0, 3.1, 0)
        gantryCarriage.position.x = 0;

        // Animate laser sweep height from Y = 0.35 to 2.15
        const sweepHeight = 0.35 + (scanProgress / 100) * 1.5;
        laserBeam.position.y = sweepHeight;
        
        // Disable warning alarm
        alarmLight.intensity = 0;
      } 
      else if (inspectionState === 'DECIDING') {
        // Deciding: flashing yellow processing
        domePointLight.color.setHex(0xeab308); // Yellow
        domePointLight.intensity = 0.5 + (Math.sin(elapsed * 15) > 0 ? 0.7 : 0.0);
        
        laserCone.visible = false;
        laserBeam.visible = false;
        alarmLight.intensity = 0;
      } 
      else if (inspectionState === 'REJECTING') {
        // Rejecting error state: High frequency flashing red strobe light
        domePointLight.color.setHex(0xef4444); // Red
        domePointLight.intensity = 1.2;

        laserCone.visible = false;
        laserBeam.visible = false;

        // Pulse the overhead industrial alarm strobe
        warningFlashRef.current = Math.sin(elapsed * 18) > 0;
        alarmLight.intensity = warningFlashRef.current ? 1.8 : 0.05;
      } 
      else if (inspectionState === 'PASSING_OK') {
        // Compliant: Steady soothing green
        domePointLight.color.setHex(0x10b981); // Emerald
        domePointLight.intensity = 0.9;

        laserCone.visible = false;
        laserBeam.visible = false;
        alarmLight.intensity = 0;
      } 
      else {
        // IDLE: Ambient faint white/teal
        domePointLight.color.setHex(0x3f3f46); // Muted
        domePointLight.intensity = 0.15;

        laserCone.visible = false;
        laserBeam.visible = false;
        alarmLight.intensity = 0;
      }

      // C. Update Dynamic PCB Physical Coordinates and Interpolations
      if (currentPCB) {
        pcbGroup.visible = true;

        // Configure PCB visual board base colors based on its specs
        const mat = boardPlate.material as THREE.MeshStandardMaterial;
        if (currentPCB.isCustomImage) {
          mat.color.setHex(0x042f2e); // Teal/Emerald
        } else if (currentPCB.type === 'POWER_STAGE') {
          mat.color.setHex(0x18181b); // Charcoal Carbon Fiber
        } else if (currentPCB.type === 'RF_TRANSCEIVER') {
          mat.color.setHex(0x1e3a8a); // Industrial Navy Blue
        } else if (currentPCB.type === 'SENSOR_ARRAY') {
          mat.color.setHex(0x7c2d12); // Rust Orange/Brown
        } else {
          mat.color.setHex(0x14532d); // PCB Green
        }

        // Configure local board status LED
        const ledMat = boardLed.material as THREE.MeshBasicMaterial;
        if (currentPCB.conveyorPosition >= 48) {
          if (currentPCB.status === 'OK') {
            ledMat.color.setHex(0x34d399); // Solid Green
          } else {
            // Defective: flash red
            ledMat.color.setHex(Math.sin(elapsed * 15) > 0 ? 0xef4444 : 0x450a0a);
          }
        } else {
          ledMat.color.setHex(0x3f3f46); // Off
        }

        // PHYSICAL ANIMATION STAGES FOR PCB
        const animState = pcbAnimStateRef.current;

        if (animState.phase === 'riding') {
          // A. Standard linear alignment on top of conveyor tracks
          // conveyorPosition maps 0 to 100% -> coordinate -6.0 to +6.0
          const tX = -6.0 + (currentPCB.conveyorPosition / 100) * 12.0;
          
          pcbGroup.position.set(tX, 0.35, 0);
          pcbGroup.rotation.set(0, 0, 0);

          // Track camera carriage overhead if PCB is approaching center station
          if (currentPCB.conveyorPosition < 55) {
            gantryCarriage.position.x = Math.max(-2.5, Math.min(2.5, tX));
          } else {
            // Home gantry
            gantryCarriage.position.x += (0 - gantryCarriage.position.x) * 0.1;
          }

          // retract piston fully
          if (pistonShaftRef.current && pistonBumperRef.current) {
            pistonShaftRef.current.position.y += (-0.4 - pistonShaftRef.current.position.y) * 0.15;
            pistonBumperRef.current.position.y += (-0.85 - pistonBumperRef.current.position.y) * 0.15;
          }
        } 
        else if (animState.phase === 'falling') {
          // B. Defective PCB hit by piston, falling into the Scrap box at X = 3
          animState.elapsed += 0.016; // frame increments

          const t = Math.min(1.0, animState.elapsed / 0.7); // 0.7s total duration

          // Fast fire of piston shaft downwards
          if (pistonShaftRef.current && pistonBumperRef.current) {
            if (t < 0.2) {
              pistonShaftRef.current.position.y = -0.72; // fully extended down
              pistonBumperRef.current.position.y = -1.18;
            } else {
              // retract slowly
              pistonShaftRef.current.position.y += (-0.4 - pistonShaftRef.current.position.y) * 0.1;
              pistonBumperRef.current.position.y += (-0.85 - pistonBumperRef.current.position.y) * 0.1;
            }
          }

          // PCB physical parabolic displacement plunging into the Red bin
          // Starts at (3.0, 0.35, 0) -> ends at (3.0, -1.5, -1.75)
          const currX = 3.0;
          
          // Y displacement: pushes down instantly then drops
          let currY;
          if (t < 0.15) {
            currY = 0.35 - t * 4.0; // struck down
          } else {
            currY = -0.25 - (t - 0.15) * 2.0; // gravitational pull
          }

          // Z displacement moves outwards into negative Z (front of conveyor)
          const currZ = - (t * 1.75);

          pcbGroup.position.set(currX, currY, currZ);

          // Intense physical rolling/tumbling rotations during fall
          pcbGroup.rotation.x = t * Math.PI * 2.5;
          pcbGroup.rotation.y = t * Math.PI * 1.5;
          pcbGroup.rotation.z = t * Math.PI * 0.8;

          if (t >= 1.0) {
            // Hide PCB once fully landed inside the bucket
            pcbGroup.visible = false;
            animState.phase = 'dispatched';
          }
        } 
        else if (animState.phase === 'sliding') {
          // C. Compliant PCB sliding off the right conveyor end into the green bin at X = 7.35
          animState.elapsed += 0.016;
          const t = Math.min(1.0, animState.elapsed / 0.6); // 0.6 seconds slide

          // Starts at X = 5.04 -> exits right X = 7.35, dropping down to Y = -1.5
          const currX = 5.04 + t * 2.31;
          const currY = 0.35 - (t * t) * 1.85; // curved slide down
          const currZ = 0; // stays inline

          pcbGroup.position.set(currX, currY, currZ);

          // Slopes down around Z-axis as it slides
          pcbGroup.rotation.z = - t * (Math.PI / 3);
          pcbGroup.rotation.x = t * (Math.PI / 8);

          if (t >= 1.0) {
            pcbGroup.visible = false;
            animState.phase = 'dispatched';
          }
        }
      } else {
        // No active PCB inside line, hide mesh
        pcbGroup.visible = false;
        
        // Home overhead camera
        gantryCarriage.position.x += (0 - gantryCarriage.position.x) * 0.05;

        // retract piston
        if (pistonShaftRef.current && pistonBumperRef.current) {
          pistonShaftRef.current.position.y += (-0.4 - pistonShaftRef.current.position.y) * 0.15;
          pistonBumperRef.current.position.y += (-0.85 - pistonBumperRef.current.position.y) * 0.15;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    // Clean up WebGL resources on component unmount
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      controls.dispose();
      renderer.dispose();
      
      // Recursive deep geometry/material cleanup
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        
        if (object.geometry) object.geometry.dispose();

        if (Array.isArray(object.material)) {
          object.material.forEach((mat) => mat.dispose());
        } else if (object.material) {
          object.material.dispose();
        }
      });
    };
  }, [conveyorIsRunning, conveyorSpeed, inspectionState, currentPCB, scanProgress, isFullscreen]);

  // tower-stack lights classes for industrial semaphore panel
  const getStackLightState = (color: 'red' | 'yellow' | 'green') => {
    if (color === 'red') {
      return inspectionState === 'REJECTING'
        ? 'bg-red-500 shadow-[0_0_12px_#ef4444] border-red-300 scale-110'
        : 'bg-red-950/70 border-transparent opacity-40';
    }
    if (color === 'yellow') {
      return inspectionState === 'SCANNING' || inspectionState === 'DECIDING'
        ? 'bg-amber-400 shadow-[0_0_12px_#f59e0b] border-amber-200 scale-110'
        : 'bg-amber-950/70 border-transparent opacity-40';
    }
    // green
    return conveyorIsRunning && inspectionState !== 'REJECTING'
      ? 'bg-emerald-500 shadow-[0_0_12px_#10b981] border-emerald-300 scale-110'
      : 'bg-emerald-950/70 border-transparent opacity-40';
  };

  // Determine current readable inspection phase text
  const getPhaseText = () => {
    switch (inspectionState) {
      case 'MOVING_TO_STATION': return 'ALIMENTANDO PLACA PCB...';
      case 'SCANNING': return `ESCANEANDO [AOI LASER] - ${scanProgress.toFixed(0)}%`;
      case 'DECIDING': return 'INFERENCIA YOLOv8 + GRAD-CAM...';
      case 'REJECTING': return 'FALLO CAPTURADO - EXPULSANDO PIEZA';
      case 'PASSING_OK': return 'NOMINAL - DESPACHANDO LOTE';
      default: return conveyorIsRunning ? 'NOMINAL - ESPERANDO PLACA' : 'SISTEMA NOMINAL STANDBY';
    }
  };

  return (
    <div 
      className={`${
        isFullscreen 
          ? 'fixed inset-0 z-50 bg-zinc-950 p-4 md:p-6 flex flex-col justify-between overflow-y-auto select-none' 
          : 'bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl relative select-none'
      }`} 
      id="pcb-stage-3d-system"
    >
      
      {/* Upper info ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-zinc-950 px-5 py-3.5 border-b border-zinc-850">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-400 animate-pulse" />
            <h3 className="text-xs font-black tracking-widest text-zinc-300 uppercase font-mono">
              ESTACIÓN DE CONTROL ROBÓTICA 3D INTEGRAL
            </h3>
          </div>
          <p className="text-[10px] text-zinc-500 font-mono mt-0.5 uppercase tracking-tight">
            VISTA EN TIEMPO REAL CON ÓPTICA AOI PRO Y SOLENOIDE DE EXPULSIÓN DE DOBLE ACCIÓN
          </p>
        </div>

        {/* Floating Stack Light */}
        <div className="flex items-center gap-3">
          {/* Full Screen Toggle Button */}
          <button
            onClick={toggleFullscreen}
            className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-all flex items-center justify-center gap-1.5 font-mono text-[10px] font-bold cursor-pointer"
            title={isFullscreen ? "Salir de Pantalla Completa" : "Ver en Pantalla Completa"}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                <span className="hidden sm:inline uppercase">MINIMIZAR</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden sm:inline uppercase">PANTALLA COMPLETA</span>
              </>
            )}
          </button>

          <div className="bg-zinc-900 px-3 py-1 border border-zinc-800 rounded-lg flex items-center gap-2">
            <span className="text-[9px] font-mono text-zinc-400 uppercase font-black tracking-wider">SEMAFORO:</span>
            <div className="flex items-center gap-1.5 bg-zinc-950 px-2 py-1 rounded border border-zinc-850">
              <div className={`w-3.5 h-3.5 rounded-full transition-all duration-300 border ${getStackLightState('red')}`} title="ALERTA PARO" />
              <div className={`w-3.5 h-3.5 rounded-full transition-all duration-300 border ${getStackLightState('yellow')}`} title="PROCESO" />
              <div className={`w-3.5 h-3.5 rounded-full transition-all duration-300 border ${getStackLightState('green')}`} title="NOMINAL" />
            </div>
          </div>

          <div className="bg-zinc-900 px-3 py-1.5 border border-zinc-800 rounded-lg text-[10px] font-mono font-bold flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${
              inspectionState === 'REJECTING' ? 'bg-red-500 animate-ping' :
              inspectionState === 'SCANNING' || inspectionState === 'DECIDING' ? 'bg-yellow-400 animate-pulse' :
              conveyorIsRunning ? 'bg-green-500 animate-pulse' : 'bg-zinc-600'
            }`} />
            <span className="text-zinc-300">{getPhaseText()}</span>
          </div>
        </div>
      </div>

      {/* THREE.JS WORKSPACE CANVAS CONTAINER */}
      <div className={`relative w-full ${isFullscreen ? 'flex-1 min-h-[350px] md:min-h-[500px] my-3' : 'h-[460px]'}`} ref={containerRef}>
        <canvas ref={canvasRef} className="block w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Overlay overlay CAD instructions in top corner */}
        <div className="absolute top-3 left-4 pointer-events-none bg-zinc-950/90 border border-zinc-800 p-2.5 rounded-lg text-[10px] font-mono text-zinc-400 max-w-xs space-y-1.5 backdrop-blur-sm shadow-xl">
          <div className="text-zinc-200 font-bold uppercase tracking-wider text-[11px] border-b border-zinc-800 pb-1 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            ENTORNO INTERACTIVO 3D
          </div>
          <p className="leading-relaxed">Arrastre el mouse para rotar el gemelo digital. Use la rueda de scroll para hacer zoom y el clic derecho para desplazar el plano.</p>
          <div className="grid grid-cols-2 gap-1 text-[9px] pt-1 border-t border-zinc-900">
            <div>Placa X: <span className="text-zinc-200 font-bold">{currentPCB ? `${currentPCB.conveyorPosition.toFixed(0)}%` : 'N/A'}</span></div>
            <div>Pistón: <span className="text-zinc-200 font-bold">3.4 Bar</span></div>
          </div>
        </div>

        {/* Real-time counters absolute overlay panel */}
        <div className="absolute top-3 right-4 pointer-events-none flex flex-col gap-2">
          {/* Bin counters */}
          <div className="bg-zinc-950/90 border border-zinc-800 p-3 rounded-lg font-mono text-[10px] space-y-2 backdrop-blur-sm shadow-xl">
            <span className="text-zinc-400 uppercase font-black block tracking-wider border-b border-zinc-800 pb-1.5 mb-1.5">CONTADORES DE LÍNEA</span>
            
            <div className="flex justify-between items-center gap-6">
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> CONFORME:
              </span>
              <span className="text-emerald-400 font-extrabold text-sm">{localOkCount} PCB</span>
            </div>

            <div className="flex justify-between items-center gap-6">
              <span className="text-red-400 font-bold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> RECHAZO:
              </span>
              <span className="text-red-400 font-extrabold text-sm">{localDefectCount} PCB</span>
            </div>
          </div>
        </div>

        {/* Flowing Watermark or Caution tag */}
        <div className="absolute bottom-3 left-4 pointer-events-none bg-zinc-950/80 px-2.5 py-1 border border-zinc-850/50 rounded text-[9px] font-mono text-zinc-600 uppercase flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-ping" /> ADVERTENCIA: PIEZAS EN MOVIMIENTO AUTOMÁTICO
        </div>
      </div>

      {/* CONTROL DESK & ANALYTICS BAR (Integrated right inside the 3D block!) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-zinc-950 p-5 border-t border-zinc-850 font-mono text-xs">
        
        {/* Conveyor motor controllers */}
        <div className="md:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-zinc-850 pb-1.5">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Motor Banda</span>
            <span className="px-1.5 py-0.5 bg-zinc-950 text-[9px] font-bold text-cyan-400 border border-zinc-850 rounded">
              RPM: {conveyorIsRunning ? (conveyorSpeed * 1200).toFixed(0) : '0'}
            </span>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              onClick={onStartConveyor}
              disabled={conveyorIsRunning}
              className={`flex-1 py-1.8 rounded font-bold flex items-center justify-center gap-1 transition-all ${
                conveyorIsRunning 
                  ? 'bg-zinc-950 text-zinc-750 border border-transparent cursor-not-allowed' 
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/25'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" /> INICIAR
            </button>
            <button
              onClick={onStopConveyor}
              disabled={!conveyorIsRunning}
              className={`flex-1 py-1.8 rounded font-bold flex items-center justify-center gap-1 transition-all ${
                !conveyorIsRunning 
                  ? 'bg-zinc-950 text-zinc-750 border border-transparent cursor-not-allowed' 
                  : 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-950/25'
              }`}
            >
              <Square className="w-3.5 h-3.5 fill-current" /> DETENER
            </button>
          </div>
        </div>

        {/* SMT PCB Spawner / Feeder */}
        <div className="md:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-zinc-850 pb-1.5">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Ciclo Neumático</span>
            <span className="px-1.5 py-0.5 bg-zinc-950 text-[9px] font-bold text-amber-500 border border-zinc-850 rounded">
              PRESIÓN: {pressure.toFixed(1)} BAR
            </span>
          </div>
          <button
            onClick={onTriggerInspection}
            disabled={inspectionState !== 'IDLE' && inspectionState !== 'MOVING_TO_STATION' && inspectionState !== 'PASSING_OK' && inspectionState !== 'REJECTING'}
            className="w-full mt-3 py-1.8 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded font-bold flex items-center justify-center gap-1.5 transition-all shadow-md shadow-indigo-950/15 disabled:bg-zinc-950 disabled:text-zinc-600 disabled:from-zinc-950 disabled:to-zinc-950 disabled:border-zinc-850 disabled:cursor-not-allowed"
          >
            <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" /> ALIMENTAR SIGUIENTE PCB
          </button>
        </div>

        {/* Live Gauges panel */}
        <div className="md:col-span-4 bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-[10px] text-zinc-400 space-y-1.5">
          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider block border-b border-zinc-850 pb-1.5 mb-1 flex items-center justify-between">
            <span>Sensores Estación</span>
            <Activity className="w-3.5 h-3.5 text-zinc-600" />
          </span>
          <div className="flex justify-between items-center">
            <span className="flex items-center gap-1"><Compass className="w-3 h-3 text-cyan-400" /> VELOCIDAD DE LÍNEA:</span>
            <span className="text-zinc-200 font-extrabold">{(conveyorSpeed * 10).toFixed(1)} cm/s</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="flex items-center gap-1"><Flame className="w-3 h-3 text-red-400" /> TEMPERATURA MOTOR:</span>
            <span className={`font-extrabold ${motorTemp > 52 ? 'text-orange-400 animate-pulse' : 'text-zinc-200'}`}>
              {motorTemp.toFixed(1)} °C
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5 text-yellow-500" /> VALVULA PIESTON:</span>
            <span className="text-zinc-200 font-extrabold">
              {inspectionState === 'REJECTING' ? 'EXTENDIDA (ALERTA)' : 'REPLEGADA (REG)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
