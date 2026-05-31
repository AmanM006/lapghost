"use client";

import React, { useRef, useEffect } from "react";

// 51 exact track fraction points
const TRACK_FRACTIONS = [
  [0.52,0.82],[0.58,0.82],[0.64,0.80],
  [0.68,0.76],[0.70,0.70],[0.68,0.63],
  [0.63,0.57],[0.57,0.52],[0.52,0.47],
  [0.49,0.41],[0.50,0.35],[0.54,0.30],
  [0.59,0.27],[0.64,0.27],[0.68,0.30],
  [0.70,0.35],[0.69,0.41],[0.66,0.46],
  [0.62,0.49],[0.57,0.50],[0.53,0.51],
  [0.50,0.55],[0.49,0.60],[0.51,0.65],
  [0.55,0.67],[0.61,0.66],[0.66,0.62],
  [0.70,0.56],[0.73,0.49],[0.74,0.42],
  [0.73,0.35],[0.70,0.28],[0.65,0.22],
  [0.59,0.18],[0.52,0.16],[0.45,0.17],
  [0.39,0.20],[0.35,0.25],[0.33,0.31],
  [0.34,0.37],[0.37,0.42],[0.41,0.45],
  [0.45,0.46],[0.46,0.51],[0.44,0.57],
  [0.41,0.61],[0.39,0.67],[0.40,0.73],
  [0.44,0.78],[0.48,0.81],[0.52,0.82]
];

const CORNERS = {
  4: "T1",
  8: "CASINO",
  15: "LOEWS",
  22: "TUNNEL",
  35: "RASCASSE"
};

// Helper: interpolate [x, y] and angle for progress t in [0, 1]
function getCarState(t, points) {
  const len = points.length;
  const rawIdx = (t % 1 + 1) % 1 * len;
  const idx = Math.floor(rawIdx) % len;
  const next = (idx + 1) % len;
  const frac = rawIdx - Math.floor(rawIdx);

  const currPt = points[idx];
  const nextPt = points[next];

  const x = currPt[0] + (nextPt[0] - currPt[0]) * frac;
  const y = currPt[1] + (nextPt[1] - currPt[1]) * frac;

  const dx = nextPt[0] - currPt[0];
  const dy = nextPt[1] - currPt[1];
  const angle = Math.atan2(dy, dx);

  return { x, y, angle };
}

// Draw the custom F1 car silhouette shape
function drawF1Car(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // glow first (behind car)
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;

  // body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-14, -5, 28, 10, 2);
  ctx.fill();

  // nose point
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(22, -1.5);
  ctx.lineTo(22, 1.5);
  ctx.closePath();
  ctx.fill();

  // front wing
  ctx.fillRect(15, -8, 7, 2.5);
  ctx.fillRect(15, 5.5, 7, 2.5);

  // rear wing  
  ctx.fillRect(-18, -8, 5, 2.5);
  ctx.fillRect(-18, 5.5, 5, 2.5);

  // cockpit (dark cutout)
  ctx.fillStyle = '#0a0a14';
  ctx.beginPath();
  ctx.roundRect(-2, -3.5, 12, 7, 1);
  ctx.fill();

  // halo arc
  ctx.strokeStyle = '#888';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(4, 0, 5, Math.PI, 0);
  ctx.stroke();

  // wheels (4 dark rounded rects)
  ctx.fillStyle = '#111';
  [[6, -7], [6, 4], [-8, -8], [-8, 5]].forEach(([wx, wy]) => {
    ctx.beginPath();
    ctx.roundRect(wx, wy, 6, 4, 1);
    ctx.fill();
  });

  ctx.restore();
}

