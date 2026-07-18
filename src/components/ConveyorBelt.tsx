import React, { useEffect, useState } from 'react';
import { Play, Square, Settings, RefreshCw, AlertTriangle, CheckCircle2, Cpu, Zap, Eye, Gauge, Activity, Compass, Flame } from 'lucide-react';
import { PCB } from '../types';

interface ConveyorBeltProps {
  currentPCB: PCB | null;
  conveyorIsRunning: boolean;
  conveyorSpeed: number; // multiplier
  onStartConveyor: () => void;
  onStopConveyor: () => void;
  onTriggerInspection: () => void;
  inspectionState: 'IDLE' | 'MOVING_TO_STATION' | 'SCANNING' | 'DECIDING' | 'REJECTING' | 'PASSING_OK';
  scanProgress: number; // 0 to 100
}

export const ConveyorBelt: React.FC<ConveyorBeltProps> = ({
  currentPCB,
  conveyorIsRunning,
  conveyorSpeed,
  onStartConveyor,
  onStopConveyor,
  onTriggerInspection,
  inspectionState,
  scanProgress,
}) => {
  const [gearRotation, setGearRotation] = useState(0);
  const [localOkCount, setLocalOkCount] = useState(0);
  const [localDefectCount, setLocalDefectCount] = useState(0);
  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);

  // States for physical animations
  const [pcbFallState, setPcbFallState] = useState<'none' | 'falling' | 'landed'>('none');
  const [pcbOkState, setPcbOkState] = useState<'none' | 'sliding' | 'dispatched'>('none');
  const [pistonExtended, setPistonExtended] = useState(false);
  const [showPuff, setShowPuff] = useState(false);
  const [motorTemp, setMotorTemp] = useState(32.4);

  // 1. Rotate gears and update motor temperature simulation
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const updateSimulation = (now: number) => {
      const delta = (now - lastTime) / 1000;
      lastTime = now;

      // Rotate gears if conveyor is running
      if (conveyorIsRunning) {
        setGearRotation((prev) => (prev + conveyorSpeed * 2) % 360);
        // Motor heats up slowly when running
        setMotorTemp((prev) => Math.min(68.5, prev + delta * conveyorSpeed * 1.5));
      } else {
        // Motor cools down slowly when stopped
        setMotorTemp((prev) => Math.max(30.2, prev - delta * 0.8));
      }

      animId = requestAnimationFrame(updateSimulation);
    };

    animId = requestAnimationFrame(updateSimulation);
    return () => cancelAnimationFrame(animId);
  }, [conveyorIsRunning, conveyorSpeed]);

  // 2. Track PCB cycle states to trigger local OK/Defect counts and physical tumbling animations
  useEffect(() => {
    if (!currentPCB) {
      setPcbFallState('none');
      setPcbOkState('none');
      setPistonExtended(false);
      setShowPuff(false);
      return;
    }

    const pos = currentPCB.conveyorPosition;

    // A. Defective PCB reaches rejection point (75%)
    if (inspectionState === 'REJECTING' && pos >= 74.5) {
      setPistonExtended(true);
      setShowPuff(true);
      setPcbFallState('falling');

      // Turn off puff after a short burst
      const puffTimer = setTimeout(() => setShowPuff(false), 400);

      // Transition falling state to landed and log statistics
      if (lastLoggedId !== currentPCB.id) {
        setLocalDefectCount((prev) => prev + 1);
        setLastLoggedId(currentPCB.id);
      }

      const landTimer = setTimeout(() => {
        setPcbFallState('landed');
        setPistonExtended(false);
      }, 750);

      return () => {
        clearTimeout(puffTimer);
        clearTimeout(landTimer);
      };
    }

    // B. Compliant PCB passes and slides off the end (>= 92%)
    if (inspectionState === 'PASSING_OK' && pos >= 92) {
      setPcbOkState('sliding');

      if (lastLoggedId !== currentPCB.id) {
        setLocalOkCount((prev) => prev + 1);
        setLastLoggedId(currentPCB.id);
      }

      const dispatchTimer = setTimeout(() => {
        setPcbOkState('dispatched');
      }, 600);

      return () => clearTimeout(dispatchTimer);
    }
  }, [currentPCB, inspectionState, lastLoggedId]);

  // Determine LED status light indicators
  let statusColor = 'bg-zinc-700';
  let statusText = 'SISTEMA DETENIDO / STANDBY';
  let pulseClass = '';

  switch (inspectionState) {
    case 'MOVING_TO_STATION':
      statusColor = 'bg-blue-500';
      statusText = 'ALIMENTANDO PLACA PCB...';
      pulseClass = 'animate-pulse';
      break;
    case 'SCANNING':
      statusColor = 'bg-cyan-400';
      statusText = 'ESCANEANDO PLACA [CÁMARA AOI PRO]';
      pulseClass = 'animate-pulse';
      break;
    case 'DECIDING':
      statusColor = 'bg-yellow-400';
      statusText = 'INFERENCIA IA (YOLOv8 + GRAD-CAM)...';
      break;
    case 'REJECTING':
      statusColor = 'bg-red-500';
      statusText = 'ALERTA: FALLO DETECTADO - EXPULSANDO...';
      pulseClass = 'animate-ping';
      break;
    case 'PASSING_OK':
      statusColor = 'bg-emerald-400';
      statusText = 'PLACA CONFORME [OK] - DESPACHANDO';
      break;
    default:
      if (conveyorIsRunning) {
        statusColor = 'bg-emerald-500';
        statusText = 'LÍNEA ACTIVA - ESPERANDO PLACA';
      }
  }

  // Calculate dynamic position of X-axis carriage on the Gantry robot arm
  // It tracks the PCB smoothly or stays homed at the center camera station (50%)
  const getGantryCarriageX = () => {
    if (!currentPCB) return 50;
    const pos = currentPCB.conveyorPosition;
    // Carriage locks onto PCB from position 10% to 55%, then returns to home/follows
    if (pos < 55) {
      return Math.max(15, pos);
    }
    return 50; // returns to center AOI station
  };

  const carriageX = getGantryCarriageX();

  // Determine miniature PCB base board color matches actual board type
  const getPcbVisualColors = () => {
    if (!currentPCB) return { bg: '#14532d', border: '#22c55e', text: 'MCU' };
    
    if (currentPCB.isCustomImage) {
      return { bg: '#022c22', border: '#14b8a6', text: 'CUSTOM' };
    }

    switch (currentPCB.type) {
      case 'POWER_STAGE':
        return { bg: '#1a202c', border: '#f59e0b', text: 'PWR' };
      case 'RF_TRANSCEIVER':
        return { bg: '#1e3a8a', border: '#3b82f6', text: 'RF' };
      case 'SENSOR_ARRAY':
        return { bg: '#7c2d12', border: '#f97316', text: 'SEN' };
      default:
        return { bg: '#14532d', border: '#22c55e', text: 'MCU' };
    }
  };

  const pcbColors = getPcbVisualColors();

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-2xl select-none" id="conveyor-belt-simulation">
      
      {/* CSS Styles injection for realistic 3D volumetric sweeps and exhaust puff */}
      <style>{`
        @keyframes laserSweep {
          0% { transform: translateX(-40px) scaleX(0.8); opacity: 0.7; }
          50% { transform: translateX(40px) scaleX(1.2); opacity: 0.9; }
          100% { transform: translateX(-40px) scaleX(0.8); opacity: 0.7; }
        }
        @keyframes volumetricPulse {
          0%, 100% { opacity: 0.25; }
          50% { opacity: 0.45; }
        }
        @keyframes puffExpand {
          0% { transform: translate(-50%, 0) scale(0.2); opacity: 0.9; }
          100% { transform: translate(-50%, -25px) scale(2); opacity: 0; }
        }
        @keyframes strobeAlert {
          0%, 100% { background-color: rgba(239, 68, 68, 0.15); }
          50% { background-color: rgba(239, 68, 68, 0.0); }
        }
        @keyframes flowLight {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }
        .laser-sweep-anim {
          animation: laserSweep 2s ease-in-out infinite;
        }
        .volumetric-pulse-anim {
          animation: volumetricPulse 1.2s ease-in-out infinite;
        }
        .puff-anim {
          animation: puffExpand 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .strobe-alert-anim {
          animation: strobeAlert 0.6s infinite;
        }
        .flow-indicators {
          background: linear-gradient(90deg, #27272a 0%, #3f3f46 50%, #27272a 100%);
          background-size: 200% auto;
          animation: flowLight 1.5s linear infinite;
        }
      `}</style>

      {/* Header section with semaphores and system status */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-400 animate-spin-slow" />
            <h3 className="text-sm font-bold tracking-wider text-zinc-300 uppercase font-mono">
              ESTACIÓN DE CONTROL SMT & AOI ROBÓTICA
            </h3>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5 font-sans leading-relaxed">
            Cámara Industrial Autoportante en Cámara Hermética con Solenoide de Rechazo Neumático
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Real Stack Light (Semáforo Industrial 3D Column) */}
          <div className="flex bg-zinc-950 px-3 py-1.5 rounded-lg border border-zinc-800 items-center gap-3">
            <span className="text-[10px] font-bold font-mono text-zinc-500 tracking-wider">TORRE:</span>
            <div className="flex flex-col gap-1 items-center bg-zinc-900 px-1 py-1 rounded border border-zinc-800">
              {/* Stack Light Red */}
              <div 
                className={`w-3.5 h-2.5 rounded-sm transition-all duration-200 ${
                  inspectionState === 'REJECTING' 
                    ? 'bg-red-500 shadow-[0_0_12px_#ef4444] border border-red-300' 
                    : 'bg-red-950/70 border border-transparent'
                }`} 
                title="ALERTA RECHAZO" 
              />
              {/* Stack Light Amber */}
              <div 
                className={`w-3.5 h-2.5 rounded-sm transition-all duration-200 ${
                  inspectionState === 'SCANNING' || inspectionState === 'DECIDING' 
                    ? 'bg-amber-400 shadow-[0_0_12px_#f59e0b] border border-amber-200' 
                    : 'bg-amber-950/70 border border-transparent'
                }`} 
                title="INSPECCIÓN ACTIVA" 
              />
              {/* Stack Light Green */}
              <div 
                className={`w-3.5 h-2.5 rounded-sm transition-all duration-200 ${
                  conveyorIsRunning && inspectionState !== 'REJECTING' 
                    ? 'bg-emerald-500 shadow-[0_0_12px_#10b981] border border-emerald-300' 
                    : 'bg-emerald-950/70 border border-transparent'
                }`} 
                title="SISTEMA NOMINAL" 
              />
            </div>
          </div>

          <div className="flex bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-800 items-center gap-2.5 text-xs font-mono">
            <span className={`w-2.5 h-2.5 rounded-full ${statusColor} ${pulseClass} shadow-inner`} />
            <span className="font-bold text-[11px] text-zinc-200 tracking-wide">{statusText}</span>
          </div>
        </div>
      </div>

      {/* Visual highly detailed 3D Chamber Viewport */}
      <div 
        className={`relative h-[340px] bg-zinc-950 border-2 border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between p-3 select-none transition-all duration-300 ${
          inspectionState === 'REJECTING' ? 'strobe-alert-anim border-red-900/50' : ''
        }`}
        style={{ perspective: '1200px' }}
      >
        {/* Sky / Camera dome metallic grid ambient background */}
        <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-b from-zinc-900/60 via-transparent to-zinc-950/40 pointer-events-none" />

        {/* Chamber warning labels and bolts */}
        <div className="absolute top-2 left-3 text-[7.5px] font-mono text-zinc-600 tracking-wider flex items-center gap-3 pointer-events-none">
          <span>STATION ID: AOI-P50-UNSCH</span>
          <span>● PRESSURE VALVE NOMINAL</span>
          <span className="text-yellow-600/60 animate-pulse">▲ CAUTION: AUTOMATIC MACHINE START</span>
        </div>
        <div className="absolute top-2 right-3 text-[7.5px] font-mono text-zinc-600 tracking-wider flex items-center gap-1.5 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/60 animate-ping" />
          <span>SYS_REV_B_2026</span>
        </div>

        {/* 1. Heavy Multi-Axis Gantry Robot Structure (Top) */}
        <div className="absolute left-6 right-6 top-6 h-5 z-20 pointer-events-none">
          {/* Overhead horizontal sliding steel beam */}
          <div className="absolute inset-x-0 top-1.5 h-2.5 bg-gradient-to-b from-zinc-600 via-zinc-800 to-zinc-900 border-y border-zinc-700 rounded shadow-md flex items-center justify-between px-2">
            {/* Threaded rod inside gantry slider */}
            <div className="w-full h-0.5 bg-zinc-950/80 border-t border-zinc-700/50" />
          </div>
          
          {/* Solid steel left bracket */}
          <div className="absolute left-0 top-0 w-3 h-5 bg-gradient-to-b from-zinc-500 to-zinc-800 rounded-sm border border-zinc-600 shadow" />
          {/* Solid steel right bracket */}
          <div className="absolute right-0 top-0 w-3 h-5 bg-gradient-to-b from-zinc-500 to-zinc-800 rounded-sm border border-zinc-600 shadow" />

          {/* Flexible Cable carrier track (cable chain) */}
          <div 
            className="absolute top-4 h-1.5 bg-zinc-900 border border-zinc-800 rounded-sm transition-all duration-300 flex overflow-hidden opacity-80"
            style={{
              left: '12px',
              width: `${carriageX}%`,
            }}
          >
            <div className="w-full h-full bg-repeat-x bg-zinc-850" style={{ backgroundImage: 'linear-gradient(90deg, #18181b 50%, transparent 50%)', backgroundSize: '6px 100%' }} />
          </div>

          {/* Motorized Y-Axis Carriage Slider (Moves to track PCB) */}
          <div 
            className="absolute top-0 w-16 h-8 bg-zinc-800 border border-zinc-600 rounded shadow-[0_4px_10px_rgba(0,0,0,0.6)] flex flex-col items-center justify-between transition-all duration-300 z-30"
            style={{
              left: `${carriageX}%`,
              transform: 'translateX(-50%)',
            }}
          >
            {/* Slider heat sink visual fins */}
            <div className="flex gap-0.5 w-full justify-center pt-1 px-1.5">
              <span className="w-1.5 h-1.5 bg-zinc-950 rounded-sm" />
              <span className="w-1.5 h-1.5 bg-zinc-950 rounded-sm" />
              <span className="w-1.5 h-1.5 bg-zinc-950 rounded-sm" />
              <span className="w-1.5 h-1.5 bg-zinc-950 rounded-sm" />
            </div>

            {/* Autofocus Camera Z-Axis Cylinder & glowing lens ring */}
            <div className="w-9 h-3.5 bg-gradient-to-b from-zinc-700 to-zinc-900 border border-zinc-600 rounded-b flex items-center justify-center relative">
              <div className="w-4 h-1 bg-zinc-950 rounded-b" />
              
              {/* Dynamic Lens light */}
              <span className={`absolute bottom-0 w-2.5 h-1 rounded-full transition-all duration-300 ${
                inspectionState === 'SCANNING' ? 'bg-cyan-400 shadow-[0_0_12px_#22d3ee]' :
                inspectionState === 'DECIDING' ? 'bg-yellow-400 shadow-[0_0_12px_#fbbf24]' :
                inspectionState === 'REJECTING' ? 'bg-red-400 shadow-[0_0_12px_#ef4444]' :
                'bg-emerald-500 shadow-[0_0_8px_#10b981]'
              }`} />
            </div>

            {/* Small label on camera head */}
            <span className="absolute -bottom-3 text-[6px] font-mono font-bold text-zinc-500 uppercase bg-zinc-950/85 px-1 rounded-sm border border-zinc-800">
              AOI CAM V3
            </span>
          </div>
        </div>

        {/* 2. Volumetric 3D Neon Laser Scan Cone */}
        {inspectionState === 'SCANNING' && (
          <div 
            className="absolute top-14 bottom-[108px] transition-all duration-300 z-10 pointer-events-none"
            style={{
              left: `${carriageX}%`,
              transform: 'translateX(-50%)',
              width: '180px',
            }}
          >
            {/* Semi-transparent 3D light projection funnel cone */}
            <div 
              className="w-full h-full bg-gradient-to-b from-cyan-400/25 via-cyan-400/8 to-transparent volumetric-pulse-anim"
              style={{
                clipPath: 'polygon(40% 0, 60% 0, 100% 100%, 0 100%)',
              }}
            />

            {/* Sweep horizontal neon bar */}
            <div className="absolute left-0 right-0 h-1.5 bg-cyan-400 shadow-[0_0_15px_#22d3ee] laser-sweep-anim" style={{ bottom: `${100 - scanProgress}%` }}>
              <div className="absolute inset-0 bg-white blur-[1px]" />
            </div>

            {/* Floating particle dust inside scan volume */}
            <div className="absolute inset-0 overflow-hidden opacity-40">
              <span className="absolute w-1 h-1 bg-white rounded-full animate-ping" style={{ top: '20%', left: '35%' }} />
              <span className="absolute w-1 h-1 bg-white rounded-full animate-ping" style={{ top: '50%', left: '65%' }} />
              <span className="absolute w-1 h-1 bg-white rounded-full animate-ping" style={{ top: '75%', left: '45%' }} />
            </div>
          </div>
        )}

        {/* 3. 3D Pneumatic Rejection Actuator System (At 72-75% position) */}
        <div className="absolute left-[72.5%] top-6 -translate-x-1/2 flex flex-col items-center z-20 pointer-events-none">
          {/* Heavy metal air piston chamber block */}
          <div className="w-12 h-14 bg-gradient-to-r from-zinc-700 via-zinc-800 to-zinc-900 border border-zinc-600 rounded-b flex flex-col items-center justify-start relative shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
            
            {/* Air feed pipes & pressure indicators */}
            <div className="absolute -left-2.5 top-2.5 w-3 h-1.5 bg-amber-600 rounded-l-sm border border-zinc-700" />
            <div className="absolute -right-2.5 top-5 w-3 h-1.5 bg-blue-600 rounded-r-sm border border-zinc-700" />
            <div className="absolute top-2 w-3 h-3 rounded-full border border-zinc-500 bg-zinc-900 flex items-center justify-center text-[5px] font-bold text-zinc-400 font-mono">
              <span className="transform rotate-45">|</span>
            </div>

            {/* Moving Shaft / Chrome Piston rod */}
            <div 
              className="w-3 bg-gradient-to-r from-zinc-300 via-zinc-100 to-zinc-400 border-x border-zinc-500 transition-all duration-100"
              style={{
                height: pistonExtended ? '42px' : '4px',
              }}
            />

            {/* Rubber buffer / Pusher pad bumper */}
            <div className="w-10 h-3 bg-zinc-600 border border-zinc-500 rounded-sm shadow flex items-center justify-center">
              <span className="w-7 h-0.5 bg-red-500/80 rounded" />
            </div>
          </div>
          
          {/* Label under solenoid */}
          <div className="bg-zinc-800 border border-zinc-700 text-[7px] font-mono font-bold text-zinc-400 px-1 py-0.5 mt-1 rounded uppercase shadow-md">
            PISTÓN NEUMÁTICO
          </div>

          {/* Air exhaust release puff visual effect on push */}
          {showPuff && (
            <div className="absolute bottom-[-15px] left-1/2 -translate-x-1/2 z-30 pointer-events-none">
              <div className="w-10 h-10 bg-zinc-300/30 rounded-full blur-[4px] puff-anim" />
              <div className="w-6 h-6 bg-zinc-100/20 rounded-full blur-[2px] puff-anim" style={{ animationDelay: '0.1s' }} />
            </div>
          )}
        </div>

        {/* 4. Highly Polished 3D Conveyor Track Bed Frame */}
        <div className="absolute left-4 right-4 bottom-[108px] h-12 z-10">
          
          {/* Back side rail profile (3D depth layer) */}
          <div className="absolute inset-x-0 top-0 h-1 bg-zinc-750 border-t border-zinc-650" />

          {/* MAIN BELT SURFACE TRACK */}
          <div className="absolute inset-x-0 top-1 h-7 bg-zinc-900 border-y border-zinc-800 shadow-inner flex items-center overflow-hidden">
            
            {/* Belt lines moving procedurally */}
            <div 
              className="flex whitespace-nowrap h-full select-none"
              style={{
                transform: `translateX(-${gearRotation % 40}px)`,
                width: '200%',
              }}
            >
              {Array.from({ length: 42 }).map((_, idx) => (
                <div key={idx} className="w-10 h-full border-r-2 border-zinc-950 bg-zinc-850/90 flex-shrink-0 flex items-center justify-center">
                  {/* Textured dots on rubber belt */}
                  <span className="w-1 h-1 rounded-full bg-zinc-900/60" />
                </div>
              ))}
            </div>
          </div>

          {/* Front side rail profile (Heavily styled steel profile) */}
          <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-b from-zinc-700 via-zinc-800 to-zinc-900 border-t border-zinc-600 rounded-b shadow-lg flex items-center justify-between px-4">
            
            {/* Steel rivets along the conveyor bed */}
            <div className="flex gap-8">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 border-t border-white/20 shadow" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 border-t border-white/20 shadow" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 border-t border-white/20 shadow" />
            </div>

            {/* Industrial high-contrast warning stripe safety label */}
            <div className="w-32 h-1.5 bg-yellow-400 overflow-hidden opacity-65 flex">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="w-2.5 h-full bg-zinc-950 transform -skew-x-12 mr-1 flex-shrink-0" />
              ))}
            </div>

            <div className="flex gap-8">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 border-t border-white/20 shadow" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 border-t border-white/20 shadow" />
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 border-t border-white/20 shadow" />
            </div>
          </div>

          {/* Left and Right side feed status conveyors */}
          <div className="absolute -left-4 top-0 w-4 h-9 bg-zinc-950 border border-zinc-800" />
          <div className="absolute -right-4 top-0 w-4 h-9 bg-zinc-950 border border-zinc-800" />
        </div>

        {/* 5. Mechanical Gears underneath Conveyor belt */}
        <div className="absolute left-12 bottom-[76px] w-8 h-8 rounded-full border border-zinc-700 bg-zinc-800 flex items-center justify-center shadow-md z-10"
             style={{ transform: `rotate(${gearRotation}deg)` }}>
          <div className="w-1.5 h-6 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-6 h-1.5 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-5 h-5 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
          </div>
        </div>
        
        <div className="absolute left-[36%] bottom-[76px] w-8 h-8 rounded-full border border-zinc-700 bg-zinc-800 flex items-center justify-center shadow-md z-10"
             style={{ transform: `rotate(${gearRotation}deg)` }}>
          <div className="w-1.5 h-6 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-6 h-1.5 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-5 h-5 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
          </div>
        </div>

        <div className="absolute left-[64%] bottom-[76px] w-8 h-8 rounded-full border border-zinc-700 bg-zinc-800 flex items-center justify-center shadow-md z-10"
             style={{ transform: `rotate(${gearRotation}deg)` }}>
          <div className="w-1.5 h-6 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-6 h-1.5 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-5 h-5 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
          </div>
        </div>

        <div className="absolute right-12 bottom-[76px] w-8 h-8 rounded-full border border-zinc-700 bg-zinc-800 flex items-center justify-center shadow-md z-10"
             style={{ transform: `rotate(${gearRotation}deg)` }}>
          <div className="w-1.5 h-6 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-6 h-1.5 bg-gradient-to-b from-zinc-500 to-zinc-600 absolute rounded-sm" />
          <div className="w-5 h-5 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
          </div>
        </div>

        {/* 6. Physical 3D Defect and OK slide chutes & Collection Bins (Bottom) */}
        
        {/* LEFT REJECTS BIN (Sits at 72.5% to capture piston outputs) */}
        <div className="absolute left-[69%] bottom-2 w-14 flex flex-col items-center z-20">
          {/* 3D Slide chute angled down */}
          <div className="w-10 h-6 bg-gradient-to-b from-zinc-800 to-zinc-950 border-x border-zinc-650 rounded-sm transform origin-top rotate-12 -translate-y-1 opacity-90 shadow" />
          
          {/* Heavy Defect bin bucket */}
          <div className="w-14 h-12 border-2 border-red-950/60 bg-gradient-to-b from-red-950/30 via-zinc-900 to-zinc-950 rounded-lg flex flex-col items-center justify-center relative overflow-hidden shadow-2xl">
            {/* Red alert backlighting */}
            <div className="absolute inset-0 bg-red-900/10 animate-pulse" />
            
            <AlertTriangle className="w-5 h-5 text-red-500 animate-bounce" />
            <span className="text-[7.5px] font-mono text-red-400 font-bold tracking-tight">RECHAZOS</span>
            
            {/* Dynamic Counter on bucket face */}
            <div className="mt-0.5 px-1 bg-red-950/80 border border-red-900 rounded font-mono text-[8px] text-red-400 font-bold">
              {localDefectCount} PCB
            </div>
          </div>
          <div className="text-[6.5px] font-mono text-zinc-500 uppercase font-bold mt-1">Bandeja Scrap</div>
        </div>

        {/* RIGHT OK CONFORME BIN (Sits at extreme right to collect finished products) */}
        <div className="absolute right-6 bottom-2 w-14 flex flex-col items-center z-20">
          {/* 3D Slide chute angled down */}
          <div className="w-10 h-6 bg-gradient-to-b from-zinc-800 to-zinc-950 border-x border-zinc-650 rounded-sm transform origin-top -rotate-12 -translate-y-1 opacity-90 shadow" />
          
          {/* Compliant products bin */}
          <div className="w-14 h-12 border-2 border-emerald-950/60 bg-gradient-to-b from-emerald-950/20 via-zinc-900 to-zinc-950 rounded-lg flex flex-col items-center justify-center relative overflow-hidden shadow-2xl">
            {/* Green glowing backlighting */}
            <div className="absolute inset-0 bg-emerald-900/10" />
            
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span className="text-[7.5px] font-mono text-emerald-400 font-bold tracking-tight">CONFORME</span>
            
            {/* Dynamic Counter on bucket face */}
            <div className="mt-0.5 px-1 bg-emerald-950/80 border border-emerald-900 rounded font-mono text-[8px] text-emerald-400 font-bold">
              {localOkCount} PCB
            </div>
          </div>
          <div className="text-[6.5px] font-mono text-zinc-500 uppercase font-bold mt-1">Línea de Salida</div>
        </div>


        {/* 7. Hyper-Realistic 3D PCB board with active tumbling/sliding falling physics */}
        {currentPCB && pcbOkState !== 'dispatched' && (
          <div 
            className={`absolute h-14 rounded-md border flex flex-col items-center justify-center overflow-hidden shadow-[0_8px_20px_rgba(0,0,0,0.6)] z-30 transform -translate-x-1/2 ${
              pcbFallState === 'falling' 
                ? 'transition-all duration-700 ease-in'
                : pcbOkState === 'sliding'
                ? 'transition-all duration-600 ease-in'
                : 'transition-all duration-75'
            }`}
            style={{
              left: `${currentPCB.conveyorPosition}%`,
              // Real 3D physical position coordinates based on current phase
              bottom: pcbFallState === 'falling' 
                ? '12px'  // drop down into the bin
                : pcbOkState === 'sliding'
                ? '12px'  // slide right off track
                : '118px', // standard belt riding height
              
              width: '85px',
              
              // 3D rotations based on physical state
              transform: pcbFallState === 'falling'
                ? 'translateX(-50%) rotateX(65deg) rotateY(15deg) rotateZ(160deg) scale(0.65)'
                : pcbOkState === 'sliding'
                ? 'translateX(-50%) translateY(22px) rotateX(40deg) rotateZ(18deg) scale(0.8)'
                : 'translateX(-50%) rotateX(15deg) rotateY(-5deg) rotateZ(1deg)', // slightly tilted on belt for 3D depth

              backgroundColor: currentPCB.customImageUrl ? 'transparent' : pcbColors.bg,
              borderColor: pcbColors.border,
              backgroundImage: currentPCB.customImageUrl ? `url(${currentPCB.customImageUrl})` : undefined,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: pcbFallState === 'landed' ? 0 : 1,
            }}
          >
            {/* Visual circuit board details, copper track gloss overlays, and SMD components */}
            <div className="w-full h-full relative p-1 flex flex-col justify-between">
              
              {/* Fiberglass woven micro grid texture */}
              <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none" />

              {/* Gold border pins on mini board */}
              <div className="flex justify-between w-full relative z-10">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-sm border-[0.5px] border-zinc-950" />
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-sm border-[0.5px] border-zinc-950" />
                </div>
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-zinc-300 rounded-sm border-[0.5px] border-zinc-950" />
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-sm border-[0.5px] border-zinc-950" />
                </div>
              </div>

              {/* Serial text on mini PCB board */}
              <div className="text-center font-mono tracking-tighter text-white font-bold leading-none select-none relative z-10">
                <span className="text-[7.5px] block truncate w-full">{currentPCB.serialNumber}</span>
                <span className="text-[6px] text-zinc-400/80 block uppercase mt-0.5">{pcbColors.text}-S SMT</span>
              </div>

              {/* SMT Micro-chips package layout & active status diode */}
              <div className="flex justify-between items-end w-full px-1 relative z-10">
                {/* Simulated processor chip */}
                <span className="w-4 h-4 bg-zinc-900 border border-zinc-700 rounded-sm flex items-center justify-center">
                  <span className="w-2 h-2 bg-zinc-950 rounded-sm" />
                </span>
                
                {/* Real-time scanning diagnostic LED on physical board */}
                {currentPCB.conveyorPosition >= 48 && (
                  <span className={`w-2.5 h-2.5 rounded-full border border-zinc-950 shadow-md ${
                    currentPCB.status === 'OK' 
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' 
                      : 'bg-red-500 shadow-[0_0_8px_#f87171] animate-pulse'
                  }`} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Manual Motor and High-Tech Action Controller Panel */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mt-5">
        
        {/* Segment A: Motorized Conveyor Belt Control (4 Cols) */}
        <div className="md:col-span-4 bg-zinc-950 p-3 rounded-lg border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-wider">Control Motor Banda</span>
            <span className="px-1.5 py-0.5 bg-zinc-900 text-[8px] font-mono font-bold text-cyan-400 border border-zinc-800 rounded">RPM: {conveyorIsRunning ? (conveyorSpeed * 1200).toFixed(0) : '0'}</span>
          </div>
          <div className="flex gap-2.5 mt-3">
            <button
              id="btn-motor-start"
              onClick={onStartConveyor}
              disabled={conveyorIsRunning}
              className={`flex-1 py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                conveyorIsRunning 
                  ? 'bg-zinc-900 text-zinc-600 border border-zinc-850 cursor-not-allowed' 
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/20'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" /> INICIAR
            </button>
            <button
              id="btn-motor-stop"
              onClick={onStopConveyor}
              disabled={!conveyorIsRunning}
              className={`flex-1 py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                !conveyorIsRunning 
                  ? 'bg-zinc-900 text-zinc-600 border border-zinc-850 cursor-not-allowed' 
                  : 'bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-950/20'
              }`}
            >
              <Square className="w-3.5 h-3.5 fill-current" /> DETENER
            </button>
          </div>
        </div>

        {/* Segment B: Production Feeder Cycle Trigger (4 Cols) */}
        <div className="md:col-span-4 bg-zinc-950 p-3 rounded-lg border border-zinc-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-wider">Ciclo de Alimentación</span>
            <span className="px-1.5 py-0.5 bg-zinc-900 text-[8px] font-mono font-bold text-amber-500 border border-zinc-800 rounded">CÁMARA: ONLINE</span>
          </div>
          <button
            id="btn-feed-pcb"
            onClick={onTriggerInspection}
            disabled={inspectionState !== 'IDLE' && inspectionState !== 'MOVING_TO_STATION' && inspectionState !== 'PASSING_OK' && inspectionState !== 'REJECTING'}
            className="w-full mt-3 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-950/10 disabled:bg-zinc-900 disabled:text-zinc-600 disabled:from-zinc-900 disabled:to-zinc-900 disabled:border disabled:border-zinc-850 disabled:cursor-not-allowed"
          >
            <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" /> ALIMENTAR SIGUIENTE PCB
          </button>
        </div>

        {/* Segment C: Live Diagnostics Gauges & Sensors (4 Cols) */}
        <div className="md:col-span-4 bg-zinc-950 p-3 rounded-lg border border-zinc-800 flex flex-col justify-between text-[11px] font-mono">
          <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-wider block border-b border-zinc-900 pb-1 mb-1.5">Diagnóstico Estación HMI</span>
          
          <div className="grid grid-cols-2 gap-y-1 text-[10px] text-zinc-400">
            <div className="flex items-center gap-1">
              <Compass className="w-3 h-3 text-amber-500" />
              <span>VELOCIDAD:</span>
            </div>
            <div className="text-right text-amber-400 font-bold">{(conveyorSpeed * 10).toFixed(1)} cm/s</div>
            
            <div className="flex items-center gap-1">
              <Flame className="w-3 h-3 text-red-400" />
              <span>TEMP MOTOR:</span>
            </div>
            <div className={`text-right font-bold transition-colors ${motorTemp > 50 ? 'text-orange-400 animate-pulse' : 'text-zinc-300'}`}>
              {motorTemp.toFixed(1)} °C
            </div>

            <div className="flex items-center gap-1">
              <Activity className="w-3 h-3 text-cyan-400" />
              <span>PRESIÓN AIRE:</span>
            </div>
            <div className="text-right text-cyan-400 font-bold">
              {inspectionState === 'REJECTING' ? '3.4 bar (FUEGO)' : '6.2 bar (REG)'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
