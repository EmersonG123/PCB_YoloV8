export type DefectType = 'SH' | 'SP' | 'SC' | 'OP' | 'MB' | 'HB' | 'CS' | 'CFO' | 'BMFO';

export interface DefectInfo {
  type: DefectType;
  fullName: string;
  fullNameEs: string;
  description: string;
  color: string;
}

export const DEFECT_METADATA: Record<DefectType, DefectInfo> = {
  SH: {
    type: 'SH',
    fullName: 'Short Circuit',
    fullNameEs: 'Cortocircuito',
    description: 'Conexión eléctrica no deseada entre dos conductores aislados.',
    color: '#ef4444', // Red
  },
  SP: {
    type: 'SP',
    fullName: 'Spurious Copper',
    fullNameEs: 'Cobre Espurio',
    description: 'Residuos de cobre no grabados que quedan en zonas aisladas de la placa.',
    color: '#f97316', // Orange
  },
  SC: {
    type: 'SC',
    fullName: 'Spurious Conductive',
    fullNameEs: 'Espurio Conductivo',
    description: 'Material conductor no deseado que puede comprometer la resistencia de aislamiento.',
    color: '#eab308', // Yellow
  },
  OP: {
    type: 'OP',
    fullName: 'Open Circuit',
    fullNameEs: 'Circuito Abierto',
    description: 'Interrupción o fractura en una pista conductora que impide el flujo de corriente.',
    color: '#ec4899', // Pink
  },
  MB: {
    type: 'MB',
    fullName: 'Mouse Bite',
    fullNameEs: 'Mordedura de Borde',
    description: 'Defecto en el borde de una pista donde se ha perdido sección conductora.',
    color: '#a855f7', // Purple
  },
  HB: {
    type: 'HB',
    fullName: 'Hole Breakout',
    fullNameEs: 'Rotura de Agujero',
    description: 'Desalineación de la perforación que rompe el anillo de cobre alrededor de una vía.',
    color: '#06b6d4', // Cyan
  },
  CS: {
    type: 'CS',
    fullName: 'Copper Sink',
    fullNameEs: 'Hundimiento de Cobre',
    description: 'Depresión en las capas de cobre de la placa PCB o reducción local de espesor.',
    color: '#3b82f6', // Blue
  },
  CFO: {
    type: 'CFO',
    fullName: 'Conductive Foreign Object',
    fullNameEs: 'Objeto Extraño Conductivo',
    description: 'Partícula conductora contaminante atrapada sobre la placa PCB.',
    color: '#10b981', // Emerald
  },
  BMFO: {
    type: 'BMFO',
    fullName: 'Missing Foreign Object',
    fullNameEs: 'Objeto Extraño Faltante',
    description: 'Espacio o cavidad donde debería haber un componente o elemento protector ausente.',
    color: '#64748b', // Slate
  },
};

export interface PCBDefect {
  id: string;
  type: DefectType;
  x: number; // percentage width 0-100
  y: number; // percentage height 0-100
  width: number; // percentage size 0-100
  height: number;
  confidence: number; // 0.0 - 1.0
  explanation?: string;
}

export interface PCB {
  id: string;
  serialNumber: string;
  type: 'MCU_CONTROL' | 'POWER_STAGE' | 'RF_TRANSCEIVER' | 'SENSOR_ARRAY';
  defects: PCBDefect[];
  status: 'OK' | 'DEFECTIVE';
  conveyorPosition: number; // 0 (left) to 100 (right)
  inspectionTimestamp?: string;
  imageSeed: number; // for rendering reproducibility
  customImageUrl?: string;
  customImageBase64?: string;
  isCustomImage?: boolean;
}

export interface UploadedImage {
  id: string;
  name: string;
  url: string;
  base64: string;
  status: 'PENDIENTE' | 'PROCESANDO' | 'OK' | 'DEFECTIVE';
  defects: PCBDefect[];
}

export interface InspectionLog {
  id: string;
  timestamp: string;
  serialNumber: string;
  pcbType: string;
  status: 'OK' | 'DEFECTIVE';
  defectsCount: number;
  primaryDefect?: DefectType;
  maxConfidence: number;
  processingTimeMs: number;
  details?: string;
}

export interface ProductionMetrics {
  totalProcessed: number;
  totalOk: number;
  totalDefective: number;
  yieldRate: number;
  defectCounts: Record<DefectType, number>;
  averageConfidence: number;
  averageTimeMs: number;
}

export interface SystemLog {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARNING' | 'SUCCESS' | 'ERROR';
  message: string;
}
