import React from 'react';
import { 
  Cpu, 
  Users, 
  ArrowRight, 
  GraduationCap, 
  Award, 
  Binary, 
  Layers, 
  ShieldCheck,
  CheckCircle2,
  Atom,
  Camera,
  Lightbulb,
  Workflow,
  Wrench,
  Github
} from 'lucide-react';

interface LandingPageProps {
  onStartSimulation: () => void;
  logsCount: number;
  yieldRate: number;
}

export function LandingPage({ onStartSimulation, logsCount, yieldRate }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col relative overflow-hidden font-sans select-none antialiased selection:bg-cyan-500 selection:text-black">
      {/* Dynamic Grid Background Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#18181b_1px,transparent_1px),linear-gradient(to_bottom,#18181b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_40%,#000_70%,transparent_100%)] pointer-events-none opacity-40" id="tech-grid-bg" />

      {/* Decorative Radial Glowing Accents */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-cyan-900/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-900/10 blur-[120px] pointer-events-none" />

      {/* Cyberpunk Top Header Accent Line */}
      <div className="h-1 w-full bg-gradient-to-r from-cyan-500 via-emerald-500 to-cyan-600 relative z-10" />

      {/* Content Container */}
      <div className="flex-1 max-w-6xl mx-auto w-full px-6 py-12 flex flex-col justify-between relative z-10">
        
        {/* Academic / Institutional Header */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-zinc-900 pb-8 text-center sm:text-left" id="academic-header">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 flex items-center justify-center text-cyan-400 shadow-lg shadow-black/40">
              <GraduationCap className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold font-mono tracking-wider text-zinc-400 uppercase">
                Universidad Nacional de San Cristóbal de Huamanga
              </h2>
              <p className="text-xs text-zinc-500 font-mono mt-0.5">
                Fundada en 1677 • Ayacucho, Perú
              </p>
            </div>
          </div>
          
          <div className="flex flex-col sm:items-end font-mono">
            <span className="text-[10px] font-bold text-cyan-500 uppercase bg-cyan-950/40 border border-cyan-900/40 px-3 py-1 rounded-full tracking-wider">
              CURSO: AUTOMATIZACIÓN DE PROCESOS
            </span>
            <span className="text-[10px] text-zinc-500 mt-1.5 font-bold">
              FACULTAD DE INGENIERÍA DE SISTEMAS
            </span>
          </div>
        </div>

        {/* Hero & Title Section */}
        <div className="my-auto py-12 flex flex-col lg:flex-row items-center gap-12" id="hero-panel">
          
          {/* Left Hero: Headline, Subheading, and Call-to-action */}
          <div className="flex-1 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-zinc-900/80 border border-zinc-800 rounded-full text-[10px] font-bold font-mono tracking-widest text-emerald-400 uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              Simulación de Procesos de Manufactura SMT
            </div>
            
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-[1.1] uppercase">
              Sistema de Inspección Visual <br className="hidden sm:inline" />
              de Placas <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">PCB</span> mediante IA
            </h1>
            
            <p className="text-zinc-400 text-sm sm:text-base max-w-xl leading-relaxed">
              Plataforma HMI de última generación para el control de calidad automatizado en líneas de ensamble superficial. Implementa detección en tiempo real con <strong>YOLOv8</strong> y explicabilidad espacial visual mediante mapas de activación de características <strong>Grad-CAM</strong>.
            </p>

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4" id="cta-buttons">
              <button
                onClick={onStartSimulation}
                className="group relative w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-cyan-500 to-emerald-500 text-black text-sm font-black font-mono tracking-widest uppercase rounded-xl transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] shadow-lg hover:shadow-[0_0_30px_rgba(6,182,212,0.3)] flex items-center justify-center gap-3 cursor-pointer"
              >
                IR A LA SIMULACIÓN
                <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1.5" />
              </button>

              <div className="flex items-center gap-6 px-4 py-2 bg-zinc-900/30 border border-zinc-900 rounded-xl text-xs text-zinc-500 font-mono">
                <div>
                  <span className="block text-[10px] text-zinc-600 font-bold uppercase">HISTORIAL</span>
                  <span className="text-zinc-300 font-bold">{logsCount} Placas</span>
                </div>
                <div className="w-px h-6 bg-zinc-800" />
                <div>
                  <span className="block text-[10px] text-zinc-600 font-bold uppercase">RENDIMIENTO</span>
                  <span className="text-emerald-400 font-bold">{yieldRate.toFixed(1)}% Yield</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Hero: High-Tech Graphical Card Preview */}
          <div className="w-full lg:w-[420px] bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl relative shadow-2xl shadow-black/80 backdrop-blur-sm group hover:border-zinc-700/60 transition-all duration-500" id="visual-preview-card">
            {/* Cyber Grid Lines */}
            <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-cyan-500/30 rounded-tr-xl" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-emerald-500/30 rounded-bl-xl" />

            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-500">
                <span className="flex items-center gap-1.5"><Cpu className="w-3.5 h-3.5 text-cyan-400" /> YOLO_v8_S_MOCK</span>
                <span className="text-cyan-400 font-bold bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-900/40">AOI_ONLINE</span>
              </div>
              
              {/* Visual simulated PCB with overlay scan */}
              <div className="aspect-[4/3] bg-zinc-950 rounded-xl border border-zinc-850 overflow-hidden relative flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-radial-gradient from-zinc-900 to-zinc-950" />
                
                {/* PCB Silhouette Vector Graphic */}
                <div className="w-32 h-24 bg-emerald-950/20 border-2 border-emerald-800/40 rounded-lg relative flex items-center justify-center">
                  <div className="absolute top-2 left-2 w-4 h-4 rounded bg-zinc-900 border border-zinc-800" />
                  <div className="absolute top-2 right-2 w-6 h-3 rounded bg-zinc-900 border border-zinc-800" />
                  <div className="absolute bottom-2 left-3 w-8 h-4 rounded bg-zinc-900 border border-zinc-800" />
                  
                  {/* Microchips with conductive tracks */}
                  <div className="w-10 h-10 bg-zinc-900 border border-zinc-850 rounded flex items-center justify-center shadow-md shadow-black">
                    <Cpu className="w-5 h-5 text-zinc-500" />
                  </div>
                  
                  {/* Glowing Track Lines */}
                  <div className="absolute right-6 bottom-4 w-10 h-0.5 bg-gradient-to-r from-cyan-500 to-transparent" />
                  <div className="absolute left-6 top-8 w-12 h-0.5 bg-gradient-to-r from-transparent to-emerald-500" />
                  
                  {/* Simulated YOLO Red bounding box defect */}
                  <div className="absolute bottom-2 right-2 w-8 h-6 border-2 border-rose-500 bg-rose-500/10 rounded animate-pulse">
                    <span className="absolute -top-3.5 left-0 text-[6px] font-bold font-mono text-white bg-rose-600 px-1 rounded uppercase">
                      SH 94.2%
                    </span>
                  </div>
                </div>

                {/* Laser scan line effect */}
                <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_10px_#22d3ee] animate-[bounce_2.5s_infinite_ease-in-out]" />
              </div>

              {/* Mini Indicators */}
              <div className="grid grid-cols-2 gap-3 text-center font-mono">
                <div className="bg-zinc-950/60 p-3 rounded-lg border border-zinc-850">
                  <span className="block text-[8px] text-zinc-500 font-bold uppercase">FILTRADO DE RUIDO</span>
                  <span className="text-[11px] font-bold text-zinc-300">ACTIVO (BILATERAL)</span>
                </div>
                <div className="bg-zinc-950/60 p-3 rounded-lg border border-zinc-850">
                  <span className="block text-[8px] text-zinc-500 font-bold uppercase">VELOCIDAD ESCANEO</span>
                  <span className="text-[11px] font-bold text-emerald-400">AJUSTABLE</span>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Industrial Implementation Components Section */}
        <div className="border-t border-zinc-900 pt-10 pb-4 space-y-6" id="industrial-implementation">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-xs font-bold font-mono tracking-wider text-cyan-400 uppercase flex items-center gap-2">
                <Wrench className="w-4 h-4 text-cyan-500" /> IMPLEMENTACIÓN EN LA INDUSTRIA SMT
              </h3>
              <p className="text-xs text-zinc-500 font-mono mt-1">
                Componentes de hardware reales sugeridos para desplegar esta solución en una línea de producción real.
              </p>
            </div>

            {/* GitHub Contact Link Button */}
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-zinc-500 font-mono font-bold uppercase">CONTACTO DEL PROYECTO:</span>
              <a 
                href="https://github.com/EmersonG123" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-850 text-xs font-mono font-bold text-zinc-300 hover:text-white rounded-lg border border-zinc-800 hover:border-zinc-750 transition-all shadow-md shadow-black/40"
              >
                <Github className="w-4 h-4 text-emerald-400" />
                <span>github.com/EmersonG123</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Component 1 */}
            <div className="bg-zinc-900/40 border border-zinc-900 hover:border-zinc-850 p-4 rounded-xl flex flex-col justify-between space-y-3 transition-all duration-300">
              <div className="space-y-2">
                <div className="p-2 w-9 h-9 bg-cyan-950/40 text-cyan-400 border border-cyan-900/40 rounded-lg flex items-center justify-center">
                  <Camera className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase font-mono tracking-tight">Cámara GigE Vision</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Sensor CMOS industrial (e.g. Basler o FLIR) para captura de frames de alta velocidad sincronizados mediante trigger por hardware (latencia &lt;1ms).
                </p>
              </div>
              <span className="text-[9px] font-mono font-bold text-cyan-500 uppercase bg-cyan-950/15 px-2 py-0.5 rounded border border-cyan-950/30 self-start">Captura</span>
            </div>

            {/* Component 2 */}
            <div className="bg-zinc-900/40 border border-zinc-900 hover:border-zinc-850 p-4 rounded-xl flex flex-col justify-between space-y-3 transition-all duration-300">
              <div className="space-y-2">
                <div className="p-2 w-9 h-9 bg-emerald-950/40 text-emerald-400 border border-emerald-900/40 rounded-lg flex items-center justify-center">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase font-mono tracking-tight">Luz LED Domo RGB</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Iluminador difuso multi-ángulo para eliminar reflejos especulares de las uniones de estaño y resaltar el relieve de los componentes integrados.
                </p>
              </div>
              <span className="text-[9px] font-mono font-bold text-emerald-500 uppercase bg-emerald-950/15 px-2 py-0.5 rounded border border-emerald-950/30 self-start">Iluminación</span>
            </div>

            {/* Component 3 */}
            <div className="bg-zinc-900/40 border border-zinc-900 hover:border-zinc-850 p-4 rounded-xl flex flex-col justify-between space-y-3 transition-all duration-300">
              <div className="space-y-2">
                <div className="p-2 w-9 h-9 bg-amber-950/40 text-amber-400 border border-amber-900/40 rounded-lg flex items-center justify-center">
                  <Workflow className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase font-mono tracking-tight">PLC & Automatización</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Controlador lógico programable (e.g. Siemens S7-1200) para control de cinta transportadora y sincronización con sensores de proximidad ópticos.
                </p>
              </div>
              <span className="text-[9px] font-mono font-bold text-amber-500 uppercase bg-amber-950/15 px-2 py-0.5 rounded border border-amber-950/30 self-start">Control</span>
            </div>

            {/* Component 4 */}
            <div className="bg-zinc-900/40 border border-zinc-900 hover:border-zinc-850 p-4 rounded-xl flex flex-col justify-between space-y-3 transition-all duration-300">
              <div className="space-y-2">
                <div className="p-2 w-9 h-9 bg-purple-950/40 text-purple-400 border border-purple-900/40 rounded-lg flex items-center justify-center">
                  <Cpu className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase font-mono tracking-tight">NVIDIA Jetson Edge</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Procesamiento local ultrarrápido con aceleración TensorRT para ejecutar inferencias YOLOv8 en milisegundos sin depender de la nube.
                </p>
              </div>
              <span className="text-[9px] font-mono font-bold text-purple-500 uppercase bg-purple-950/15 px-2 py-0.5 rounded border border-purple-950/30 self-start">Inferencia</span>
            </div>

            {/* Component 5 */}
            <div className="bg-zinc-900/40 border border-zinc-900 hover:border-zinc-850 p-4 rounded-xl flex flex-col justify-between space-y-3 transition-all duration-300">
              <div className="space-y-2">
                <div className="p-2 w-9 h-9 bg-rose-950/40 text-rose-400 border border-rose-900/40 rounded-lg flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase font-mono tracking-tight">Pistón Neumático</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Actuador de rechazo de aire comprimido o brazo clasificador electromecánico para desviar las placas defectuosas (NG) al canal de descarte.
                </p>
              </div>
              <span className="text-[9px] font-mono font-bold text-rose-500 uppercase bg-rose-950/15 px-2 py-0.5 rounded border border-rose-950/30 self-start">Rechazo</span>
            </div>
          </div>
        </div>

        {/* Academic Authors & Affiliations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 border-t border-zinc-900 pt-8 mt-auto" id="academic-credits">
          
          {/* Affiliation / Schools Card (4 cols) */}
          <div className="md:col-span-5 space-y-4">
            <h3 className="text-xs font-bold font-mono tracking-wider text-cyan-400 uppercase flex items-center gap-2">
              <Atom className="w-4 h-4 text-cyan-500" /> AFILIACIONES INSTITUCIONALES
            </h3>
            
            <div className="space-y-4 text-xs font-mono text-zinc-400">
              <div className="flex gap-2.5 items-start">
                <span className="text-cyan-400 font-bold bg-cyan-950/60 border border-cyan-900/40 rounded-md w-5 h-5 flex items-center justify-center text-[10px] flex-shrink-0">
                  1
                </span>
                <p className="leading-relaxed">
                  <strong className="text-zinc-200">School of Systems Engineering</strong>
                  <span className="block text-[11px] text-zinc-500">Universidad Nacional de San Cristóbal de Huamanga, Ayacucho 05000, Peru</span>
                </p>
              </div>

              <div className="flex gap-2.5 items-start">
                <span className="text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-900/40 rounded-md w-5 h-5 flex items-center justify-center text-[10px] flex-shrink-0">
                  2
                </span>
                <p className="leading-relaxed">
                  <strong className="text-zinc-200">Department of Mathematics and Physics</strong>
                  <span className="block text-[11px] text-zinc-500">Universidad Nacional de San Cristóbal de Huamanga, Ayacucho 05000, Peru</span>
                </p>
              </div>
            </div>
          </div>

          {/* Project Team Card (7 cols) */}
          <div className="md:col-span-7 space-y-4">
            <h3 className="text-xs font-bold font-mono tracking-wider text-emerald-400 uppercase flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-500" /> EQUIPO DE DESARROLLO E INVESTIGACIÓN
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Lead Instructor / Supervising Engineer */}
              <div className="sm:col-span-2 bg-zinc-900/40 border border-zinc-850 p-3 rounded-xl flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-950 text-emerald-400 border border-emerald-900/50 rounded-lg flex items-center justify-center">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block text-[11px] font-bold text-white uppercase font-mono">
                      Fiorella Luque-Mendieta <sup className="text-emerald-400">1,2</sup>
                    </span>
                    <span className="text-[9px] text-zinc-500 font-mono font-bold tracking-wider uppercase block mt-0.5">
                      Ingeniera a Cargo • Docente del Curso
                    </span>
                  </div>
                </div>
                <span className="text-[8px] font-bold font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded uppercase">
                  SUPERVISOR
                </span>
              </div>

              {/* Student Authors */}
              <div className="space-y-2 text-xs font-mono">
                <div className="flex items-center gap-2 text-zinc-300 bg-zinc-900/20 p-2 rounded border border-zinc-900/40">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                  <span>María L. Quispe-Ccahuana <sup className="text-cyan-400">1</sup></span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300 bg-zinc-900/20 p-2 rounded border border-zinc-900/40">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                  <span>Juan C. Quispe-Mendoza <sup className="text-cyan-400">1</sup></span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300 bg-zinc-900/20 p-2 rounded border border-zinc-900/40">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                  <span>Alex Vargas-Galvez <sup className="text-cyan-400">1</sup></span>
                </div>
              </div>

              <div className="space-y-2 text-xs font-mono">
                <div className="flex items-center gap-2 text-zinc-300 bg-zinc-900/20 p-2 rounded border border-zinc-900/40">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                  <span>Nayherly Vila-Cayo <sup className="text-cyan-400">1</sup></span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300 bg-zinc-900/20 p-2 rounded border border-zinc-900/40">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
                  <span>Emerson Navarro-Guillen <sup className="text-cyan-400">1</sup></span>
                </div>
                <div className="flex items-center gap-3 text-zinc-500 bg-zinc-900/10 p-2 rounded border border-zinc-900/20 justify-between">
                  <span className="text-[10px] uppercase font-bold text-zinc-600">Semestre Académico</span>
                  <span className="text-zinc-400 font-bold">2026-I</span>
                </div>
              </div>

            </div>
          </div>

        </div>

      </div>

      {/* Subtle bottom meta */}
      <div className="py-4 border-t border-zinc-900 bg-zinc-950 text-center text-[10px] font-mono text-zinc-600">
        AOI Visual Inspection Platform • UNSCH systems engineering &copy; {new Date().getFullYear()}
      </div>
    </div>
  );
}
