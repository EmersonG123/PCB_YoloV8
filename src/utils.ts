import { PCB, PCBDefect, DefectType, DEFECT_METADATA } from './types';

// Generate random number between min and max
const getRandomRange = (min: number, max: number) => {
  return Math.random() * (max - min) + min;
};

// Generates a random serial number like PCB-2026-04892
export const generateSerialNumber = (): string => {
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  return `PCB-26-${randomNum}`;
};

// Create a single defect instance
export const createDefect = (type: DefectType, customX?: number, customY?: number): PCBDefect => {
  const x = customX !== undefined ? customX : Math.floor(getRandomRange(20, 80));
  const y = customY !== undefined ? customY : Math.floor(getRandomRange(20, 80));
  
  return {
    id: `DEF-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
    type,
    x,
    y,
    width: Math.floor(getRandomRange(10, 16)),
    height: Math.floor(getRandomRange(10, 16)),
    confidence: Number(getRandomRange(0.85, 0.99).toFixed(3)),
  };
};

// Generate a PCB object
export const generatePCB = (
  type?: PCB['type'],
  forceDefectType?: DefectType | 'NONE' | 'RANDOM'
): PCB => {
  const pcbTypes: PCB['type'][] = ['MCU_CONTROL', 'POWER_STAGE', 'RF_TRANSCEIVER', 'SENSOR_ARRAY'];
  const selectedType = type || pcbTypes[Math.floor(Math.random() * pcbTypes.length)];
  const serialNumber = generateSerialNumber();

  const defects: PCBDefect[] = [];
  let status: 'OK' | 'DEFECTIVE' = 'OK';

  // Handle defect injection
  if (forceDefectType === 'RANDOM') {
    // 60% chance of defects, 1 to 3 defects
    if (Math.random() > 0.4) {
      const numDefects = Math.floor(getRandomRange(1, 4));
      const availableTypes = Object.keys(DEFECT_METADATA) as DefectType[];
      
      for (let i = 0; i < numDefects; i++) {
        const dType = availableTypes[Math.floor(Math.random() * availableTypes.length)];
        // Ensure unique coordinates
        const x = Math.floor(20 + (i * 20) + getRandomRange(-5, 5));
        const y = Math.floor(getRandomRange(20, 80));
        defects.push(createDefect(dType, x, y));
      }
      status = 'DEFECTIVE';
    }
  } else if (forceDefectType && forceDefectType !== 'NONE') {
    // Inject exact defect requested
    defects.push(createDefect(forceDefectType));
    status = 'DEFECTIVE';
  }

  return {
    id: `PCB-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
    serialNumber,
    type: selectedType,
    defects,
    status,
    conveyorPosition: 0,
    imageSeed: Math.floor(Math.random() * 10000),
  };
};

// Seed some initial historical database logs so the user starts with data
export const generateInitialLogs = (): any[] => {
  const logs: any[] = [];
  const pcbTypes = ['MCU_CONTROL', 'POWER_STAGE', 'RF_TRANSCEIVER', 'SENSOR_ARRAY'];
  const defectTypes = Object.keys(DEFECT_METADATA) as DefectType[];
  const dates = [
    '2026-07-17 14:10:24',
    '2026-07-17 14:12:18',
    '2026-07-17 14:15:02',
    '2026-07-17 14:20:45',
    '2026-07-17 14:22:11',
    '2026-07-17 14:25:39',
    '2026-07-17 14:28:50',
    '2026-07-17 14:30:12'
  ];

  dates.forEach((date, index) => {
    // alternating OK and defective
    const isDefective = index % 3 === 0; 
    const pcbType = pcbTypes[index % pcbTypes.length];
    const serialNumber = `PCB-26-${23400 + index * 14}`;
    
    if (isDefective) {
      const primaryDefect = defectTypes[index % defectTypes.length];
      logs.push({
        id: `LOG-${index}`,
        timestamp: date,
        serialNumber,
        pcbType,
        status: 'DEFECTIVE',
        defectsCount: 1,
        primaryDefect,
        maxConfidence: Number(getRandomRange(0.88, 0.98).toFixed(3)),
        processingTimeMs: Math.floor(getRandomRange(16, 22)),
      });
    } else {
      logs.push({
        id: `LOG-${index}`,
        timestamp: date,
        serialNumber,
        pcbType,
        status: 'OK',
        defectsCount: 0,
        maxConfidence: 0,
        processingTimeMs: Math.floor(getRandomRange(15, 19)),
      });
    }
  });

  return logs.reverse(); // Newest first
};
