import React, { useEffect, useRef } from 'react';
import { PCB, PCBDefect, DEFECT_METADATA, DefectType } from '../types';

interface PCBCanvasProps {
  pcb: PCB;
  showDetections: boolean;
  showGradCam: boolean;
  gradCamAlpha: number; // 0.0 to 1.0
  selectedDefectId?: string | null;
  onSelectDefect?: (defect: PCBDefect) => void;
  width?: number;
  height?: number;
}

export const PCBCanvas: React.FC<PCBCanvasProps> = ({
  pcb,
  showDetections,
  showGradCam,
  gradCamAlpha,
  selectedDefectId,
  onSelectDefect,
  width = 600,
  height = 400,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Redraw canvas whenever props change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const seed = pcb.imageSeed || 42;
    const random = (s: number) => {
      const x = Math.sin(s) * 10000;
      return x - Math.floor(x);
    };

    // Helper: Draw overlays (Grad-CAM and YOLO bounding boxes)
    const drawOverlaysAndLabels = () => {
      // 7. Render Grad-CAM Heatmap Overlay
      if (showGradCam && pcb.defects.length > 0) {
        // Create offscreen canvas for Grad-CAM overlay
        const gradCanvas = document.createElement('canvas');
        gradCanvas.width = width;
        gradCanvas.height = height;
        const gctx = gradCanvas.getContext('2d');

        if (gctx) {
          // Base activation is a cool ambient blue (very low activation)
          gctx.fillStyle = 'rgba(23, 37, 84, 0.3)'; // Dark blue transparent
          gctx.fillRect(0, 0, width, height);

          pcb.defects.forEach((defect) => {
            const defX = (defect.x / 100) * width;
            const defY = (defect.y / 100) * height;
            const radius = Math.max(50, (defect.width / 100) * width * 3.5);

            // Draw hierarchical radial gradient for thermal heatmap
            const gradient = gctx.createRadialGradient(defX, defY, 2, defX, defY, radius);
            // Red core (Highest activation)
            gradient.addColorStop(0.0, 'rgba(239, 68, 68, 1)');
            // Orange shell
            gradient.addColorStop(0.2, 'rgba(249, 115, 22, 0.95)');
            // Yellow mid-tier
            gradient.addColorStop(0.4, 'rgba(234, 179, 8, 0.8)');
            // Green transitional band
            gradient.addColorStop(0.65, 'rgba(34, 197, 94, 0.45)');
            // Light cyan low-tier
            gradient.addColorStop(0.85, 'rgba(6, 182, 212, 0.15)');
            // Transparent edge
            gradient.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

            gctx.globalCompositeOperation = 'screen';
            gctx.fillStyle = gradient;
            gctx.beginPath();
            gctx.arc(defX, defY, radius, 0, Math.PI * 2);
            gctx.fill();
          });

          // Overlay heat map onto the main context with custom alpha blending
          ctx.save();
          ctx.globalAlpha = gradCamAlpha;
          ctx.drawImage(gradCanvas, 0, 0);
          ctx.restore();
        }
      } else if (showGradCam && pcb.defects.length === 0) {
        // If OK, draw a faint cool uniform green/blue activation meaning no features triggered defect classifier
        ctx.save();
        ctx.globalAlpha = gradCamAlpha * 0.3;
        ctx.fillStyle = '#0f766e'; // Teal hue
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // 8. Draw YOLO Detections Bounding Boxes & Labels
      if (showDetections) {
        pcb.defects.forEach((defect) => {
          const defX = (defect.x / 100) * width;
          const defY = (defect.y / 100) * height;
          const defW = (defect.width / 100) * width;
          const defH = (defect.height / 100) * height;

          const left = defX - defW / 2;
          const top = defY - defH / 2;

          const isSelected = selectedDefectId === defect.id;
          const meta = DEFECT_METADATA[defect.type];
          const color = meta ? meta.color : '#ef4444';

          // Glowing border for selected defect
          ctx.save();
          if (isSelected) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 12;
            ctx.lineWidth = 3.5;
          } else {
            ctx.lineWidth = 2;
          }

          ctx.strokeStyle = color;
          ctx.strokeRect(left, top, defW, defH);

          // Bounding box corner ticks for professional look
          ctx.lineWidth = 4;
          const tickLen = 8;
          // Top-left
          ctx.beginPath();
          ctx.moveTo(left, top + tickLen);
          ctx.lineTo(left, top);
          ctx.lineTo(left + tickLen, top);
          ctx.stroke();
          // Top-right
          ctx.beginPath();
          ctx.moveTo(left + defW, top + tickLen);
          ctx.lineTo(left + defW, top);
          ctx.lineTo(left + defW - tickLen, top);
          ctx.stroke();
          // Bottom-left
          ctx.beginPath();
          ctx.moveTo(left, top + defH - tickLen);
          ctx.lineTo(left, top + defH);
          ctx.lineTo(left + tickLen, top + defH);
          ctx.stroke();
          // Bottom-right
          ctx.beginPath();
          ctx.moveTo(left + defW, top + defH - tickLen);
          ctx.lineTo(left + defW, top + defH);
          ctx.lineTo(left + defW - tickLen, top + defH);
          ctx.stroke();

          ctx.restore();

          // Draw label tag above the box
          ctx.fillStyle = color;
          const labelText = `${defect.type} ${(defect.confidence * 100).toFixed(0)}%`;
          ctx.font = 'bold 11px monospace';
          const labelW = ctx.measureText(labelText).width + 8;
          const labelH = 16;

          ctx.fillRect(left, top - labelH, labelW, labelH);

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(labelText, left + 4, top - labelH + 3);
        });
      }
    };

    const drawProceduralBoard = () => {
      // Determine board colors based on PCB type
      let boardColor = '#14532d'; // Forest Green for MCU
      let traceColor = '#22c55e'; // Vibrant light green traces
      let groundFillColor = '#155e27';

      if (pcb.type === 'POWER_STAGE') {
        boardColor = '#1a202c'; // Dark slate black/gray
        traceColor = '#f59e0b'; // Amber copper traces
        groundFillColor = '#2d3748';
      } else if (pcb.type === 'RF_TRANSCEIVER') {
        boardColor = '#1e3a8a'; // Deep royal blue
        traceColor = '#3b82f6'; // Bright blue traces
        groundFillColor = '#172554';
      } else if (pcb.type === 'SENSOR_ARRAY') {
        boardColor = '#7c2d12'; // Terracotta/red-brown
        traceColor = '#f97316'; // Orange traces
        groundFillColor = '#9a3412';
      }

      // 1. Draw Substrate (Base board with a nice radial ring-light vignette gradient)
      const radialBoard = ctx.createRadialGradient(width / 2, height / 2, width / 4, width / 2, height / 2, width * 0.75);
      radialBoard.addColorStop(0, groundFillColor);
      radialBoard.addColorStop(1, boardColor);
      ctx.fillStyle = radialBoard;
      ctx.fillRect(0, 0, width, height);

      // Gold border edge line around substrate margin
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(5, 5, width - 10, height - 10);

      // Inner substrate border line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.strokeRect(8, 8, width - 16, height - 16);

      // 1b. Fiberglass Weave Micro-Pattern (to simulate FR-4 texture)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
      ctx.lineWidth = 0.5;
      for (let x = 0; x < width; x += 4) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 4) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 2. Draw Copper Tracks/Traces with a Stunning 3D Embossed Bevel Effect
      // Seed-based procedural tracks
      const numTraces = 18;
      for (let i = 0; i < numTraces; i++) {
        const s = seed + i * 22;
        const startX = Math.floor(random(s) * (width - 120)) + 60;
        const startY = Math.floor(random(s + 1) * (height - 120)) + 60;
        const segments = 2 + Math.floor(random(s + 2) * 4);

        let curX = startX;
        let curY = startY;

        // Trace points collector for drawing layers
        const points: {x: number, y: number}[] = [{ x: curX, y: curY }];

        for (let j = 0; j < segments; j++) {
          const dir = random(s + 3 + j);
          const len = 35 + Math.floor(random(s + 4 + j) * 75);

          // Check if there is an Open Circuit (OP) defect at this location
          const hasOPInPath = pcb.defects.some((def) => {
            if (def.type !== 'OP') return false;
            const defX = (def.x / 100) * width;
            const defY = (def.y / 100) * height;
            const dist = Math.hypot(curX - defX, curY - defY);
            return dist < 45;
          });

          if (dir < 0.25) {
            curX += len;
          } else if (dir < 0.5) {
            curY += len;
          } else if (dir < 0.75) {
            curX -= len;
          } else {
            curY -= len;
          }

          // Clamp to board bounds
          curX = Math.max(35, Math.min(width - 35, curX));
          curY = Math.max(35, Math.min(height - 35, curY));

          if (hasOPInPath) {
            // Crack point: push points but add a break
            points.push({ x: curX - 5, y: curY - 5 });
            points.push({ x: NaN, y: NaN }); // Represent split
            points.push({ x: curX + 5, y: curY + 5 });
          } else {
            points.push({ x: curX, y: curY });
          }
        }

        // --- Render Trace Layer 1: Embossed Shadow (Dark, Offset Right-Down) ---
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        let firstShadow = true;
        points.forEach((p) => {
          if (isNaN(p.x)) {
            ctx.stroke();
            firstShadow = true;
          } else if (firstShadow) {
            ctx.beginPath();
            ctx.moveTo(p.x + 1.5, p.y + 1.5);
            firstShadow = false;
          } else {
            ctx.lineTo(p.x + 1.5, p.y + 1.5);
          }
        });
        ctx.stroke();
        ctx.restore();

        // --- Render Trace Layer 2: Main Copper Trace (Bright color) ---
        ctx.save();
        ctx.strokeStyle = traceColor;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        let firstTrace = true;
        points.forEach((p) => {
          if (isNaN(p.x)) {
            ctx.stroke();
            firstTrace = true;
          } else if (firstTrace) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            firstTrace = false;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        });
        ctx.stroke();
        ctx.restore();

        // --- Render Trace Layer 3: Highlight Trace (Shine, Offset Left-Up) ---
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 0.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        let firstHighlight = true;
        points.forEach((p) => {
          if (isNaN(p.x)) {
            ctx.stroke();
            firstHighlight = true;
          } else if (firstHighlight) {
            ctx.beginPath();
            ctx.moveTo(p.x - 0.6, p.y - 0.6);
            firstHighlight = false;
          } else {
            ctx.lineTo(p.x - 0.6, p.y - 0.6);
          }
        });
        ctx.stroke();
        ctx.restore();
      }

      // 3. Draw Solder Pads and Vias
      for (let i = 0; i < 30; i++) {
        const s = seed + 400 + i * 9;
        const px = Math.floor(random(s) * (width - 70)) + 35;
        const py = Math.floor(random(s + 1) * (height - 70)) + 35;

        ctx.save();

        // Solder-mask ring clearance
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();

        // Gold plated collar pad ring
        ctx.fillStyle = '#d97706'; // copper gold
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fill();

        // Shiny silver lead tin center pad
        const tinGrad = ctx.createRadialGradient(px - 1, py - 1, 0.5, px, py, 3.5);
        tinGrad.addColorStop(0, '#f8fafc');
        tinGrad.addColorStop(0.7, '#cbd5e1');
        tinGrad.addColorStop(1, '#64748b');
        ctx.fillStyle = tinGrad;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Drill micro-hole center depth
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(px, py, 1.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // 4. Draw Hardware Helper draw functions (Screw holes, oscillators, capacitors, coils, edge fingers, barcodes)
      const drawScrewHole = (hx: number, hy: number) => {
        ctx.save();
        // Solder stop ring
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(hx, hy, 16, 0, Math.PI * 2);
        ctx.fill();

        // Gold plated mount pad ring
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(hx, hy, 13, 0, Math.PI * 2);
        ctx.fill();

        // Solder stitched vias around pad (gives premium authentic look)
        ctx.fillStyle = '#cbd5e1';
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
          const vx = hx + Math.cos(angle) * 10;
          const vy = hy + Math.sin(angle) * 10;
          ctx.beginPath();
          ctx.arc(vx, vy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Inner drill hole (black)
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
        ctx.fill();

        // Steel Hex/Screw Head (3D beveled)
        const screwGrad = ctx.createLinearGradient(hx - 5.5, hy - 5.5, hx + 5.5, hy + 5.5);
        screwGrad.addColorStop(0, '#f8fafc');
        screwGrad.addColorStop(0.4, '#94a3b8');
        screwGrad.addColorStop(0.8, '#475569');
        screwGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = screwGrad;
        ctx.beginPath();
        ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // Screw center slot cross pattern
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hx - 3.5, hy - 3.5);
        ctx.lineTo(hx + 3.5, hy + 3.5);
        ctx.moveTo(hx + 3.5, hy - 3.5);
        ctx.lineTo(hx - 3.5, hy + 3.5);
        ctx.stroke();

        ctx.restore();
      };

      const drawBarcodeSticker = (sx: number, sy: number) => {
        ctx.save();
        // Paper Sticker Background
        ctx.fillStyle = '#fbfbfb';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(sx, sy, 78, 28, 2);
        } else {
          ctx.rect(sx, sy, 78, 28);
        }
        ctx.fill();
        ctx.shadowColor = 'transparent'; // Reset

        // Border outline
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(sx, sy, 78, 28);

        // Barcode stripes
        ctx.fillStyle = '#1c1917';
        let lineX = sx + 5;
        const stickerSeed = seed % 100;
        for (let b = 0; b < 22; b++) {
          const w = ((b * 3 + stickerSeed) % 4 === 0) ? 3 : (((b * 7 + stickerSeed) % 3 === 0) ? 1.2 : 1.8);
          ctx.fillRect(lineX, sy + 3, w, 15);
          lineX += w + 1;
          if (lineX > sx + 72) break;
        }

        // Print Text label
        ctx.fillStyle = '#44403c';
        ctx.font = 'bold 6.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`SN-AOI-A${(seed * 3) % 900 + 100}_REV1`, sx + 39, sy + 24);
        ctx.restore();
      };

      const drawPowerInductor = (cx: number, cy: number, size: number, label: string) => {
        ctx.save();
        ctx.translate(cx, cy);

        // Under-component drop shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2.5;

        // Metal soldering end terminals (silver-tin)
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-size / 2 - 2, -size / 2 + 2, 2, size - 4);
        ctx.fillRect(size / 2, -size / 2 + 2, 2, size - 4);

        // Inductor Core body (charcoal/dark-gray gradient)
        const indGrad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
        indGrad.addColorStop(0, '#3f3f46');
        indGrad.addColorStop(0.3, '#18181b');
        indGrad.addColorStop(1, '#09090b');
        ctx.fillStyle = indGrad;
        
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-size / 2, -size / 2, size, size, 2);
        } else {
          ctx.rect(-size / 2, -size / 2, size, size);
        }
        ctx.fill();
        ctx.shadowColor = 'transparent'; // Reset

        // Solder lead fillets joints on board pads
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        // Left fillet
        ctx.beginPath();
        ctx.moveTo(-size/2 - 4, -size/2 + 2);
        ctx.lineTo(-size/2, -size/2);
        ctx.lineTo(-size/2, size/2);
        ctx.lineTo(-size/2 - 4, size/2 - 2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Right fillet
        ctx.beginPath();
        ctx.moveTo(size/2 + 4, -size/2 + 2);
        ctx.lineTo(size/2, -size/2);
        ctx.lineTo(size/2, size/2);
        ctx.lineTo(size/2 + 4, size/2 - 2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Inner circular ferrite winding cavity
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.35, 0, Math.PI * 2);
        ctx.fill();

        // Copper wind wire coils inside the cavity
        ctx.strokeStyle = '#b45309'; // Copper wire color
        ctx.lineWidth = 1.8;
        for (let r = size * 0.14; r < size * 0.33; r += 2.5) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Component silkscreen label
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.font = '7px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, -size * 0.65);
        ctx.restore();
      };

      const drawElectrolyticCap = (cx: number, cy: number, radius: number, label: string) => {
        ctx.save();
        ctx.translate(cx, cy);

        // drop shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 4;

        // base board circle
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent'; // Reset

        // Brushed aluminum body can cylinder (realistic radial specular highlight)
        const capGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
        capGrad.addColorStop(0, '#272525');
        capGrad.addColorStop(0.3, '#57534e');
        capGrad.addColorStop(0.5, '#e7e5e4'); // bright light sheen reflecting
        capGrad.addColorStop(0.7, '#44403c');
        capGrad.addColorStop(1, '#1c1917');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.arc(0, 0, radius - 1, 0, Math.PI * 2);
        ctx.fill();

        // Aluminum top pressure relief vent slot emboss (the physical cross)
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.4, 0);
        ctx.lineTo(radius * 0.4, 0);
        ctx.moveTo(0, -radius * 0.4);
        ctx.lineTo(0, radius * 0.4);
        ctx.stroke();

        // Specular light sweep white highlight
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, radius - 3, -Math.PI * 0.8, -Math.PI * 0.3);
        ctx.stroke();

        // White-to-gray negative polarity mark block wedge
        ctx.fillStyle = '#d6d3d1';
        ctx.beginPath();
        ctx.arc(0, 0, radius - 1.2, -Math.PI / 4, Math.PI / 4);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        // Minus symbol indicator in the polar strip
        ctx.fillStyle = '#1c1917';
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('-', radius * 0.6, 0);

        // Silkscreen text
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '7px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, radius + 8);

        ctx.restore();
      };

      const drawCrystalOscillator = (cx: number, cy: number, angle: number, label: string) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        const w = 26;
        const h = 13;

        // shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2.5;

        // Solder lead pads
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-w/2 - 2.5, -h/2 + 2, 2.5, h - 4);
        ctx.fillRect(w/2, -h/2 + 2, 2.5, h - 4);

        // Shiny metal package body can (beveled silver)
        const metGrad = ctx.createLinearGradient(-w/2, -h/2, w/2, h/2);
        metGrad.addColorStop(0, '#f8fafc');
        metGrad.addColorStop(0.3, '#cbd5e1');
        metGrad.addColorStop(0.5, '#ffffff'); // glare
        metGrad.addColorStop(0.7, '#94a3b8');
        metGrad.addColorStop(1, '#475569');
        ctx.fillStyle = metGrad;

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-w/2, -h/2, w, h, 2.5);
        } else {
          ctx.rect(-w/2, -h/2, w, h);
        }
        ctx.fill();
        ctx.stroke();
        ctx.shadowColor = 'transparent'; // Reset

        // Laser-etched text
        ctx.fillStyle = '#475569';
        ctx.font = '6px Courier New';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('16.000M', 0, -2);
        ctx.fillText('HZ-K26', 0, 3.5);

        // Silkscreen outline around component
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-w/2 - 4, -h/2 - 3, w + 8, h + 6, 3);
        } else {
          ctx.rect(-w/2 - 4, -h/2 - 3, w + 8, h + 6);
        }
        ctx.stroke();

        // label text
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = '6.5px sans-serif';
        ctx.fillText(label, -w/2 - 9, 2);

        ctx.restore();
      };

      const drawEdgeConnector = () => {
        ctx.save();
        // PCI Edge connector fingers layout on the left side of the card
        const count = 15;
        const padW = 4;
        const padH = 32;
        const space = 2.5;
        const offsetLeft = 0;
        const startY = height * 0.3;

        // Dark brown/copper substrate base underlay
        ctx.fillStyle = '#92400e';
        ctx.fillRect(offsetLeft, startY - 6, 20, count * (padW + space) + 12);

        for (let f = 0; f < count; f++) {
          const fy = startY + f * (padW + space);

          // Finger drop shadow
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(offsetLeft + 1, fy + 1.2, 13, padW);

          // Specular gold finger gradient
          const gold = ctx.createLinearGradient(offsetLeft, fy, offsetLeft + 14, fy + padW);
          gold.addColorStop(0, '#fbbf24');
          gold.addColorStop(0.3, '#f59e0b');
          gold.addColorStop(0.65, '#fbbf24'); // shiny center
          gold.addColorStop(1, '#b45309');
          ctx.fillStyle = gold;
          ctx.fillRect(offsetLeft, fy, 14, padW);

          // Gold traces connecting fingers to board logic
          ctx.fillStyle = '#d97706';
          ctx.beginPath();
          ctx.arc(offsetLeft + 15, fy + padW / 2, 1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      // Draw Gold edge connectors
      drawEdgeConnector();

      // Draw 4 corner steel screw holes
      drawScrewHole(25, 25);
      drawScrewHole(width - 25, 25);
      drawScrewHole(25, height - 25);
      drawScrewHole(width - 25, height - 25);

      // Draw barcode sticker in the lower-right corner
      drawBarcodeSticker(width - 108, height - 44);

      // Draw 3D complex inductors
      drawPowerInductor(width * 0.44, height * 0.76, 26, 'L1_BUCK');
      drawPowerInductor(width * 0.81, height * 0.44, 22, 'L2_FILTER');

      // Draw 3D radial electrolytic capacitors
      drawElectrolyticCap(width * 0.14, height * 0.18, 15, 'EC1');
      drawElectrolyticCap(width * 0.60, height * 0.22, 13, 'EC2');

      // Draw crystal oscillators
      drawCrystalOscillator(width * 0.36, height * 0.48, Math.PI / 6, 'XTAL1');


      // 4b. Draw ICs (Integrated Circuits Chips) with Premium 3D Bevels & Pin markings
      const drawIC = (cx: number, cy: number, pins: number, angle: number, label: string) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        const icW = 42;
        const icH = pins * 6.5 + 10;

        // Pins (metallic legs) with shadow and highlights
        for (let p = 0; p < pins / 2; p++) {
          const pinY = -icH / 2 + 9 + p * 13;

          // Leg drop shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
          ctx.fillRect(-icW / 2 - 7, pinY - 1, 14 + icW, 3.5);

          // Metallic pins lead leads (drawn in layers)
          ctx.fillStyle = '#64748b'; // base steel
          ctx.fillRect(-icW / 2 - 6, pinY - 1.5, 6, 3); // Left leg
          ctx.fillRect(icW / 2, pinY - 1.5, 6, 3); // Right leg

          // Shinier silver top highlight
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(-icW / 2 - 5, pinY - 0.7, 5, 1.4);
          ctx.fillRect(icW / 2, pinY - 0.7, 5, 1.4);

          // Solder joint pad fillet on board ends
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(-icW/2 - 6, pinY, 2, 0, Math.PI*2);
          ctx.arc(icW/2 + 6, pinY, 2, 0, Math.PI*2);
          ctx.fill();
        }

        // IC Body Shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3.5;

        // IC Body (textured matte charcoal black bevel)
        const icGrad = ctx.createLinearGradient(-icW / 2, -icH / 2, icW / 2, icH / 2);
        icGrad.addColorStop(0, '#2d2d30'); // lighter top-left corner
        icGrad.addColorStop(0.4, '#18181b');
        icGrad.addColorStop(1, '#09090b'); // darker bottom-right
        ctx.fillStyle = icGrad;

        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-icW / 2, -icH / 2, icW, icH, 2);
        } else {
          ctx.rect(-icW / 2, -icH / 2, icW, icH);
        }
        ctx.fill();
        ctx.shadowColor = 'transparent'; // Reset

        // Bevel border line on chip package top edges
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-icW / 2 + 1, -icH / 2 + 1, icW - 2, icH - 2);

        // Circle Mold Cavity / Notch Indicator
        ctx.fillStyle = '#0f0f12';
        ctx.beginPath();
        ctx.arc(0, -icH / 2 + 1.5, 4.5, 0, Math.PI);
        ctx.fill();

        // Pin 1 dot indentation (dimple)
        ctx.fillStyle = '#2d3139';
        ctx.beginPath();
        ctx.arc(-icW / 2 + 5, -icH / 2 + 5.5, 2, 0, Math.PI * 2);
        ctx.fill();
        // Dot highlight circle
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(-icW / 2 + 5, -icH / 2 + 5.5, 2, 0, Math.PI * 2);
        ctx.stroke();

        // Ultra-realistic laser etching text markings (white/gray matte ink)
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 7.5px Courier New';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, -4);

        ctx.fillStyle = '#71717a';
        ctx.font = '6px monospace';
        ctx.fillText('ARM-C4-A7', 0, 4);
        ctx.fillText(`SN2026-${pins}P`, 0, 11);

        ctx.restore();
      };

      const drawSMD = (cx: number, cy: number, type: 'R' | 'C' | 'LED', label: string, color = '#64748b', codeStr = '1002') => {
        ctx.save();
        ctx.translate(cx, cy);

        const w = type === 'R' ? 15 : 11;
        const h = 7.5;

        // Solder land pads on board
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-w / 2 - 3, -h / 2, 2, h);
        ctx.fillRect(w / 2 + 1, -h / 2, 2, h);

        // Component drop shadow
        ctx.shadowColor = 'rgba(0,0,0,0.3)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1.5;

        // Silver metallic end electrodes caps
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-w / 2 - 2, -h / 2, w + 4, h);
        ctx.shadowColor = 'transparent'; // Reset

        // Shiny solder fillet slopes on both pads
        const filletGradLeft = ctx.createLinearGradient(-w/2 - 3.5, 0, -w/2, 0);
        filletGradLeft.addColorStop(0, '#94a3b8');
        filletGradLeft.addColorStop(1, '#e2e8f0');
        ctx.fillStyle = filletGradLeft;
        ctx.beginPath();
        ctx.moveTo(-w/2 - 3.5, -h/2 + 0.5);
        ctx.lineTo(-w/2, -h/2);
        ctx.lineTo(-w/2, h/2);
        ctx.lineTo(-w/2 - 3.5, h/2 - 0.5);
        ctx.closePath();
        ctx.fill();

        const filletGradRight = ctx.createLinearGradient(w/2, 0, w/2 + 3.5, 0);
        filletGradRight.addColorStop(0, '#e2e8f0');
        filletGradRight.addColorStop(1, '#94a3b8');
        ctx.fillStyle = filletGradRight;
        ctx.beginPath();
        ctx.moveTo(w/2 + 3.5, -h/2 + 0.5);
        ctx.lineTo(w/2, -h/2);
        ctx.lineTo(w/2, h/2);
        ctx.lineTo(w/2 + 3.5, h/2 - 0.5);
        ctx.closePath();
        ctx.fill();

        // Ceramic core body (resistor is black/charcoal, capacitor is clay brown/beige)
        ctx.fillStyle = color;
        ctx.fillRect(-w / 2, -h / 2, w, h);

        // 3D bevel specular line
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(-w / 2, -h / 2, w, 1);

        // Component values and details
        if (type === 'R') {
          // Resistor value laser printed
          ctx.fillStyle = '#d6d3d1';
          ctx.font = 'bold 5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(codeStr, 0, 0);
        } else if (type === 'C') {
          // Ceramic capacitor polarization or color stripe
          ctx.fillStyle = 'rgba(0,0,0,0.15)';
          ctx.fillRect(-w/6, -h/2, w/3, h);
        } else if (type === 'LED') {
          // Glowing translucent LED epoxy lens
          const ledGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, w/2);
          ledGrad.addColorStop(0, '#ffffff'); // bright light source emitter
          ledGrad.addColorStop(0.3, color === '#22c55e' ? '#4ade80' : '#f87171');
          ledGrad.addColorStop(1, color); // deep red or green epoxy body
          ctx.fillStyle = ledGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Component Label in clean white silkscreen
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '6.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, -h/2 - 3);

        ctx.restore();
      };

      // Draw procedural integrated circuits
      drawIC(width * 0.28, height * 0.32, 14, 0, 'U1-MCU_M4');
      drawIC(width * 0.74, height * 0.64, 10, Math.PI / 2, 'U2-DAC_AO');
      drawIC(width * 0.48, height * 0.49, 16, Math.PI / 4, 'U3-FPGA_X9');

      // Draw SMD resistors, capacitors, LEDs
      drawSMD(width * 0.15, height * 0.58, 'R', 'R1', '#18181b', '1002');
      drawSMD(width * 0.15, height * 0.68, 'R', 'R2', '#18181b', '4701');
      drawSMD(width * 0.15, height * 0.78, 'R', 'R3', '#18181b', '2200');

      drawSMD(width * 0.85, height * 0.16, 'C', 'C1', '#b45309');
      drawSMD(width * 0.85, height * 0.30, 'C', 'C2', '#b45309');
      drawSMD(width * 0.85, height * 0.80, 'C', 'C3', '#b45309');

      // Draw LEDs (D1 - green, D2 - red power indicator)
      drawSMD(width * 0.50, height * 0.16, 'LED', 'D1', '#22c55e');
      drawSMD(width * 0.36, height * 0.16, 'LED', 'D2', '#ef4444');

      // 5. Draw Silkscreen text (industrial alignment crosses, brandings, and warnings)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.font = 'bold 9px Courier New';
      ctx.textAlign = 'left';
      ctx.fillText('AUTOMATIZACION DE PROCESOS UNSCH', 25, height - 20);
      ctx.fillText('PCB INSPECT PRO v3.2', width - 175, 25);
      ctx.fillText('REV-B 2026', 25, 25);

      // Draw fiducial alignment marks (used by SMT pick and place machines)
      const drawFiducial = (fx: number, fy: number) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(fx, fy, 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#fbbf24'; // gold dot
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawFiducial(width * 0.08, height * 0.35);
      drawFiducial(width * 0.92, height * 0.75);

      // 6. Draw Injected Defects Visuals
      pcb.defects.forEach((defect) => {
        const defX = (defect.x / 100) * width;
        const defY = (defect.y / 100) * height;
        const defW = (defect.width / 100) * width;
        const defH = (defect.height / 100) * height;

        ctx.save();

        switch (defect.type) {
          case 'SH': // Short Circuit: solder bridge
            ctx.fillStyle = '#94a3b8'; // Lead solder gray
            ctx.shadowColor = '#64748b';
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.ellipse(defX, defY, defW / 1.8, defH / 3, Math.PI / 6, 0, Math.PI * 2);
            ctx.fill();
            // Add shiny tin specular gloss highlights
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(defX - 2.5, defY - 1.5, 2, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'SP': // Spurious Copper: weird irregular blob
            ctx.fillStyle = '#b45309'; // Copper color
            ctx.beginPath();
            ctx.moveTo(defX, defY);
            ctx.bezierCurveTo(defX - 12, defY + 6, defX - 6, defY + 14, defX + 6, defY + 9);
            ctx.bezierCurveTo(defX + 14, defY + 6, defX + 9, defY - 6, defX, defY);
            ctx.closePath();
            ctx.fill();
            break;

          case 'SC': // Spurious Conductive: metallic splash
            ctx.fillStyle = '#cbd5e1';
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(defX, defY, defW / 2.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            break;

          case 'OP': // Open Circuit: represented by a hairline crack & charred track
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(defX - 9, defY - 4.5);
            ctx.lineTo(defX + 9, defY + 4.5);
            ctx.moveTo(defX - 4.5, defY + 9);
            ctx.lineTo(defX + 4.5, defY - 9);
            ctx.stroke();
            // Dark charring soot around fracture
            const charGrad = ctx.createRadialGradient(defX, defY, 1, defX, defY, 6);
            charGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
            charGrad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = charGrad;
            ctx.beginPath();
            ctx.arc(defX, defY, 6, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'MB': // Mouse Bite: chunk bitten off from a simulated track
            ctx.fillStyle = boardColor;
            ctx.beginPath();
            ctx.arc(defX, defY, defW / 1.8, 0, Math.PI * 2);
            ctx.fill();
            // Faint copper edge around bite
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(defX, defY, defW / 1.8, 0, Math.PI * 2);
            ctx.stroke();
            break;

          case 'HB': // Hole Breakout: drill is totally off from copper pad
            ctx.fillStyle = '#b45309';
            ctx.beginPath();
            ctx.arc(defX, defY, 8.5, 0, Math.PI * 2);
            ctx.fill();
            // Misaligned hole (way off center)
            ctx.fillStyle = '#020617';
            ctx.beginPath();
            ctx.arc(defX + 5.5, defY + 4.5, 4.5, 0, Math.PI * 2);
            ctx.fill();
            break;

          case 'CS': // Copper Sink: dark depression on copper
            ctx.fillStyle = '#78350f'; // Dark amber
            ctx.beginPath();
            ctx.arc(defX, defY, defW / 1.8, 0, Math.PI * 2);
            ctx.fill();
            // Concentric circles representing depression
            ctx.strokeStyle = 'rgba(0,0,0,0.35)';
            ctx.beginPath();
            ctx.arc(defX, defY, defW / 2.5, 0, Math.PI * 2);
            ctx.stroke();
            break;

          case 'CFO': // Conductive Foreign Object: hair, staple or wire shaving
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(defX - 14, defY + 6);
            ctx.quadraticCurveTo(defX, defY - 14, defX + 14, defY + 4);
            ctx.stroke();
            break;

          case 'BMFO': // Missing Foreign Object: empty silk outline without component
            ctx.strokeStyle = 'rgba(255,255,255,0.7)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([3, 2]);
            ctx.strokeRect(defX - 13, defY - 9, 26, 18);
            ctx.setLineDash([]);
            // Draw "MISSING" text
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.font = 'bold 6.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('MISSING', defX, defY + 2);
            break;
        }

        ctx.restore();
      });
    };

    const drawCameraHUD = () => {
      ctx.save();

      // 1. Faint scanlines (micro horizontal lines for real CCD display feel)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.lineWidth = 0.5;
      for (let y = 0; y < height; y += 4) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 2. Corner Bracket Guides (AOI Camera Frame)
      ctx.strokeStyle = '#22d3ee'; // Neon Cyan
      ctx.lineWidth = 2;
      const bLen = 22;
      const pad = 12;

      // Top-Left
      ctx.beginPath();
      ctx.moveTo(pad + bLen, pad);
      ctx.lineTo(pad, pad);
      ctx.lineTo(pad, pad + bLen);
      ctx.stroke();

      // Top-Right
      ctx.beginPath();
      ctx.moveTo(width - pad - bLen, pad);
      ctx.lineTo(width - pad, pad);
      ctx.lineTo(width - pad, pad + bLen);
      ctx.stroke();

      // Bottom-Left
      ctx.beginPath();
      ctx.moveTo(pad + bLen, height - pad);
      ctx.lineTo(pad, height - pad);
      ctx.lineTo(pad, height - pad - bLen);
      ctx.stroke();

      // Bottom-Right
      ctx.beginPath();
      ctx.moveTo(width - pad - bLen, height - pad);
      ctx.lineTo(width - pad, height - pad);
      ctx.lineTo(width - pad, height - pad - bLen);
      ctx.stroke();

      // 3. Center Target Reticle/Crosshair
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.4)'; // Semi-transparent cyan
      ctx.lineWidth = 1;
      // Outer reticle circle
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 28, 0, Math.PI * 2);
      ctx.stroke();
      // Inner reticle dot
      ctx.fillStyle = 'rgba(244, 63, 94, 0.65)'; // Rose dot
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 2, 0, Math.PI * 2);
      ctx.fill();

      // Reticle hair lines
      ctx.beginPath();
      ctx.moveTo(width / 2 - 42, height / 2);
      ctx.lineTo(width / 2 - 12, height / 2);
      ctx.moveTo(width / 2 + 12, height / 2);
      ctx.lineTo(width / 2 + 42, height / 2);
      ctx.moveTo(width / 2, height / 2 - 42);
      ctx.lineTo(width / 2, height / 2 - 12);
      ctx.moveTo(width / 2, height / 2 + 12);
      ctx.lineTo(width / 2, height / 2 + 42);
      ctx.stroke();

      // 4. Subtle Vignette Effect (lens shade)
      const vignette = ctx.createRadialGradient(
        width / 2, height / 2, width / 3,
        width / 2, height / 2, width * 0.74
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      // 5. Diagonal light shine sweep (lens glare)
      const shine = ctx.createLinearGradient(0, 0, width, height);
      shine.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
      shine.addColorStop(0.35, 'rgba(255, 255, 255, 0.0)');
      shine.addColorStop(0.40, 'rgba(255, 255, 255, 0.045)');
      shine.addColorStop(0.42, 'rgba(255, 255, 255, 0.065)');
      shine.addColorStop(0.44, 'rgba(255, 255, 255, 0.015)');
      shine.addColorStop(0.46, 'rgba(255, 255, 255, 0.0)');
      shine.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = shine;
      ctx.fillRect(0, 0, width, height);

      // 6. Camera HUD digital text readings (Industrial cybernetic overlay)
      ctx.fillStyle = 'rgba(34, 211, 238, 0.8)'; // Cyan text
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      // Top-Left corner HUD info
      ctx.fillText(`● CAM INSP-01 [OK_LINE]`, pad + 6, pad + 6);
      ctx.fillStyle = 'rgba(156, 163, 175, 0.7)'; // Gray label
      ctx.font = '8px monospace';
      ctx.fillText(`MOD: AOI-ULTRA_V3 | MODE: YOLOv8`, pad + 6, pad + 18);

      // Top-Right corner HUD info
      ctx.fillStyle = 'rgba(34, 211, 238, 0.8)';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`RESOLUTION: 4K UHD`, width - pad - 6, pad + 6);
      ctx.fillStyle = 'rgba(156, 163, 175, 0.7)';
      ctx.font = '8px monospace';
      ctx.fillText(`ZOOM: 1.50X | FOCUS: AUTO [99.2%]`, width - pad - 6, pad + 18);

      // Bottom-Left HUD info
      ctx.fillStyle = 'rgba(251, 146, 60, 0.8)'; // Orange tint for position/serial
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`REF_ID: ${pcb.serialNumber}`, pad + 6, height - pad - 18);
      ctx.fillStyle = 'rgba(156, 163, 175, 0.7)';
      ctx.font = '8px monospace';
      ctx.fillText(`STATION: SMT_CONVEYOR_BELT_P50`, pad + 6, height - pad - 6);

      // Bottom-Right HUD info
      ctx.fillStyle = 'rgba(16, 185, 129, 0.8)'; // Green tint
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`TEMP: 34.6°C | GRID: 1.0mm`, width - pad - 6, height - pad - 18);
      ctx.fillStyle = 'rgba(156, 163, 175, 0.7)';
      ctx.font = '8px monospace';
      ctx.fillText(`STATUS: ONLINE_ACTIVE | SHUTTER: 1/250s`, width - pad - 6, height - pad - 6);

      ctx.restore();
    };

    if (pcb.customImageUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        drawOverlaysAndLabels();
        drawCameraHUD();
      };
      img.src = pcb.customImageUrl;
    } else {
      ctx.clearRect(0, 0, width, height);
      drawProceduralBoard();
      drawOverlaysAndLabels();
      drawCameraHUD();
    }
  }, [pcb, showDetections, showGradCam, gradCamAlpha, selectedDefectId, width, height]);

  // Click detection to select defects manually on the canvas
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSelectDefect) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * width;
    const clickY = ((e.clientY - rect.top) / rect.height) * height;

    // Find if click hit any bounding box
    let clickedDefect: PCBDefect | null = null;
    let minDistance = Infinity;

    pcb.defects.forEach((defect) => {
      const defX = (defect.x / 100) * width;
      const defY = (defect.y / 100) * height;
      const defW = (defect.width / 100) * width;
      const defH = (defect.height / 100) * height;

      const left = defX - defW / 2;
      const right = defX + defW / 2;
      const top = defY - defH / 2;
      const bottom = defY + defH / 2;

      // Check click inside bbox padding slightly for touch/mouse accuracy
      if (
        clickX >= left - 8 &&
        clickX <= right + 8 &&
        clickY >= top - 8 &&
        clickY <= bottom + 8
      ) {
        const dist = Math.hypot(clickX - defX, clickY - defY);
        if (dist < minDistance) {
          minDistance = dist;
          clickedDefect = defect;
        }
      }
    });

    if (clickedDefect) {
      onSelectDefect(clickedDefect);
    }
  };

  return (
    <div className="relative border border-zinc-800 rounded-lg overflow-hidden bg-zinc-950 flex items-center justify-center">
      <canvas
        id="pcb-inspection-stage"
        ref={canvasRef}
        width={width}
        height={height}
        className="block cursor-crosshair max-w-full h-auto aspect-[8/5]"
        onClick={handleCanvasClick}
      />
    </div>
  );
};
