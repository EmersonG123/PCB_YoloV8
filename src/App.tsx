import React, { useState, useEffect, useRef } from 'react';
import { 
  Settings2, 
  Cpu, 
  Layers, 
  Zap, 
  HelpCircle, 
  RotateCcw, 
  LayoutDashboard, 
  TableProperties, 
  MessageSquare,
  Volume2,
  VolumeX,
  Play,
  Pause,
  AlertOctagon,
  CheckCircle2,
  ShieldCheck,
  ChevronRight,
  Database
} from 'lucide-react';
import { PCBStage3D } from './components/PCBStage3D';
import { PCBCanvas } from './components/PCBCanvas';
import { HMIDashboard } from './components/HMIDashboard';
import { HistoricalRegistry } from './components/HistoricalRegistry';
import { AIConsultant } from './components/AIConsultant';
import { LandingPage } from './components/LandingPage';
import { 
  PCB, 
  PCBDefect, 
  InspectionLog, 
  ProductionMetrics, 
  SystemLog, 
  DEFECT_METADATA, 
  DefectType,
  UploadedImage
} from './types';
import { generatePCB, generateInitialLogs } from './utils';
import { getAllFromStore, saveAllToStore } from './lib/db';

export default function App() {
  // Landing Page toggle
  const [showLanding, setShowLanding] = useState(true);

  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'hmi' | 'registry' | 'assistant'>('hmi');

  // Conveyor / Inspection States
  const [currentPCB, setCurrentPCB] = useState<PCB | null>(null);
  const [conveyorIsRunning, setConveyorIsRunning] = useState(false);
  const [conveyorSpeed, setConveyorSpeed] = useState(3.0); // speed multiplier (increased from 1.5)
  const [inspectionState, setInspectionState] = useState<
    'IDLE' | 'MOVING_TO_STATION' | 'SCANNING' | 'DECIDING' | 'REJECTING' | 'PASSING_OK'
  >('IDLE');
  const [scanProgress, setScanProgress] = useState(0);
  const [autoFeedMode, setAutoFeedMode] = useState(false);

  // Custom Image Upload / Batch Inspection States
  const [inspectionSource, setInspectionSource] = useState<'SIMULATED' | 'UPLOADED_BATCH'>('SIMULATED');
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [selectedUploadedImageId, setSelectedUploadedImageId] = useState<string | null>(null);

  // Configuration States
  const [selectedPCBType, setSelectedPCBType] = useState<PCB['type'] | 'RANDOM'>('RANDOM');
  const [defectToInject, setDefectToInject] = useState<DefectType | 'NONE' | 'RANDOM'>('RANDOM');
  const [showDetections, setShowDetections] = useState(true);
  const [showGradCam, setShowGradCam] = useState(true);
  const [gradCamAlpha, setGradCamAlpha] = useState(0.65);
  const [selectedDefect, setSelectedDefect] = useState<PCBDefect | null>(null);

  // Sound States
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.08); // 0.01 to 0.2
  const [soundPitch, setSoundPitch] = useState(1.0); // pitch multiplier (0.5 to 2.0)
  const [soundType, setSoundType] = useState<OscillatorType>('sine');
  const [scanSoundFrequency, setScanSoundFrequency] = useState<number>(980); // frequency in Hz (400 - 2000)
  const [scanSoundSpeed, setScanSoundSpeed] = useState<number>(12); // steps between beep ticks (4, 8, 12, 16)
  const [enableScanSweep, setEnableScanSweep] = useState<boolean>(true); // high-tech laser scan sweep sound effect

  // Persistence States (IndexedDB Async Hydration)
  const [logs, setLogs] = useState<InspectionLog[]>(() => generateInitialLogs());
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([
    {
      id: 'init-1',
      timestamp: new Date().toLocaleTimeString(),
      level: 'INFO',
      message: 'Sistema Automatizado de Inspección de PCB inicializado.',
    },
    {
      id: 'init-2',
      timestamp: new Date().toLocaleTimeString(),
      level: 'INFO',
      message: 'Modelo YOLO v8 y pipeline Grad-CAM en línea (Estado: Listo).',
    }
  ]);

  const [dbLoaded, setDbLoaded] = useState(false);

  // Hydrate data from IndexedDB on initial mount
  useEffect(() => {
    const hydrateDB = async () => {
      try {
        const storedLogs = await getAllFromStore<InspectionLog>('logs');
        const storedSystemLogs = await getAllFromStore<SystemLog>('systemLogs');
        const storedUploadedImages = await getAllFromStore<UploadedImage>('uploadedImages');

        if (storedLogs && storedLogs.length > 0) {
          setLogs(storedLogs);
        } else {
          // If empty, sync initial simulation logs to IndexedDB
          const initial = generateInitialLogs();
          setLogs(initial);
          await saveAllToStore('logs', initial);
        }

        if (storedSystemLogs && storedSystemLogs.length > 0) {
          setSystemLogs(storedSystemLogs);
        } else {
          const initialSystemLogs: SystemLog[] = [
            {
              id: 'init-1',
              timestamp: new Date().toLocaleTimeString(),
              level: 'INFO',
              message: 'Sistema Automatizado de Inspección de PCB inicializado.',
            },
            {
              id: 'init-2',
              timestamp: new Date().toLocaleTimeString(),
              level: 'INFO',
              message: 'Modelo YOLO v8 y pipeline Grad-CAM en línea (Estado: Listo).',
            }
          ];
          setSystemLogs(initialSystemLogs);
          await saveAllToStore('systemLogs', initialSystemLogs);
        }

        if (storedUploadedImages && storedUploadedImages.length > 0) {
          setUploadedImages(storedUploadedImages);
          setSelectedUploadedImageId(storedUploadedImages[0].id);
        }
      } catch (err) {
        console.error('Failed to load from IndexedDB, falling back to in-memory state:', err);
      } finally {
        setDbLoaded(true);
      }
    };
    hydrateDB();
  }, []);

  // Save logs to IndexedDB when they change
  useEffect(() => {
    if (!dbLoaded) return;
    saveAllToStore('logs', logs).catch((err) => console.error('Error saving logs to IndexedDB:', err));
  }, [logs, dbLoaded]);

  // Save systemLogs to IndexedDB when they change
  useEffect(() => {
    if (!dbLoaded) return;
    saveAllToStore('systemLogs', systemLogs).catch((err) => console.error('Error saving systemLogs to IndexedDB:', err));
  }, [systemLogs, dbLoaded]);

  // Save uploadedImages to IndexedDB when they change
  useEffect(() => {
    if (!dbLoaded) return;
    saveAllToStore('uploadedImages', uploadedImages).catch((err) => console.error('Error saving uploadedImages to IndexedDB:', err));
  }, [uploadedImages, dbLoaded]);

  // Audio simulation helpers
  const playBeep = (freq: number, type: OscillatorType, duration: number) => {
    if (!soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      // Use configured sound type if default is 'sine', otherwise respect the specified tone style
      osc.type = type === 'sine' ? soundType : type;
      osc.frequency.setValueAtTime(freq * soundPitch, ctx.currentTime);
      gain.gain.setValueAtTime(soundVolume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio Context failed to play", e);
    }
  };

  // Log event helper
  const addSystemLog = (level: SystemLog['level'], message: string) => {
    const newLog: SystemLog = {
      id: `SYS-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      timestamp: new Date().toLocaleTimeString(),
      level,
      message,
    };
    setSystemLogs((prev) => [newLog, ...prev].slice(0, 50)); // limit to 50 scrolling logs
  };

  // Metrics calculation
  const metrics = React.useMemo<ProductionMetrics>(() => {
    const initialCounts: Record<DefectType, number> = {
      SH: 0, SP: 0, SC: 0, OP: 0, MB: 0, HB: 0, CS: 0, CFO: 0, BMFO: 0
    };

    if (logs.length === 0) {
      return {
        totalProcessed: 0,
        totalOk: 0,
        totalDefective: 0,
        yieldRate: 100,
        defectCounts: initialCounts,
        averageConfidence: 0.95,
        averageTimeMs: 18.2,
      };
    }

    let ok = 0;
    let defective = 0;
    let sumConfidence = 0;
    let countConfidence = 0;
    let sumTime = 0;

    logs.forEach((log) => {
      if (log.status === 'OK') {
        ok++;
      } else {
        defective++;
      }
      if (log.maxConfidence > 0) {
        sumConfidence += log.maxConfidence;
        countConfidence++;
      }
      sumTime += log.processingTimeMs;

      if (log.primaryDefect && log.primaryDefect in initialCounts) {
        initialCounts[log.primaryDefect]++;
      }
    });

    return {
      totalProcessed: logs.length,
      totalOk: ok,
      totalDefective: defective,
      yieldRate: (ok / logs.length) * 100,
      defectCounts: initialCounts,
      averageConfidence: countConfidence > 0 ? sumConfidence / countConfidence : 0.94,
      averageTimeMs: sumTime / logs.length,
    };
  }, [logs]);

  // Main state engine ticking loop
  useEffect(() => {
    if (!conveyorIsRunning || !currentPCB) return;

    const intervalTime = 50; // update state every 50ms
    const timer = setInterval(() => {
      // 1. Moving to inspection zone (0% to 50%)
      if (inspectionState === 'MOVING_TO_STATION') {
        setCurrentPCB((prev) => {
          if (!prev) return null;
          const nextPos = prev.conveyorPosition + conveyorSpeed * 2.8; // increased from 1.5 for faster displacement
          
          if (nextPos >= 50) {
            // STOP at inspection station
            setConveyorIsRunning(false);
            setInspectionState('SCANNING');
            setScanProgress(0);
            addSystemLog('INFO', `Placa ${prev.serialNumber} posicionada en estación AOI.`);
            playBeep(330, 'sine', 0.05);
            setTimeout(() => playBeep(523.25, 'sine', 0.08), 50);
            return { ...prev, conveyorPosition: 50 };
          }
          return { ...prev, conveyorPosition: nextPos };
        });
      }

      // 2. Moving past station to output (50% to 100%) - OK pipeline
      else if (inspectionState === 'PASSING_OK') {
        setCurrentPCB((prev) => {
          if (!prev) return null;
          const nextPos = prev.conveyorPosition + conveyorSpeed * 2.8; // increased from 1.5 for faster displacement

          if (nextPos >= 100) {
            // Completed cycle
            setConveyorIsRunning(false);
            setInspectionState('IDLE');
            
            // Log entry save
            const newLog: InspectionLog = {
              id: `LOG-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
              timestamp: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString(),
              serialNumber: prev.serialNumber,
              pcbType: prev.isCustomImage ? 'LOTE_FOTO' : prev.type,
              status: 'OK',
              defectsCount: 0,
              maxConfidence: 0,
              processingTimeMs: Math.floor(15 + Math.random() * 4),
            };
            setLogs((prevLogs) => [newLog, ...prevLogs]);
            addSystemLog('SUCCESS', `Placa ${prev.serialNumber} despachada como CONFORME [OK].`);
            playBeep(523.25, 'sine', 0.1);
            setTimeout(() => playBeep(659.25, 'sine', 0.1), 80);
            setTimeout(() => playBeep(783.99, 'sine', 0.15), 160);

            // Trigger next automatic feed
            if (autoFeedMode) {
              setTimeout(() => triggerNewCycle(), 1000);
            }
            return null;
          }
          return { ...prev, conveyorPosition: nextPos };
        });
      }

      // 3. Moving to rejection bin (50% to 75%) - Rejection pipeline
      else if (inspectionState === 'REJECTING') {
        setCurrentPCB((prev) => {
          if (!prev) return null;
          const nextPos = prev.conveyorPosition + conveyorSpeed * 2.0; // increased from 1.0 for faster displacement

          if (nextPos >= 75) {
            // Stop and push visually down
            setConveyorIsRunning(false);
            addSystemLog('WARNING', `Solenoid activado: Expulsando placa defectuosa ${prev.serialNumber}.`);
            playBeep(349.23, 'sawtooth', 0.15);
            setTimeout(() => playBeep(220.00, 'sawtooth', 0.35), 120);

            // Animate mechanical rejection push off the belt after 800ms
            setTimeout(() => {
              const primaryDefectType = prev.defects[0]?.type;
              const maxConf = prev.defects[0]?.confidence || 0.95;

              const newLog: InspectionLog = {
                id: `LOG-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
                timestamp: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString(),
                serialNumber: prev.serialNumber,
                pcbType: prev.isCustomImage ? 'LOTE_FOTO' : prev.type,
                status: 'DEFECTIVE',
                defectsCount: prev.defects.length,
                primaryDefect: primaryDefectType,
                maxConfidence: maxConf,
                processingTimeMs: Math.floor(18 + Math.random() * 5),
              };

              setLogs((prevLogs) => [newLog, ...prevLogs]);
              addSystemLog('ERROR', `Placa ${prev.serialNumber} enviada al contenedor de rechazo.`);
              setCurrentPCB(null);
              setInspectionState('IDLE');

              if (autoFeedMode) {
                setTimeout(() => triggerNewCycle(), 1200);
              }
            }, 800);

            return { ...prev, conveyorPosition: 75 };
          }
          return { ...prev, conveyorPosition: nextPos };
        });
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [conveyorIsRunning, conveyorSpeed, inspectionState, currentPCB, autoFeedMode]);

  // Scanner animation ticker
  useEffect(() => {
    if (inspectionState !== 'SCANNING') return;

    const intervalTime = 40;
    const timer = setInterval(() => {
      setScanProgress((prev) => {
        const nextProgress = prev + 4;
        if (nextProgress % scanSoundSpeed === 0) {
          const finalFreq = enableScanSweep 
            ? scanSoundFrequency + (nextProgress * 4) 
            : scanSoundFrequency;
          playBeep(finalFreq, soundType, 0.025);
        }
        if (nextProgress >= 100) {
          clearInterval(timer);
          setInspectionState('DECIDING');
          addSystemLog('INFO', `Generando explicación visual Grad-CAM...`);
          
          // Hold decision state for a brief visual processing delay
          setTimeout(async () => {
            if (currentPCB?.isCustomImage) {
              addSystemLog('INFO', `Iniciando detección con IA Vision sobre ${currentPCB.serialNumber}...`);
              try {
                // Set the image status in uploadedImages list to PROCESANDO
                setUploadedImages(prevImgs => prevImgs.map(img => img.id === currentPCB.id ? { ...img, status: 'PROCESANDO' } : img));

                const response = await fetch('/api/analyze-pcb', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    base64Image: currentPCB.customImageBase64,
                    fileName: currentPCB.serialNumber
                  })
                });
                
                if (!response.ok) {
                  throw new Error(`Servidor AOI retornó status ${response.status}`);
                }
                
                const result = await response.json();
                
                // Map defects to include a unique id and standard properties
                const mappedDefects = (result.defects || []).map((d: any, index: number) => ({
                  id: `DEF-CUSTOM-${index}-${Date.now()}`,
                  type: d.type as DefectType,
                  x: Number(d.x),
                  y: Number(d.y),
                  width: Number(d.width || 12),
                  height: Number(d.height || 12),
                  confidence: Number(d.confidence || 0.95),
                  explanation: d.explanation || "Defecto detectado por el modelo YOLO v8."
                }));

                const finalStatus = result.status === 'OK' ? 'OK' : 'DEFECTIVE';
                
                // Update uploadedImages cache
                setUploadedImages(prevImgs => prevImgs.map(img => 
                  img.id === currentPCB.id 
                    ? { ...img, status: finalStatus, defects: mappedDefects } 
                    : img
                ));

                // Update current PCB under inspection
                setCurrentPCB(prev => prev ? {
                  ...prev,
                  status: finalStatus,
                  defects: mappedDefects
                } : null);

                // Set decision state
                if (finalStatus === 'OK') {
                  setInspectionState('PASSING_OK');
                  setConveyorIsRunning(true);
                  addSystemLog('SUCCESS', `Detección IA Completada: Placa ${currentPCB.serialNumber} aprobada (OK).`);
                } else {
                  setInspectionState('REJECTING');
                  setConveyorIsRunning(true);
                  const firstDef = mappedDefects[0];
                  addSystemLog('WARNING', `Detección IA Completada: Placa ${currentPCB.serialNumber} RECHAZADA por ${firstDef?.type} (${firstDef?.explanation}).`);
                  setSelectedDefect(firstDef || null);
                }

              } catch (err: any) {
                console.error("Error al analizar placa subida:", err);
                addSystemLog('ERROR', `Error en pipeline de visión: ${err.message}. Activando parada de emergencia.`);
                setInspectionState('IDLE');
                setConveyorIsRunning(false);
                setUploadedImages(prevImgs => prevImgs.map(img => img.id === currentPCB.id ? { ...img, status: 'PENDIENTE' } : img));
              }
            } else {
              // Simulated SMT image inspection path
              const isOk = currentPCB?.status === 'OK';
              if (isOk) {
                setInspectionState('PASSING_OK');
                setConveyorIsRunning(true);
                addSystemLog('SUCCESS', `Decisión automática: Placa ${currentPCB?.serialNumber} aprobada.`);
              } else {
                setInspectionState('REJECTING');
                setConveyorIsRunning(true);
                addSystemLog('WARNING', `Decisión automática: Placa ${currentPCB?.serialNumber} RECHAZADA. Defecto: ${currentPCB?.defects[0]?.type}.`);
                setSelectedDefect(currentPCB?.defects[0] || null);
              }
            }
          }, 1000);

          return 100;
        }
        return nextProgress;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [inspectionState, currentPCB, soundType, soundVolume, soundPitch, soundEnabled, scanSoundFrequency, scanSoundSpeed, enableScanSweep]);

  // Feed PCB trigger
  const triggerNewCycle = () => {
    if (inspectionState !== 'IDLE') return;

    setSelectedDefect(null);
    const generated = generatePCB(
      selectedPCBType === 'RANDOM' ? undefined : selectedPCBType,
      defectToInject
    );

    setCurrentPCB(generated);
    setInspectionState('MOVING_TO_STATION');
    setConveyorIsRunning(true);
    addSystemLog('INFO', `Alimentando nueva placa ${generated.serialNumber} [${generated.type}].`);
  };

  // --- CUSTOM BATCH IMAGE UPLOAD HANDLERS ---
  
  const handleImageUpload = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const imageFiles = fileArray.filter((file) => file.type.startsWith('image/'));

    if (imageFiles.length === 0) {
      addSystemLog('WARNING', 'No se encontraron imágenes válidas en la selección.');
      return;
    }

    addSystemLog('INFO', `Procesando ${imageFiles.length} imagen(es) para el lote de inspección...`);

    let loadedCount = 0;
    imageFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target?.result as string;
        const objectUrl = URL.createObjectURL(file);

        const newUploadedImg: UploadedImage = {
          id: `IMG-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
          name: file.name,
          url: objectUrl,
          base64: base64,
          status: 'PENDIENTE',
          defects: [],
        };

        setUploadedImages((prev) => {
          const updated = [...prev, newUploadedImg];
          // Auto select the first loaded image if none is currently selected
          if (updated.length === 1) {
            setSelectedUploadedImageId(newUploadedImg.id);
            // Construct a simulated active PCB matching the custom image's status
            const pcb: PCB = {
              id: newUploadedImg.id,
              serialNumber: newUploadedImg.name.replace(/\.[^/.]+$/, ""),
              type: 'MCU_CONTROL',
              status: 'OK',
              conveyorPosition: 50,
              imageSeed: 12345,
              customImageUrl: newUploadedImg.url,
              customImageBase64: newUploadedImg.base64,
              isCustomImage: true,
              defects: [],
            };
            setCurrentPCB(pcb);
          }
          return updated;
        });

        loadedCount++;
        if (loadedCount === imageFiles.length) {
          addSystemLog('SUCCESS', `Lote cargado: ${imageFiles.length} imagen(es) añadidas con éxito.`);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleClearUploadedBatch = () => {
    // Revoke object URLs to avoid memory leaks
    uploadedImages.forEach((img) => URL.revokeObjectURL(img.url));
    setUploadedImages([]);
    setSelectedUploadedImageId(null);
    setCurrentPCB(null);
    setSelectedDefect(null);
    addSystemLog('INFO', 'Lote de imágenes subidas vaciado por completo.');
  };

  const handleSelectUploadedImage = (imageId: string) => {
    if (inspectionState !== 'IDLE') {
      addSystemLog('WARNING', 'Espere a que termine el ciclo de inspección actual.');
      return;
    }

    const selectedImg = uploadedImages.find((img) => img.id === imageId);
    if (!selectedImg) return;

    setSelectedUploadedImageId(imageId);

    const pcb: PCB = {
      id: selectedImg.id,
      serialNumber: selectedImg.name.replace(/\.[^/.]+$/, ""),
      type: 'MCU_CONTROL',
      status: selectedImg.status === 'OK' ? 'OK' : 'DEFECTIVE',
      conveyorPosition: 50, // center on camera screen
      imageSeed: 12345,
      customImageUrl: selectedImg.url,
      customImageBase64: selectedImg.base64,
      isCustomImage: true,
      defects: selectedImg.defects,
    };

    // If still pending or analyzing, do not show red overlays yet
    if (selectedImg.status === 'PENDIENTE' || selectedImg.status === 'PROCESANDO') {
      pcb.status = 'OK';
      pcb.defects = [];
    }

    setCurrentPCB(pcb);
    setSelectedDefect(pcb.defects[0] || null);
    addSystemLog('INFO', `Imagen ${selectedImg.name} posicionada en el visor. Listo para análisis.`);
  };

  const triggerCustomImageInspection = () => {
    if (inspectionState !== 'IDLE') return;
    if (!currentPCB || !currentPCB.isCustomImage) {
      addSystemLog('WARNING', 'Seleccione primero una imagen del lote subido para inspeccionar.');
      return;
    }

    // Reset details
    setSelectedDefect(null);
    
    // Set conveyor position to 0 and transport it visually to center (50) for inspection
    setCurrentPCB((prev) => prev ? { 
      ...prev, 
      conveyorPosition: 0, 
      status: 'OK', 
      defects: [] 
    } : null);

    setInspectionState('MOVING_TO_STATION');
    setConveyorIsRunning(true);
    addSystemLog('INFO', `Banda transportadora: Movilizando placa subida ${currentPCB.serialNumber} hacia estación de escaneo.`);
  };

  // Delete a specific database row
  const handleDeleteLog = (logId: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== logId));
    addSystemLog('INFO', `Registro de inspección ${logId} eliminado.`);
  };

  // Clear all logs
  const handleClearAllLogs = () => {
    setLogs([]);
    setSystemLogs([]);
    addSystemLog('SUCCESS', 'Base de datos de inspecciones vaciada por completo.');
  };

  // Recall selected record back to HMI for active inspection
  const handleRecallLogToHMI = (logId: string) => {
    const targetLog = logs.find((l) => l.id === logId);
    if (!targetLog) return;

    // Construct a simulated active PCB matching the logs values
    const recalledPCB: PCB = {
      id: `RECALLED-${targetLog.id}`,
      serialNumber: targetLog.serialNumber,
      type: targetLog.pcbType as PCB['type'],
      status: targetLog.status,
      conveyorPosition: 50, // center on camera
      imageSeed: Math.floor(Math.random() * 5000), // reproduce image
      defects: targetLog.primaryDefect ? [
        {
          id: 'RECALLED-DEF',
          type: targetLog.primaryDefect,
          x: 45 + Math.floor(Math.random() * 10),
          y: 45 + Math.floor(Math.random() * 10),
          width: 14,
          height: 14,
          confidence: targetLog.maxConfidence,
        }
      ] : [],
    };

    setCurrentPCB(recalledPCB);
    setInspectionState('IDLE');
    setConveyorIsRunning(false);
    setSelectedDefect(recalledPCB.defects[0] || null);
    setActiveTab('hmi');
    addSystemLog('INFO', `Recuperando placa ${targetLog.serialNumber} en pantalla HMI.`);
  };

  if (showLanding) {
    return (
      <LandingPage 
        onStartSimulation={() => setShowLanding(false)} 
        logsCount={logs.length}
        yieldRate={metrics.yieldRate}
      />
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans select-none antialiased">
      {/* Sleek Carbon/Cybernetic Header Banner */}
      <header className="bg-zinc-900 border-b border-zinc-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-md relative overflow-hidden flex-shrink-0">
        <div className="absolute top-0 left-0 w-2 h-full bg-cyan-500 shadow-[0_0_10px_#06b6d4]" />
        
        <div className="flex items-center gap-3 relative z-10">
          <div className="p-2 bg-zinc-950 rounded border border-zinc-850 flex items-center justify-center text-cyan-400">
            <Cpu className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold tracking-wider text-cyan-500 uppercase bg-cyan-950/40 border border-cyan-900/50 px-2 py-0.5 rounded">
                CURSO: AUTOMATIZACIÓN DE PROCESOS
              </span>
              <span className="text-[10px] font-mono font-bold text-zinc-500">
                REV. 2026
              </span>
            </div>
            <h1 className="text-md sm:text-lg font-extrabold tracking-tight text-white mt-1 uppercase">
              Sistema de Inspección Visual de Placas PCB mediante YOLO + Grad-CAM
            </h1>
          </div>
        </div>

        {/* Global Action Header Panel */}
        <div className="flex items-center gap-3 relative z-10 font-mono text-xs">
          {/* Landing / Credits Navigation Button */}
          <button
            onClick={() => setShowLanding(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded border border-zinc-850 hover:border-zinc-700 transition-all font-mono text-xs font-bold"
            title="Ver presentación y créditos del curso"
          >
            <HelpCircle className="w-4 h-4 text-cyan-400" />
            <span className="hidden md:inline">PRESENTACIÓN / CRÉDITOS</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`p-2 rounded border transition-colors flex items-center justify-center ${
              soundEnabled 
                ? 'bg-zinc-800 text-cyan-400 border-zinc-700' 
                : 'bg-zinc-950 text-zinc-600 border-zinc-850'
            }`}
            title={soundEnabled ? "Desactivar alarmas audibles" : "Activar alarmas audibles"}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <div className="hidden sm:flex bg-zinc-950 px-3 py-1.5 rounded border border-zinc-850 items-center gap-2">
            <span className="text-zinc-500">CONEXIÓN:</span>
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" /> LÍNEA ONLINE
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Workspace Layout */}
      <main className="flex-1 p-4 md:p-6 overflow-y-auto max-w-7xl mx-auto w-full grid grid-cols-1 gap-6">
        
        {/* Navigation Tabs - High contrast slate pill group */}
        <div className="flex border-b border-zinc-800 pb-2 items-center justify-between flex-wrap gap-3 flex-shrink-0">
          <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800">
            <button
              onClick={() => setActiveTab('hmi')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold font-mono rounded transition-all ${
                activeTab === 'hmi' 
                  ? 'bg-zinc-850 text-white shadow' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" /> ESTACIÓN E INDICADORES HMI
            </button>
            <button
              onClick={() => setActiveTab('registry')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold font-mono rounded transition-all ${
                activeTab === 'registry' 
                  ? 'bg-zinc-850 text-white shadow' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Database className="w-4 h-4" /> BASE DE DATOS ({logs.length})
            </button>
            <button
              onClick={() => setActiveTab('assistant')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold font-mono rounded transition-all ${
                activeTab === 'assistant' 
                  ? 'bg-zinc-850 text-white shadow' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <MessageSquare className="w-4 h-4" /> CONSULTOR QA IA
            </button>
          </div>

          {/* Quick status display */}
          <div className="text-xs font-mono text-zinc-500">
            Rendimiento general de producción SMT: <span className="font-bold text-green-400">{metrics.yieldRate.toFixed(1)}% Yield</span>
          </div>
        </div>

        {/* TAB 1: Main HMI view */}
        {activeTab === 'hmi' && (
          <div className="space-y-6">
            
            <PCBStage3D
              currentPCB={currentPCB}
              conveyorIsRunning={conveyorIsRunning}
              conveyorSpeed={conveyorSpeed}
              onStartConveyor={() => setConveyorIsRunning(true)}
              onStopConveyor={() => setConveyorIsRunning(false)}
              onTriggerInspection={
                inspectionSource === 'SIMULATED' ? triggerNewCycle : triggerCustomImageInspection
              }
              inspectionState={inspectionState}
              scanProgress={scanProgress}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* Left Col: Operations Control Console (5 Cols) */}
              <div className="lg:col-span-5 space-y-6">
              
              {/* Inspection Source Selector */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md">
                <div className="flex items-center gap-2 border-b border-zinc-800 pb-2.5 mb-3">
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-xs font-bold font-mono tracking-wider text-zinc-300 uppercase">Origen de Inspección</h3>
                </div>
                <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-950 border border-zinc-850 rounded-lg">
                  <button
                    onClick={() => {
                      if (inspectionState !== 'IDLE') return;
                      setInspectionSource('SIMULATED');
                      setCurrentPCB(null);
                      setSelectedDefect(null);
                    }}
                    className={`py-1.8 text-[10px] font-bold font-mono rounded transition-all flex items-center justify-center gap-1.5 uppercase ${
                      inspectionSource === 'SIMULATED'
                        ? 'bg-zinc-850 text-cyan-400 border border-zinc-750/50 shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-300'
                    } ${inspectionState !== 'IDLE' ? 'opacity-50 cursor-not-allowed' : ''}`}
                    disabled={inspectionState !== 'IDLE'}
                  >
                    <Zap className="w-3.5 h-3.5" /> Simulación SMT
                  </button>
                  <button
                    onClick={() => {
                      if (inspectionState !== 'IDLE') return;
                      setInspectionSource('UPLOADED_BATCH');
                      // Load first uploaded image if available
                      if (uploadedImages.length > 0) {
                        handleSelectUploadedImage(uploadedImages[0].id);
                      } else {
                        setCurrentPCB(null);
                      }
                      setSelectedDefect(null);
                    }}
                    className={`py-1.8 text-[10px] font-bold font-mono rounded transition-all flex items-center justify-center gap-1.5 uppercase ${
                      inspectionSource === 'UPLOADED_BATCH'
                        ? 'bg-zinc-850 text-orange-400 border border-zinc-750/50 shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-300'
                    } ${inspectionState !== 'IDLE' ? 'opacity-50 cursor-not-allowed' : ''}`}
                    disabled={inspectionState !== 'IDLE'}
                  >
                    <Layers className="w-3.5 h-3.5" /> Lote de Fotos
                  </button>
                </div>
              </div>



              {/* Hidden inputs for Uploaders */}
              <input
                type="file"
                id="file-uploader"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleImageUpload(e.target.files);
                  e.target.value = ''; // Reset
                }}
              />
              <input
                type="file"
                id="folder-uploader"
                multiple
                className="hidden"
                {...({ webkitdirectory: "", directory: "" } as any)}
                onChange={(e) => {
                  if (e.target.files) handleImageUpload(e.target.files);
                  e.target.value = ''; // Reset
                }}
              />

              {inspectionSource === 'SIMULATED' ? (
                /* 1. Station Control Console Card (Simulation) */
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md">
                  <div className="flex items-center gap-2 border-b border-zinc-800 pb-2.5 mb-4">
                    <Settings2 className="w-4 h-4 text-zinc-400" />
                    <h3 className="text-xs font-bold font-mono tracking-wider text-zinc-300 uppercase">Configuración de Estación</h3>
                  </div>

                  <div className="space-y-4 text-xs font-mono">
                    {/* Select PCB Category */}
                    <div>
                      <label className="text-zinc-500 uppercase block font-bold text-[10px] mb-1.5">Categoría Placa PCB</label>
                      <select
                        value={selectedPCBType}
                        onChange={(e) => setSelectedPCBType(e.target.value as any)}
                        className="w-full bg-zinc-950 border border-zinc-800 text-zinc-300 rounded px-3 py-1.8 focus:outline-none focus:border-zinc-700"
                      >
                        <option value="RANDOM">ALEATORIO (MEZCLA DE LÍNEA)</option>
                        <option value="MCU_CONTROL">U1 - MCU CONTROL BOARD</option>
                        <option value="POWER_STAGE">U2 - POWER AMP STAGE</option>
                        <option value="RF_TRANSCEIVER">U3 - RF TRANSCEIVER MODULE</option>
                        <option value="SENSOR_ARRAY">U4 - ANALOG SENSOR ARRAY</option>
                      </select>
                    </div>

                    {/* Inject defect Category */}
                    <div>
                      <label className="text-zinc-500 uppercase block font-bold text-[10px] mb-1.5">Inyección Manual de Defectos</label>
                      <select
                        value={defectToInject}
                        onChange={(e) => setDefectToInject(e.target.value as any)}
                        className="w-full bg-zinc-950 border border-zinc-800 text-zinc-300 rounded px-3 py-1.8 focus:outline-none focus:border-zinc-700"
                      >
                        <option value="RANDOM">INJECTAR DEFECTO ALEATORIO (60% FALLAS)</option>
                        <option value="NONE">SIN DEFECTO (100% CONFORME / OK)</option>
                        {Object.keys(DEFECT_METADATA).map((key) => (
                          <option key={key} value={key}>
                            FALLO: {key} - {DEFECT_METADATA[key as DefectType].fullNameEs}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Autopilot feeding Mode */}
                    <div className="flex items-center justify-between bg-zinc-950 p-2.5 rounded border border-zinc-850">
                      <div>
                        <span className="text-[11px] font-bold text-zinc-300 block">Alimentación Continua (Autopilot)</span>
                        <span className="text-[9px] text-zinc-500 block">Alimenta PCBs cíclicamente tras clasificar</span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={autoFeedMode} 
                          onChange={(e) => setAutoFeedMode(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-zinc-400 after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-600 peer-checked:after:bg-white" />
                      </label>
                    </div>

                    {/* Conveyor speed multiplier */}
                    <div>
                      <div className="flex justify-between items-center text-[10px] text-zinc-500 mb-1">
                        <span className="font-bold">VELOCIDAD DE LA BANDA</span>
                        <span className="text-amber-500 font-bold">{conveyorSpeed.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="12.0"
                        step="0.1"
                        value={conveyorSpeed}
                        onChange={(e) => setConveyorSpeed(parseFloat(e.target.value))}
                        className="w-full accent-cyan-500 bg-zinc-950 cursor-pointer"
                      />
                      <div className="grid grid-cols-4 gap-1 mt-1.5">
                        <button
                          onClick={() => setConveyorSpeed(1.5)}
                          className={`text-[8px] font-bold font-mono py-1 rounded transition-all ${
                            conveyorSpeed === 1.5 ? 'bg-cyan-950 text-cyan-400 border border-cyan-900/50' : 'bg-zinc-950 text-zinc-500 border border-zinc-850 hover:text-zinc-400'
                          }`}
                        >
                          1.5x (LENTO)
                        </button>
                        <button
                          onClick={() => setConveyorSpeed(3.0)}
                          className={`text-[8px] font-bold font-mono py-1 rounded transition-all ${
                            conveyorSpeed === 3.0 ? 'bg-cyan-950 text-cyan-400 border border-cyan-900/50' : 'bg-zinc-950 text-zinc-500 border border-zinc-850 hover:text-zinc-400'
                          }`}
                        >
                          3.0x (STD)
                        </button>
                        <button
                          onClick={() => setConveyorSpeed(6.0)}
                          className={`text-[8px] font-bold font-mono py-1 rounded transition-all ${
                            conveyorSpeed === 6.0 ? 'bg-cyan-950 text-cyan-400 border border-cyan-900/50' : 'bg-zinc-950 text-zinc-500 border border-zinc-850 hover:text-zinc-400'
                          }`}
                        >
                          6.0x (RÁPIDO)
                        </button>
                        <button
                          onClick={() => setConveyorSpeed(10.0)}
                          className={`text-[8px] font-bold font-mono py-1 rounded transition-all ${
                            conveyorSpeed === 10.0 ? 'bg-cyan-950 text-cyan-400 border border-cyan-900/50' : 'bg-zinc-950 text-zinc-500 border border-zinc-850 hover:text-zinc-400'
                          }`}
                        >
                          10.0x (TURBO)
                        </button>
                      </div>
                    </div>

                    {/* Sound Settings Panel */}
                    <div className="border-t border-zinc-800 pt-3.5 mt-1 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-zinc-400 uppercase">SISTEMA DE AUDIO AOI</span>
                        <span className="text-[9px] font-mono text-cyan-500 font-bold bg-cyan-950/40 border border-cyan-900/30 px-1.5 py-0.5 rounded uppercase">Configurable</span>
                      </div>
                      
                      {/* Audio Controls */}
                      <div className="space-y-2">
                        {/* Waveform Selector */}
                        <div>
                          <label className="text-[9px] text-zinc-500 uppercase block font-bold mb-1">Tipo de Onda / Timbre</label>
                          <select
                            value={soundType}
                            onChange={(e) => {
                              const type = e.target.value as OscillatorType;
                              setSoundType(type);
                              // Play preview
                              playBeep(440, type, 0.15);
                            }}
                            className="w-full bg-zinc-950 border border-zinc-850 text-zinc-300 rounded px-2 py-1 text-[11px] focus:outline-none focus:border-zinc-700"
                          >
                            <option value="sine">SENO (SUAVE / ACÚSTICO)</option>
                            <option value="triangle">TRIÁNGULO (MELÓDICO)</option>
                            <option value="sawtooth">DIENTE DE SIERRA (INDUSTRIAL)</option>
                            <option value="square">CUADRADA (RETRO COIN-OP)</option>
                          </select>
                        </div>

                        {/* Pitch / Tone selector */}
                        <div>
                          <div className="flex justify-between items-center text-[9px] text-zinc-500 mb-1">
                            <span className="font-bold">TONO / FRECUENCIA ALARMAS</span>
                            <span className="text-cyan-400 font-bold">{soundPitch.toFixed(1)}x</span>
                          </div>
                          <input
                            type="range"
                            min="0.5"
                            max="2.0"
                            step="0.1"
                            value={soundPitch}
                            onChange={(e) => setSoundPitch(parseFloat(e.target.value))}
                            onMouseUp={() => playBeep(523.25, soundType, 0.1)}
                            onTouchEnd={() => playBeep(523.25, soundType, 0.1)}
                            className="w-full accent-cyan-500 bg-zinc-950 cursor-pointer"
                          />
                        </div>

                        {/* Volume Control */}
                        <div>
                          <div className="flex justify-between items-center text-[9px] text-zinc-500 mb-1">
                            <span className="font-bold">VOLUMEN GENERAL</span>
                            <span className="text-cyan-400 font-bold">{Math.round(soundVolume * 500)}%</span>
                          </div>
                          <input
                            type="range"
                            min="0.01"
                            max="0.2"
                            step="0.01"
                            value={soundVolume}
                            onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
                            className="w-full accent-cyan-500 bg-zinc-950 cursor-pointer"
                          />
                        </div>

                        {/* Configuración del Sonido de Escaneo */}
                        <div className="border-t border-zinc-800/80 pt-2.5 mt-2.5 space-y-2">
                          <span className="text-[9px] font-bold text-zinc-400 uppercase block tracking-wider">Sonido de Escaneo AOI</span>
                          
                          <div>
                            <div className="flex justify-between items-center text-[9px] text-zinc-500 mb-1">
                              <span>Frecuencia Base</span>
                              <span className="text-emerald-400 font-mono font-bold">{scanSoundFrequency} Hz</span>
                            </div>
                            <input
                              type="range"
                              min="400"
                              max="2000"
                              step="20"
                              value={scanSoundFrequency}
                              onChange={(e) => setScanSoundFrequency(parseInt(e.target.value))}
                              onMouseUp={() => playBeep(scanSoundFrequency, soundType, 0.15)}
                              onTouchEnd={() => playBeep(scanSoundFrequency, soundType, 0.15)}
                              className="w-full accent-emerald-500 bg-zinc-950 cursor-pointer"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <div>
                              <label className="text-[8px] text-zinc-500 uppercase block font-bold mb-1">Ritmo de Sonidos</label>
                              <select
                                value={scanSoundSpeed}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setScanSoundSpeed(val);
                                  playBeep(scanSoundFrequency, soundType, 0.05);
                                  setTimeout(() => playBeep(scanSoundFrequency + 150, soundType, 0.05), 80);
                                }}
                                className="w-full bg-zinc-950 border border-zinc-850 text-zinc-300 rounded px-1.5 py-0.5 text-[10px] focus:outline-none focus:border-zinc-700"
                              >
                                <option value="4">Muy Rápido (Cada 4%)</option>
                                <option value="8">Rápido (Cada 8%)</option>
                                <option value="12">Normal (Cada 12%)</option>
                                <option value="16">Lento (Cada 16%)</option>
                              </select>
                            </div>

                            <div className="flex flex-col justify-end">
                              <label className="flex items-center justify-between h-[22px] bg-zinc-950 border border-zinc-850 rounded px-2 cursor-pointer select-none">
                                <span className="text-[8px] text-zinc-400 uppercase font-bold">Barrido Láser</span>
                                <input
                                  type="checkbox"
                                  checked={enableScanSweep}
                                  onChange={(e) => {
                                    setEnableScanSweep(e.target.checked);
                                    playBeep(scanSoundFrequency, soundType, 0.08);
                                    if (e.target.checked) {
                                      setTimeout(() => playBeep(scanSoundFrequency + 250, soundType, 0.08), 80);
                                    }
                                  }}
                                  className="accent-emerald-500 rounded text-emerald-500"
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* 2. Custom Upload & Batch Control Card */
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col gap-4 font-mono text-xs">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-orange-400 animate-pulse" />
                      <h3 className="text-xs font-bold tracking-wider text-zinc-300 uppercase">Lote de Fotos de Placas</h3>
                    </div>
                    {uploadedImages.length > 0 && (
                      <button
                        onClick={handleClearUploadedBatch}
                        className="text-[9px] font-bold text-red-400 hover:text-red-300 border border-red-950/50 bg-red-950/20 px-2 py-0.5 rounded transition-all uppercase"
                      >
                        Vaciar Lote
                      </button>
                    )}
                  </div>

                  {/* Drag and Drop Container */}
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files) handleImageUpload(e.dataTransfer.files);
                    }}
                    className="border-2 border-dashed border-zinc-800 hover:border-zinc-750 bg-zinc-950 rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all gap-1.5"
                    onClick={() => document.getElementById('file-uploader')?.click()}
                  >
                    <Layers className="w-7 h-7 text-orange-500 animate-bounce" />
                    <span className="text-zinc-300 font-bold text-[10px] uppercase block">Arrastrar Imágenes o Carpeta</span>
                    <span className="text-[9px] text-zinc-600 font-sans block">O haga clic para examinar archivos</span>
                  </div>

                  {/* Standard file actions */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => document.getElementById('file-uploader')?.click()}
                      className="bg-zinc-850 hover:bg-zinc-800 border border-zinc-750 text-zinc-300 py-1.8 rounded text-[10px] font-bold uppercase flex items-center justify-center gap-1 transition-all"
                    >
                      <Layers className="w-3.5 h-3.5 text-zinc-400" /> Seleccionar Fotos
                    </button>
                    <button
                      onClick={() => document.getElementById('folder-uploader')?.click()}
                      className="bg-zinc-850 hover:bg-zinc-800 border border-zinc-750 text-zinc-300 py-1.8 rounded text-[10px] font-bold uppercase flex items-center justify-center gap-1 transition-all"
                      title="Seleccionar una carpeta completa de imágenes"
                    >
                      <Cpu className="w-3.5 h-3.5 text-zinc-400" /> Cargar Carpeta
                    </button>
                  </div>

                  {/* Batch Image Selection List */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] text-zinc-500 uppercase font-bold px-1">
                      <span>Placas en el Lote ({uploadedImages.length})</span>
                      {uploadedImages.length > 0 && (
                        <span className="text-orange-500">Haz clic para posicionar</span>
                      )}
                    </div>

                    {uploadedImages.length === 0 ? (
                      <div className="bg-zinc-950 p-6 rounded-lg border border-zinc-850 text-center text-zinc-600 font-sans text-[11px] leading-relaxed">
                        No hay imágenes en el lote.<br/>
                        Sube fotos individuales o selecciona una carpeta de placas PCB para iniciar la inspección YOLO v8.
                      </div>
                    ) : (
                      <div className="max-h-[220px] overflow-y-auto space-y-1.5 pr-1 border border-zinc-850 bg-zinc-950 p-1.5 rounded-lg">
                        {uploadedImages.map((img) => {
                          const isSelected = img.id === selectedUploadedImageId;
                          return (
                            <div
                              key={img.id}
                              onClick={() => handleSelectUploadedImage(img.id)}
                              className={`flex items-center justify-between p-1.5 rounded border cursor-pointer transition-all ${
                                isSelected
                                  ? 'bg-zinc-900 border-orange-500/50 shadow-md'
                                  : 'bg-zinc-950/60 border-zinc-850 hover:bg-zinc-900/40 hover:border-zinc-800'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <img
                                  src={img.url}
                                  alt="thumbnail"
                                  className="w-10 h-8 object-cover rounded border border-zinc-800 flex-shrink-0 bg-zinc-900"
                                  referrerPolicy="no-referrer"
                                />
                                <span className="font-mono text-[10px] text-zinc-300 truncate font-bold" title={img.name}>
                                  {img.name}
                                </span>
                              </div>

                              <span className={`text-[9px] font-bold uppercase ml-2 px-1.5 py-0.5 rounded flex items-center gap-1 flex-shrink-0 ${
                                img.status === 'PENDIENTE'
                                  ? 'text-zinc-500 bg-zinc-900 border border-zinc-800'
                                  : img.status === 'PROCESANDO'
                                  ? 'text-cyan-400 bg-cyan-950/30 border border-cyan-900/50 animate-pulse'
                                  : img.status === 'OK'
                                  ? 'text-green-400 bg-green-950/30 border border-green-900/50'
                                  : 'text-red-400 bg-red-950/30 border border-red-900/50'
                              }`}>
                                {img.status === 'PENDIENTE' && 'PENDIENTE'}
                                {img.status === 'PROCESANDO' && 'PROCESANDO'}
                                {img.status === 'OK' && '✔ OK'}
                                {img.status === 'DEFECTIVE' && '✘ FALLO'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Trigger analysis button */}
                  {uploadedImages.length > 0 && currentPCB && currentPCB.isCustomImage && (
                    <button
                      onClick={triggerCustomImageInspection}
                      disabled={inspectionState !== 'IDLE'}
                      className={`w-full font-bold font-mono py-2.5 rounded transition-all border shadow-lg uppercase text-center flex items-center justify-center gap-1.5 text-[11px] ${
                        inspectionState !== 'IDLE'
                          ? 'bg-zinc-900 border-zinc-800 text-zinc-500 cursor-not-allowed'
                          : 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 border-orange-500 text-white shadow-orange-950/20'
                      }`}
                    >
                      <Zap className="w-4 h-4 text-orange-200 animate-pulse" /> Inspeccionar con YOLO v8 IA
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right Col: High-Tech Real-Time Camera Visualizer & Indicators (7 Cols) */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Camera Screen and Visualizations */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col">
                <div className="flex flex-wrap items-center justify-between border-b border-zinc-800 pb-2.5 mb-3 gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-zinc-400 animate-pulse" />
                    <h3 className="text-xs font-bold font-mono tracking-wider text-zinc-300 uppercase">
                      MONITOR DE INSPECCIÓN AOI - TIEMPO REAL
                    </h3>
                  </div>

                  {/* Toggles bar */}
                  <div className="flex items-center gap-3 text-[10px] font-mono">
                    <label className="flex items-center gap-1.5 cursor-pointer text-zinc-400">
                      <input
                        type="checkbox"
                        checked={showDetections}
                        onChange={(e) => setShowDetections(e.target.checked)}
                        className="rounded border-zinc-800 bg-zinc-950 text-cyan-600 focus:ring-0"
                      />
                      CAJAS YOLO
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-zinc-400">
                      <input
                        type="checkbox"
                        checked={showGradCam}
                        onChange={(e) => setShowGradCam(e.target.checked)}
                        className="rounded border-zinc-800 bg-zinc-950 text-orange-600 focus:ring-0"
                      />
                      GRAD-CAM
                    </label>
                  </div>
                </div>

                {/* Simulated Camera Feed Canvas Container */}
                <div className="relative">
                  {currentPCB ? (
                    <PCBCanvas
                      pcb={currentPCB}
                      showDetections={showDetections}
                      showGradCam={showGradCam}
                      gradCamAlpha={gradCamAlpha}
                      selectedDefectId={selectedDefect?.id}
                      onSelectDefect={(def) => setSelectedDefect(def)}
                      width={720}
                      height={450}
                    />
                  ) : (
                    <div className="border border-zinc-800 rounded-lg aspect-[8/5] w-full bg-zinc-950 flex flex-col items-center justify-center text-zinc-600 gap-2 font-mono text-xs select-none relative overflow-hidden">
                      {/* Grid scanning background */}
                      <div className="absolute inset-0 bg-grid-pattern opacity-5" />
                      <AlertOctagon className="w-8 h-8 opacity-40 text-zinc-500" />
                      <span>NO HAY PLACA EN LA CÁMARA</span>
                      <span className="text-[10px] text-zinc-700">Presione "Alimentar Siguiente PCB"</span>
                    </div>
                  )}

                  {/* Scanning overlay on monitor screen */}
                  {inspectionState === 'SCANNING' && (
                    <div className="absolute top-2 left-2 bg-cyan-950/80 text-cyan-400 border border-cyan-800 px-2.5 py-1 text-[10px] font-mono font-bold uppercase rounded animate-pulse select-none z-10 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-ping" /> ESCANEANDO...
                    </div>
                  )}
                  
                  {inspectionState === 'DECIDING' && (
                    <div className="absolute top-2 left-2 bg-yellow-950/80 text-yellow-400 border border-yellow-800 px-2.5 py-1 text-[10px] font-mono font-bold uppercase rounded animate-pulse select-none z-10 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-ping" /> PROCESANDO YOLO + GRAD-CAM...
                    </div>
                  )}
                </div>

                {/* Grad-Cam alpha transparency blending slider */}
                {showGradCam && (
                  <div className="mt-3 bg-zinc-950 p-2 rounded border border-zinc-850 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-zinc-500 uppercase font-bold">Transparencia Grad-CAM (Alpha)</span>
                    <div className="flex items-center gap-3 flex-1 max-w-[240px] ml-4">
                      <input
                        type="range"
                        min="0.1"
                        max="1.0"
                        step="0.05"
                        value={gradCamAlpha}
                        onChange={(e) => setGradCamAlpha(parseFloat(e.target.value))}
                        className="w-full accent-orange-500 bg-zinc-900 h-1 rounded-lg cursor-pointer"
                      />
                      <span className="text-orange-400 font-bold w-8 text-right">{(gradCamAlpha * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Defect Diagnostics Detailed Inspection Panel */}
              {selectedDefect ? (
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5 mb-3">
                    <div className="flex items-center gap-2">
                      <AlertOctagon className="w-4 h-4 text-red-500 animate-pulse" />
                      <h4 className="text-xs font-bold font-mono text-zinc-300 uppercase">
                        Diagnóstico Detallado de Defecto
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-red-950/40 border border-red-900/50 text-red-400 rounded">
                      DETECCIÓN YOLO CLASE [{selectedDefect.type}]
                    </span>
                  </div>

                  {/* Defect data layout */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 font-mono text-xs">
                    <div className="md:col-span-8 space-y-2">
                      <div>
                        <span className="text-zinc-500 uppercase block text-[10px] font-bold">Defecto Principal:</span>
                        <span className="text-md font-bold text-white mt-0.5 block">
                          {DEFECT_METADATA[selectedDefect.type]?.fullNameEs} ({selectedDefect.type})
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500 uppercase block text-[10px] font-bold">Descripción Técnica:</span>
                        <p className="text-zinc-400 leading-relaxed text-[11px] mt-0.5">
                          {DEFECT_METADATA[selectedDefect.type]?.description}
                        </p>
                      </div>
                    </div>

                    <div className="md:col-span-4 bg-zinc-950 p-3 rounded-lg border border-zinc-850 space-y-2.5 flex flex-col justify-between">
                      <div>
                        <span className="text-zinc-500 uppercase block text-[9px] font-bold">Confianza YOLO:</span>
                        <span className="text-xl font-extrabold text-amber-500 mt-1 block">
                          {(selectedDefect.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500 uppercase block text-[9px] font-bold">Coordenadas del Defecto:</span>
                        <span className="text-[10px] text-zinc-300 block mt-1">
                          X: {selectedDefect.x}% | Y: {selectedDefect.y}%
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setActiveTab('assistant');
                        }}
                        className="w-full bg-cyan-900 hover:bg-cyan-800 text-cyan-200 text-[10px] font-bold py-1.5 rounded transition-all flex items-center justify-center gap-1 border border-cyan-800/60 uppercase shadow-sm"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Consultar Reparación IA
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md flex items-center justify-center h-[120px] text-zinc-500 text-xs font-mono">
                  <div className="text-center">
                    <ShieldCheck className="w-6 h-6 text-green-500 mx-auto mb-1.5 opacity-80" />
                    <span>NINGÚN DETECTO SELECCIONADO EN PANTALLA</span>
                    <p className="text-[10px] text-zinc-600 mt-0.5">Haga clic en una caja de YOLO en el monitor para inspeccionar.</p>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

        {/* TAB 2: Historical SQL database logs registry */}
        {activeTab === 'registry' && (
          <HistoricalRegistry
            logs={logs}
            onSelectLog={handleRecallLogToHMI}
            onDeleteLog={handleDeleteLog}
            onClearAllLogs={handleClearAllLogs}
          />
        )}

        {/* TAB 3: Gemini Expert QA consultant panel */}
        {activeTab === 'assistant' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Left brief (5 Cols) */}
            <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-xl p-5 space-y-4 font-mono text-xs">
              <div className="flex items-center gap-2 border-b border-zinc-800 pb-2.5">
                <ShieldCheck className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-zinc-300 uppercase tracking-wider">Expertise QA Industrial</h3>
              </div>

              <p className="text-zinc-400 text-[11px] leading-relaxed font-sans">
                La sección del **Consultor QA de IA** utiliza modelos Gemini integrados a nivel del servidor para responder preguntas sobre calibración, tolerancias mecánicas SMT y solución de defectos de impresión de pasta o Pick and Place.
              </p>

              <div className="space-y-3 pt-2">
                <span className="text-[10px] text-zinc-500 font-bold block uppercase">Temas Recomendados:</span>
                
                <div className="bg-zinc-950 p-2.5 rounded border border-zinc-850">
                  <span className="text-amber-500 font-bold block mb-1">Evadir Fallas del Horno:</span>
                  <p className="text-[10px] text-zinc-500 font-sans leading-normal">
                    ¿Cómo influyen los tiempos de remojo y picos térmicos en el reflujo para evitar espurios conductivos (SC) o vacíos?
                  </p>
                </div>

                <div className="bg-zinc-950 p-2.5 rounded border border-zinc-850">
                  <span className="text-purple-400 font-bold block mb-1">Normativa IPC de Inspección:</span>
                  <p className="text-[10px] text-zinc-500 font-sans leading-normal">
                    ¿Qué criterio define la norma IPC-A-610 para la aceptación de un Hole Breakout (HB) en placas multicapa Clase 3?
                  </p>
                </div>
              </div>
            </div>

            {/* Right Chat panel (8 Cols) */}
            <div className="lg:col-span-8">
              <AIConsultant currentPCB={currentPCB} />
            </div>

          </div>
        )}

        {/* Real-time Indicators overlay footer / dashboard summary */}
        {activeTab === 'hmi' && (
          <div className="pt-2 flex-shrink-0">
            <HMIDashboard
              metrics={metrics}
              systemLogs={systemLogs}
              currentPCBTime={currentPCB ? currentPCB.imageSeed % 10 + 15 : null}
              onClearLogs={() => setSystemLogs([])}
            />
          </div>
        )}

      </main>

      {/* Humble Elegant Footer (Anti-AI-Slop Compliant) */}
      <footer className="bg-zinc-900 border-t border-zinc-800 px-6 py-2.5 flex items-center justify-between text-[11px] font-mono text-zinc-500 flex-shrink-0">
        <div>
          ESTACIÓN INTELIGENTE DE INSPECCIÓN AOI | UNIVERSIDAD NACIONAL DE SAN CRISTÓBAL DE HUAMANGA
        </div>
        <div className="flex gap-4">
          <span>ALIMENTADOR: {conveyorIsRunning ? 'RUN' : 'STOP'}</span>
          <span>BD: SQLite ONLINE</span>
        </div>
      </footer>
    </div>
  );
}