export default function GhostCanvas({
  currentIndex = 0,
  d1Color = "#00c8ff",
  d2Color = "#ff6600",
  d1Code = "HAM",
  d2Code = "VER",
  chartData = [],
  trackZoom = 1
}) {
  const canvasRef = useRef(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const indexRef = useRef(currentIndex);
  const d1ColorRef = useRef(d1Color);
  const d2ColorRef = useRef(d2Color);
  const d1CodeRef = useRef(d1Code);
  const d2CodeRef = useRef(d2Code);
  const chartDataRef = useRef(chartData);
  const trackZoomRef = useRef(trackZoom);

  // Update refs to avoid stale closures inside requestAnimationFrame
  indexRef.current = currentIndex;
  d1ColorRef.current = d1Color;
  d2ColorRef.current = d2Color;
  d1CodeRef.current = d1Code;
  d2CodeRef.current = d2Code;
  chartDataRef.current = chartData;
  trackZoomRef.current = trackZoom;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let animId = null;

    const draw = () => {
      const W = canvas.width;
      const H = canvas.height;
      if (W === 0 || H === 0) {
        animId = requestAnimationFrame(draw);
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const points = TRACK_FRACTIONS.map(([x, y]) => [x * W, y * H]);

      // 1. Background (drawn in screen space)
      ctx.fillStyle = "#080810";
      ctx.fillRect(0, 0, W, H);

      // Car progress
      const data = chartDataRef.current || [];
      const idx = indexRef.current;
      const t1 = idx / 300;
      let t2 = t1;

      if (data.length > 0) {
        const timeA = data[idx]?.d1_time || 0;
        let bestIdx = 0;
        let minDiff = Infinity;
        for (let i = 0; i < data.length; i++) {
          const diff = Math.abs((data[i].d2_time || 0) - timeA);
          if (diff < minDiff) {
            minDiff = diff;
            bestIdx = i;
          }
        }
        t2 = bestIdx / 300;
      } else {
        t2 = (t1 + 0.008) % 1;
      }

      const car1 = getCarState(t1, points);
      const car2 = getCarState(t2, points);

      const zoomVal = trackZoomRef.current || 1;
      const carCenter = {
        x: (car1.x + car2.x) / 2,
        y: (car1.y + car2.y) / 2
      };

      // Save context and apply track camera scaling/translation
      ctx.save();
      if (zoomVal > 1) {
        // Shift context center to car midpoint scaled by zoom level
        ctx.translate(W / 2, H / 2);
        ctx.scale(zoomVal, zoomVal);
        ctx.translate(-carCenter.x, -carCenter.y);
      }

      // Helper for path drawing
      const drawPath = (pts, lineWidth, strokeColor, closed = true) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        if (closed) ctx.closePath();
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = strokeColor;
        ctx.stroke();
      };

      // 2. Track shadow/border
      drawPath(points, 36, "#0f0f20", true);

      // 3. Track surface
      drawPath(points, 28, "#1a1a1a", true);

      // 4. White edge lines (both sides)
      ctx.save();
      drawPath(points, 30, "#ffffff30", true);
      ctx.restore();

      // 5. Corner labels at specific indices:
      ctx.fillStyle = '#666677';
      const cornerFontSize = 10 / zoomVal;
      ctx.font = `${cornerFontSize}px 'IBM Plex Mono', monospace`;
      Object.entries(CORNERS).forEach(([idxStr, name]) => {
        const idx = parseInt(idxStr, 10);
        if (idx < points.length) {
          const [cx, cy] = points[idx];
          ctx.beginPath();
          ctx.arc(cx, cy, 3 / zoomVal, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = "center";
          ctx.fillText(name, cx, cy - 10 / zoomVal);
        }
      });

      // 6. Draw ghost trails (last 20 positions)
      const drawTrail = (baseT, color) => {
        for (let i = 19; i >= 0; i--) {
          const trailT = baseT - i * (1 / 300);
          const { x, y } = getCarState(trailT, points);
          const ratio = 1 - i / 19;
          const radius = 1 + ratio * 3;
          const opacity = ratio * 0.6;
          
          ctx.save();
          ctx.globalAlpha = opacity;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      };

      drawTrail(t1, d1ColorRef.current);
      drawTrail(t2, d2ColorRef.current);

      // 7. Draw cars
      drawF1Car(ctx, car2.x, car2.y, car2.angle, d2ColorRef.current);
      drawF1Car(ctx, car1.x, car1.y, car1.angle, d1ColorRef.current);

      // Draw floating text labels for cars
      ctx.save();
      const txtSize = 9 / zoomVal;
      const txtOffset = 14 / zoomVal;
      ctx.font = `bold ${txtSize}px 'Plus Jakarta Sans', sans-serif`;
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
      ctx.shadowBlur = 4 / zoomVal;
      
      ctx.fillStyle = d1ColorRef.current;
      ctx.fillText(d1CodeRef.current, car1.x, car1.y - txtOffset);

      ctx.fillStyle = d2ColorRef.current;
      ctx.fillText(d2CodeRef.current, car2.x, car2.y - txtOffset);
      ctx.restore();

      // Restore drawing context to screenspace
      ctx.restore();

      // 8. Subtle vignette overlay
      const grad = ctx.createRadialGradient(
        W / 2, H / 2, H * 0.3,
        W / 2, H / 2, H * 0.8
      );
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, 'rgba(8,8,16,0.5)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      animId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, []);

  // Resize handler
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const resize = () => {
      const W = parent.clientWidth;
      const H = parent.clientHeight;
      canvas.width = W;
      canvas.height = H;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(parent);
    resize();

    return () => observer.disconnect();
  }, []);

  return (
    <div className="w-full h-full relative">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block"
      />
    </div>
  );
}
