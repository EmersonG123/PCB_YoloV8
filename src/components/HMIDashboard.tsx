import React from 'react';
import { 
  Cpu, 
  CheckCircle2, 
  XCircle, 
  Percent, 
  Activity, 
  Clock, 
  AlertTriangle, 
  ListCollapse,
  Terminal
} from 'lucide-react';
import { ProductionMetrics, SystemLog, DEFECT_METADATA, DefectType } from '../types';

interface HMIDashboardProps {
  metrics: ProductionMetrics;
  systemLogs: SystemLog[];
  currentPCBTime: number | null;
  onClearLogs: () => void;
}

export const HMIDashboard: React.FC<HMIDashboardProps> = ({
  metrics,
  systemLogs,
  currentPCBTime,
  onClearLogs,
}) => {
  // Sort defects by frequency to find primary defect
  const sortedDefects = Object.entries(metrics.defectCounts)
    .map(([type, count]) => ({ type: type as DefectType, count: count as number }))
    .sort((a, b) => b.count - a.count);

  const primaryDefect = sortedDefects[0]?.count > 0 ? sortedDefects[0] : null;

  // Render responsive pure HTML/CSS bars for defect distribution
  const maxDefectCount = Math.max(...(Object.values(metrics.defectCounts) as number[]), 1);

  return (
    <div className="space-y-6" id="hmi-dashboard-panel">
      {/* 1. HMI KPI Metrics Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Processed */}
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex items-center justify-between shadow-md relative overflow-hidden">
          <div className="absolute right-[-10px] bottom-[-10px] opacity-10 pointer-events-none text-zinc-400">
            <Cpu className="w-24 h-24" />
          </div>
          <div>
            <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest block">Total Procesados</span>
            <span className="text-3xl font-extrabold text-white mt-1 block font-mono">
              {metrics.totalProcessed}
            </span>
            <span className="text-[10px] text-zinc-400 mt-1 block">Placas PCB inspeccionadas</span>
          </div>
          <div className="p-2.5 bg-zinc-800 rounded-lg text-zinc-400 border border-zinc-700">
            <Cpu className="w-5 h-5" />
          </div>
        </div>

        {/* Accepted (OK) */}
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex items-center justify-between shadow-md relative overflow-hidden">
          <div className="absolute right-[-10px] bottom-[-10px] opacity-10 pointer-events-none text-green-500">
            <CheckCircle2 className="w-24 h-24" />
          </div>
          <div>
            <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest block">Aceptadas (OK)</span>
            <span className="text-3xl font-extrabold text-green-400 mt-1 block font-mono">
              {metrics.totalOk}
            </span>
            <span className="text-[10px] text-green-500/80 mt-1 block font-mono">
              Conformes: {metrics.totalProcessed > 0 ? ((metrics.totalOk / metrics.totalProcessed) * 100).toFixed(1) : 0}%
            </span>
          </div>
          <div className="p-2.5 bg-green-950/40 rounded-lg text-green-400 border border-green-900/50">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Rejected (Defective) */}
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex items-center justify-between shadow-md relative overflow-hidden">
          <div className="absolute right-[-10px] bottom-[-10px] opacity-10 pointer-events-none text-red-500">
            <XCircle className="w-24 h-24" />
          </div>
          <div>
            <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest block">Defectuosas</span>
            <span className="text-3xl font-extrabold text-red-400 mt-1 block font-mono">
              {metrics.totalDefective}
            </span>
            <span className="text-[10px] text-red-500/80 mt-1 block font-mono">
              Expulsadas: {metrics.totalProcessed > 0 ? ((metrics.totalDefective / metrics.totalProcessed) * 100).toFixed(1) : 0}%
            </span>
          </div>
          <div className="p-2.5 bg-red-950/40 rounded-lg text-red-400 border border-red-900/50">
            <XCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Yield Rate */}
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex items-center justify-between shadow-md relative overflow-hidden">
          <div className="absolute right-[-10px] bottom-[-10px] opacity-10 pointer-events-none text-cyan-500">
            <Percent className="w-24 h-24" />
          </div>
          <div>
            <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest block">Tasa Rendimiento</span>
            <span className={`text-3xl font-extrabold mt-1 block font-mono ${
              metrics.yieldRate >= 95 ? 'text-green-400' : metrics.yieldRate >= 85 ? 'text-yellow-400' : 'text-red-400'
            }`}>
              {metrics.yieldRate.toFixed(1)}%
            </span>
            <span className="text-[10px] text-zinc-400 mt-1 block font-mono">
              Objetivo: &gt;96% Yield
            </span>
          </div>
          <div className="p-2.5 bg-zinc-800 rounded-lg text-zinc-400 border border-zinc-700">
            <Percent className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2. Process Performance indicators bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Cycle time */}
        <div className="bg-zinc-950 p-3.5 rounded-lg border border-zinc-800 flex items-center gap-3">
          <Clock className="w-5 h-5 text-zinc-400 flex-shrink-0" />
          <div className="font-mono">
            <div className="text-[9px] text-zinc-500 uppercase font-bold">Tiempo Inferencia Promedio</div>
            <div className="text-sm font-bold text-zinc-200 mt-0.5">
              {metrics.averageTimeMs.toFixed(1)} ms
            </div>
          </div>
        </div>

        {/* Primary Defect type */}
        <div className="bg-zinc-950 p-3.5 rounded-lg border border-zinc-800 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
          <div className="font-mono">
            <div className="text-[9px] text-zinc-500 uppercase font-bold">Defecto Principal Detectado</div>
            <div className="text-sm font-bold text-zinc-200 mt-0.5">
              {primaryDefect 
                ? `${primaryDefect.type} (${DEFECT_METADATA[primaryDefect.type]?.fullNameEs})` 
                : 'Ninguno en la corrida'}
            </div>
          </div>
        </div>

        {/* Average classifier confidence */}
        <div className="bg-zinc-950 p-3.5 rounded-lg border border-zinc-800 flex items-center gap-3">
          <Activity className="w-5 h-5 text-cyan-400 flex-shrink-0" />
          <div className="font-mono">
            <div className="text-[9px] text-zinc-500 uppercase font-bold">Precisión Confianza Promedio</div>
            <div className="text-sm font-bold text-zinc-200 mt-0.5">
              {(metrics.averageConfidence * 100).toFixed(1)}%
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* 3. Defect Analysis (Bar chart) */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5 mb-4">
              <h4 className="text-xs font-bold font-mono tracking-wider text-zinc-400 uppercase">Frecuencia de Defectos</h4>
              <span className="text-[9px] font-mono text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                9 CLASES YOLO
              </span>
            </div>

            {/* Custom SVG Bar Chart */}
            <div className="space-y-3">
              {Object.entries(metrics.defectCounts).map(([type, count]) => {
                const meta = DEFECT_METADATA[type as DefectType];
                const pct = ((count as number) / maxDefectCount) * 100;
                return (
                  <div key={type} className="flex items-center text-xs font-mono">
                    {/* Defect Class Code */}
                    <div className="w-10 font-bold" style={{ color: meta.color }}>
                      {type}
                    </div>
                    {/* Defect Name */}
                    <div className="w-32 text-zinc-400 truncate pr-2" title={meta.fullNameEs}>
                      {meta.fullNameEs}
                    </div>
                    {/* Graphical Bar */}
                    <div className="flex-1 bg-zinc-950 h-3.5 rounded overflow-hidden relative border border-zinc-800">
                      <div 
                        className="h-full rounded-l transition-all duration-500" 
                        style={{ 
                          width: `${pct}%`, 
                          backgroundColor: meta.color,
                          boxShadow: `0 0 4px ${meta.color}80`
                        }} 
                      />
                    </div>
                    {/* Number count */}
                    <div className="w-8 text-right font-bold text-zinc-300 ml-2">
                      {count}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-[10px] text-zinc-500 italic mt-4 leading-normal text-center border-t border-zinc-800/50 pt-2">
            * El modelo YOLO v8 supervisa simultáneamente estas 9 categorías de fallas en cada ciclo de producción.
          </p>
        </div>

        {/* 4. Real-time Scrolling Event Log */}
        <div className="lg:col-span-3 bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-md flex flex-col h-[380px]">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5 mb-3 flex-shrink-0">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-zinc-400" />
              <h4 className="text-xs font-bold font-mono tracking-wider text-zinc-400 uppercase">Bitácora del Servidor de Control</h4>
            </div>
            <button
              onClick={onClearLogs}
              className="text-[10px] font-mono text-zinc-500 hover:text-zinc-300 transition-colors flex items-center gap-1 bg-zinc-950 border border-zinc-800 px-2.5 py-1 rounded"
            >
              LIMPIAR HISTORIAL
            </button>
          </div>

          {/* Scrolling Container */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-2 font-mono text-[11px] scrollbar-thin">
            {systemLogs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 gap-2">
                <Terminal className="w-8 h-8 opacity-40" />
                <span>No hay eventos registrados en este ciclo.</span>
              </div>
            ) : (
              systemLogs.map((log) => {
                let textClass = 'text-zinc-400';
                let levelBadge = 'bg-zinc-800/80 text-zinc-400';

                if (log.level === 'SUCCESS') {
                  textClass = 'text-emerald-400';
                  levelBadge = 'bg-emerald-950/50 text-emerald-400 border border-emerald-900/50';
                } else if (log.level === 'WARNING') {
                  textClass = 'text-amber-400';
                  levelBadge = 'bg-amber-950/50 text-amber-400 border border-amber-900/50';
                } else if (log.level === 'ERROR') {
                  textClass = 'text-red-400';
                  levelBadge = 'bg-red-950/50 text-red-400 border border-red-900/50';
                }

                return (
                  <div key={log.id} className="flex gap-2.5 items-start p-1.5 border-b border-zinc-800/30">
                    <span className="text-zinc-600 text-[10px] select-none flex-shrink-0">{log.timestamp}</span>
                    <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded uppercase select-none flex-shrink-0 ${levelBadge}`}>
                      {log.level}
                    </span>
                    <span className={`leading-relaxed break-words ${textClass}`}>{log.message}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
