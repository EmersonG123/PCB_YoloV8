import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, AlertCircle, RefreshCw, ChevronRight } from 'lucide-react';
import { PCB, DEFECT_METADATA, DefectType } from '../types';

interface AIConsultantProps {
  currentPCB: PCB | null;
}

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
}

export const AIConsultant: React.FC<AIConsultantProps> = ({ currentPCB }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Saludos. Soy el Asistente Experto en Control de Calidad e Inspección Visual de PCB. Puedo ayudarte a analizar los fallos detectados por el modelo YOLO v8, interpretar las activaciones térmicas de Grad-CAM o sugerir calibraciones mecánicas en la línea de montaje de SMT.',
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const primaryDefect = currentPCB?.defects?.[0];
  const primaryDefectMeta = primaryDefect ? DEFECT_METADATA[primaryDefect.type] : null;

  const quickPrompts = [
    {
      label: '¿Cómo solucionar un Cortocircuito (SH)?',
      prompt: '¿Cuáles son las causas típicas de un Cortocircuito (SH) en la línea SMT y cómo se corrigen los parámetros de la impresora de soldadura?',
    },
    {
      label: '¿Qué es Mordedura de Borde (MB)?',
      prompt: 'Explica el defecto Mordedura de Borde (MB). ¿Qué tolerancias según IPC-A-610 son aceptables y cómo corregir el fresado/grabado?',
    },
    {
      label: 'Explicar Grad-CAM en Inspección',
      prompt: '¿Cómo ayuda la explicabilidad Grad-CAM a validar las decisiones del modelo YOLO para clasificar PCBs defectuosos?',
    },
    {
      label: 'Calibrar la cámara de inspección',
      prompt: 'Danos una guía de calibración de iluminación y enfoque para la cámara industrial de visión artificial AOI.',
    }
  ];

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMsg: Message = {
      id: Math.random().toString(),
      sender: 'user',
      text: textToSend,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Send message to Express API
      const response = await fetch('/api/consult-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: textToSend,
          context: currentPCB ? {
            serialNumber: currentPCB.serialNumber,
            pcbType: currentPCB.type,
            status: currentPCB.status,
            defects: currentPCB.defects.map(d => ({
              type: d.type,
              fullName: DEFECT_METADATA[d.type]?.fullName,
              fullNameEs: DEFECT_METADATA[d.type]?.fullNameEs,
              confidence: d.confidence,
              x: d.x,
              y: d.y
            }))
          } : null
        }),
      });

      if (!response.ok) {
        throw new Error('No se pudo establecer conexión con el servidor Gemini.');
      }

      const data = await response.json();
      
      const aiMsg: Message = {
        id: Math.random().toString(),
        sender: 'ai',
        text: data.reply || 'No se recibió respuesta válida del consultor IA.',
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      console.error('Gemini error:', error);
      const errorMsg: Message = {
        id: Math.random().toString(),
        sender: 'ai',
        text: 'Error del Servidor: No se puede conectar con la API de Gemini. Asegúrese de que GEMINI_API_KEY esté configurada en Secrets o verifique la consola de logs. (Simulación: los fallos mecánicos de la línea se corrigen calibrando el stencil de soldadura y el centrado pick-and-place).',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-xl flex flex-col h-[520px]" id="ai-consultant-panel">
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-cyan-950/40 rounded border border-cyan-800/40 text-cyan-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold font-mono tracking-wider text-zinc-300 uppercase flex items-center gap-1.5">
              Consultor de Calidad IA <Sparkles className="w-3 h-3 text-cyan-400 animate-pulse" />
            </h4>
            <p className="text-[10px] text-zinc-500 font-sans">Especialista en YOLO, Grad-CAM e Ingeniería SMT</p>
          </div>
        </div>
        {currentPCB && (
          <div className="text-[9px] font-mono bg-zinc-950 px-2 py-1 rounded border border-zinc-800 text-zinc-400">
            FOCALIZADO: <span className="font-bold text-amber-500">{currentPCB.serialNumber}</span>
          </div>
        )}
      </div>

      {/* Suggest Active Defect context */}
      {primaryDefectMeta && (
        <div className="mb-3 p-2 bg-amber-950/20 border border-amber-900/30 rounded-lg flex items-start gap-2 flex-shrink-0 text-[10px] font-mono">
          <AlertCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
          <div className="text-zinc-400">
            <span className="font-bold text-amber-400">Contexto Activo:</span> Placa tiene defecto{' '}
            <span className="font-bold text-white underline">{primaryDefectMeta.fullNameEs} ({primaryDefect?.type})</span>. 
            Haz clic en un botón rápido abajo para consultarlo.
          </div>
        </div>
      )}

      {/* Messages Body */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-3 mb-3 scrollbar-thin flex flex-col">
        {messages.map((msg) => {
          const isAI = msg.sender === 'ai';
          return (
            <div
              key={msg.id}
              className={`max-w-[85%] rounded-xl p-3 text-xs leading-relaxed font-sans ${
                isAI
                  ? 'bg-zinc-950 text-zinc-300 border border-zinc-850 self-start'
                  : 'bg-cyan-600 text-white self-end font-medium'
              }`}
            >
              {isAI && (
                <div className="flex items-center gap-1 mb-1.5 font-mono text-[9px] font-bold tracking-wider text-cyan-400 uppercase select-none">
                  <Bot className="w-3 h-3" /> SOPORTE INGENIERÍA IA
                </div>
              )}
              {/* Process line breaks & simple lists for formatting */}
              <div className="space-y-1.5 whitespace-pre-wrap">
                {msg.text}
              </div>
            </div>
          );
        })}
        {isLoading && (
          <div className="bg-zinc-950 text-zinc-300 border border-zinc-850 rounded-xl p-3 text-xs self-start max-w-[85%] flex items-center gap-3 font-mono">
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
            <span className="animate-pulse">Analizando mapas Grad-CAM y parámetros IPC...</span>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {/* Quick Prompts Panel */}
      <div className="mb-3 space-y-1.5 flex-shrink-0">
        <span className="text-[9px] font-mono font-bold text-zinc-500 uppercase tracking-wider block">PREGUNTAS INDUSTRIALES RÁPIDAS:</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {quickPrompts.map((qp, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(qp.prompt)}
              className="text-left text-[10px] bg-zinc-950 border border-zinc-850 hover:bg-zinc-850 text-zinc-400 hover:text-zinc-200 p-1.5 rounded transition-all flex items-center justify-between group"
            >
              <span className="truncate pr-1">{qp.label}</span>
              <ChevronRight className="w-3 h-3 text-zinc-600 group-hover:text-cyan-400 flex-shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* Chat Input Field */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage(input);
        }}
        className="flex gap-2 flex-shrink-0 mt-auto"
      >
        <input
          type="text"
          placeholder="Preguntar sobre defectos SMT, YOLO o Grad-CAM..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 bg-zinc-950 text-xs text-zinc-200 px-3 py-2 rounded-lg border border-zinc-850 focus:outline-none focus:border-zinc-700 transition-colors"
        />
        <button
          type="submit"
          className="bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-2 rounded-lg transition-colors flex items-center justify-center border border-cyan-500 shadow-md shadow-cyan-950"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
