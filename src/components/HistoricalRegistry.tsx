import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Trash2, 
  Eye, 
  Download, 
  Database, 
  Filter, 
  CheckCircle, 
  XCircle,
  TrendingDown
} from 'lucide-react';
import { InspectionLog, DEFECT_METADATA, DefectType } from '../types';

interface HistoricalRegistryProps {
  logs: InspectionLog[];
  onSelectLog: (logId: string) => void;
  onDeleteLog: (logId: string) => void;
  onClearAllLogs: () => void;
}

export const HistoricalRegistry: React.FC<HistoricalRegistryProps> = ({
  logs,
  onSelectLog,
  onDeleteLog,
  onClearAllLogs,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OK' | 'DEFECTIVE'>('ALL');
  const [defectFilter, setDefectFilter] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Search and Filter logic
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const matchesSearch = log.serialNumber.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            log.pcbType.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === 'ALL' || log.status === statusFilter;
      
      const matchesDefect = defectFilter === 'ALL' || log.primaryDefect === defectFilter;

      return matchesSearch && matchesStatus && matchesDefect;
    });
  }, [logs, searchTerm, statusFilter, defectFilter]);

  // Pagination logic
  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredLogs.slice(start, start + itemsPerPage);
  }, [filteredLogs, currentPage]);

  // Export database logs to CSV
  const handleExportCSV = () => {
    if (logs.length === 0) return;

    const headers = ['ID', 'Timestamp', 'SerialNumber', 'PCBType', 'Status', 'DefectsCount', 'PrimaryDefect', 'MaxConfidence%', 'ProcessingTimeMs'];
    const rows = logs.map(log => [
      log.id,
      log.timestamp,
      log.serialNumber,
      log.pcbType,
      log.status,
      log.defectsCount,
      log.primaryDefect || '-',
      (log.maxConfidence * 100).toFixed(1),
      log.processingTimeMs
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `pcb_inspection_logs_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-xl" id="historical-registry-section">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4 mb-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-zinc-400" />
          <div>
            <h3 className="text-sm font-bold font-mono tracking-wider text-zinc-400 uppercase">Registro de Inspecciones en DB</h3>
            <p className="text-xs text-zinc-500">Historial persistido de control de calidad industrial (SQLite Emulado)</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            disabled={logs.length === 0}
            className="text-xs font-bold bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:hover:bg-zinc-800 text-zinc-200 px-3.5 py-1.5 rounded-lg border border-zinc-700 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> EXPORTAR CSV
          </button>
          <button
            onClick={() => {
              if (window.confirm('¿Está seguro de que desea eliminar permanentemente todas las inspecciones de la base de datos?')) {
                onClearAllLogs();
              }
            }}
            disabled={logs.length === 0}
            className="text-xs font-bold bg-red-950/40 hover:bg-red-900/60 disabled:opacity-40 disabled:hover:bg-red-950/40 text-red-400 px-3.5 py-1.5 rounded-lg border border-red-900/50 flex items-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> RECOLECTAR / VACIAR DB
          </button>
        </div>
      </div>

      {/* Database Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-5">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por Nro Serie o Tipo..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-zinc-950 text-xs text-zinc-200 pl-9 pr-3 py-2 rounded-lg border border-zinc-800 focus:outline-none focus:border-zinc-700 transition-colors"
          />
        </div>

        {/* Status Filter Tab Group */}
        <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-800">
          {(['ALL', 'OK', 'DEFECTIVE'] as const).map((status) => (
            <button
              key={status}
              onClick={() => {
                setStatusFilter(status);
                setCurrentPage(1);
              }}
              className={`flex-1 text-[10px] font-mono font-bold py-1 rounded transition-all ${
                statusFilter === status 
                  ? 'bg-zinc-800 text-white' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {status === 'ALL' ? 'TODOS' : status === 'OK' ? 'OK (CONFORME)' : 'DEFECTO'}
            </button>
          ))}
        </div>

        {/* Defect Type Filter Dropdown */}
        <div className="relative">
          <select
            value={defectFilter}
            onChange={(e) => {
              setDefectFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-zinc-950 text-xs text-zinc-300 px-3 py-2 rounded-lg border border-zinc-800 appearance-none focus:outline-none focus:border-zinc-700 font-mono"
          >
            <option value="ALL">TODOS LOS DEFECTOS</option>
            {Object.keys(DEFECT_METADATA).map((key) => (
              <option key={key} value={key}>
                {key} - {DEFECT_METADATA[key as DefectType].fullNameEs}
              </option>
            ))}
          </select>
          <Filter className="w-3.5 h-3.5 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Record Counter Summary */}
        <div className="flex items-center justify-end text-xs font-mono text-zinc-500 pr-2">
          MOSTRANDO {filteredLogs.length} DE {logs.length} INSPECCIONES
        </div>
      </div>

      {/* Main Registry Table */}
      <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-zinc-900/60 border-b border-zinc-800 text-zinc-500 font-mono">
              <th className="py-3 px-4">FECHA / HORA</th>
              <th className="py-3 px-4">NRO SERIE</th>
              <th className="py-3 px-4">TIPO PCB</th>
              <th className="py-3 px-4">RESULTADO</th>
              <th className="py-3 px-4 text-center">NRO FALLAS</th>
              <th className="py-3 px-4">CLASE FALLA</th>
              <th className="py-3 px-4 text-right">CONFIANZA</th>
              <th className="py-3 px-4 text-right">TIEMPO INF.</th>
              <th className="py-3 px-4 text-center">ACCIONES</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900 font-mono text-zinc-300">
            {paginatedLogs.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-zinc-600 font-medium">
                  Ninguna placa registrada coincide con los filtros establecidos.
                </td>
              </tr>
            ) : (
              paginatedLogs.map((log) => {
                const isDefective = log.status === 'DEFECTIVE';
                const defectMeta = log.primaryDefect ? DEFECT_METADATA[log.primaryDefect] : null;

                return (
                  <tr key={log.id} className="hover:bg-zinc-900/40 transition-colors">
                    <td className="py-3 px-4 text-zinc-500 text-[11px] whitespace-nowrap">{log.timestamp}</td>
                    <td className="py-3 px-4 font-bold text-white whitespace-nowrap">{log.serialNumber}</td>
                    <td className="py-3 px-4 text-zinc-400 font-sans">{log.pcbType}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {isDefective ? (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-red-950/50 text-red-400 border border-red-900/40 px-2 py-0.5 rounded-full font-bold">
                          <XCircle className="w-3 h-3" /> RECHAZADA
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-green-950/50 text-green-400 border border-green-900/40 px-2 py-0.5 rounded-full font-bold">
                          <CheckCircle className="w-3 h-3" /> ACEPTADA
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-bold">
                      {log.defectsCount > 0 ? (
                        <span className="text-red-400">{log.defectsCount}</span>
                      ) : (
                        <span className="text-zinc-500">0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {log.primaryDefect && defectMeta ? (
                        <span 
                          className="font-bold px-1.5 py-0.5 rounded text-[10px]"
                          style={{ backgroundColor: `${defectMeta.color}20`, color: defectMeta.color }}
                        >
                          {log.primaryDefect} - {defectMeta.fullNameEs}
                        </span>
                      ) : (
                        <span className="text-zinc-600">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-zinc-400">
                      {log.maxConfidence > 0 ? (
                        <span>{(log.maxConfidence * 100).toFixed(0)}%</span>
                      ) : (
                        <span className="text-zinc-600">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-cyan-400 whitespace-nowrap">
                      {log.processingTimeMs} ms
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          title="Inspeccionar visualmente en el HMI"
                          onClick={() => onSelectLog(log.id)}
                          className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-cyan-400 rounded transition-colors border border-zinc-700"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          title="Eliminar registro"
                          onClick={() => onDeleteLog(log.id)}
                          className="p-1.5 bg-zinc-800 hover:bg-red-950/60 hover:text-red-400 text-zinc-500 rounded transition-colors border border-zinc-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 border-t border-zinc-800 pt-3">
          <div className="text-xs text-zinc-500 font-mono">
            PÁGINA {currentPage} DE {totalPages}
          </div>
          <div className="flex items-center gap-1.5 font-mono">
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1 text-xs font-bold text-zinc-400 hover:text-white disabled:opacity-40 bg-zinc-950 border border-zinc-800 rounded-lg"
            >
              ANTERIOR
            </button>
            {Array.from({ length: totalPages }).map((_, idx) => {
              const p = idx + 1;
              return (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all ${
                    currentPage === p 
                      ? 'bg-zinc-800 text-white border-zinc-600' 
                      : 'bg-zinc-950 text-zinc-500 border-zinc-800 hover:text-zinc-300'
                  }`}
                >
                  {p}
                </button>
              );
            })}
            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="px-2.5 py-1 text-xs font-bold text-zinc-400 hover:text-white disabled:opacity-40 bg-zinc-950 border border-zinc-800 rounded-lg"
            >
              SIGUIENTE
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
