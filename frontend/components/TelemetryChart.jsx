"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine,
} from "recharts";

/* ── Each chart displays dynamic, zoomed driver values ── */
function IsolatedChart({
  title, data, fullData, currentIndex,
  d1Key, d2Key, d1Code, d2Code,
  d1Color = "#00c8ff", d2Color = "#ff6600",
  yDomain = [0, 100],
  onScrubIndex,
  unit = ""
}) {
  const [localIdx, setLocalIdx] = useState(null);

  const onMove = s => { 
    if (s?.activeTooltipIndex !== undefined) setLocalIdx(s.activeTooltipIndex); 
  };
  const onLeave = () => setLocalIdx(null);
  const onClick = s => { 
    if (s?.activeTooltipIndex !== undefined && onScrubIndex) {
      const distance = data[s.activeTooltipIndex]?.distance;
      const absoluteIdx = fullData.findIndex(item => item.distance === distance);
      if (absoluteIdx !== -1) {
        onScrubIndex(absoluteIdx);
      }
    } 
  };

  const currentVal1 = fullData[currentIndex]?.[d1Key] ?? 0;
  const currentVal2 = fullData[currentIndex]?.[d2Key] ?? 0;
  const currentDistance = fullData[currentIndex]?.distance ?? 0;

  const Tip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <div style={{ background: "#0f0f1a", border: "1px solid #1e1e35", padding: "8px 12px", borderRadius: "4px", fontSize: "9px", fontFamily: "'IBM Plex Mono', monospace" }}>
        <div style={{ color: "#5a5a7a", marginBottom: "4px", fontWeight: 700 }}>DIST: {d.distance}m</div>
        {payload.map((item, i) => (
          <div key={i} style={{ color: item.stroke, display: "flex", justifyContent: "space-between", gap: "16px" }}>
            <span>{item.name}:</span><span style={{ fontWeight: 900 }}>{item.value}{unit}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div style={{ background: "#0f0f1a", border: "1px solid #1e1e35", borderRadius: "8px", padding: "16px", height: "290px", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexShrink: 0 }}>
        <span style={{ fontSize: "9px", fontWeight: 700, color: "#e8e8f0", letterSpacing: "0.15em", fontFamily: "'IBM Plex Mono', monospace" }}>{title}</span>
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {d1Key && (
            <span style={{ fontSize: "10px", fontWeight: 900, color: d1Color, fontFamily: "'IBM Plex Mono', monospace" }}>
              {d1Code}: {currentVal1}{unit}
            </span>
          )}
          {d2Key && (
            <span style={{ fontSize: "10px", fontWeight: 900, color: d2Color, fontFamily: "'IBM Plex Mono', monospace" }}>
              {d2Code}: {currentVal2}{unit}
            </span>
          )}
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} onMouseMove={onMove} onMouseLeave={onLeave} onClick={onClick} margin={{ top: 10, right: 10, left: -25, bottom: 5 }}>
            <CartesianGrid stroke="#1a1a2e" strokeDasharray="3 3" />
            <XAxis dataKey="distance" stroke="#3a3a50" tick={{ fill: "#ffffff" }} style={{ fontSize: 8, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} unit="m" />
            <YAxis domain={yDomain} stroke="#3a3a50" tick={{ fill: "#ffffff" }} style={{ fontSize: 8, fontFamily: "'IBM Plex Mono', monospace" }} />
            <Tooltip content={<Tip />} active={localIdx !== null} />
            <ReferenceLine x={currentDistance} stroke="#e8002d" strokeWidth={1.5} strokeDasharray="3 3" label={{ value: "NOW", fill: "#e8002d", fontSize: 7, fontWeight: "bold", position: "top" }} />
            {d1Key && (
              <Line name={d1Code} type="monotone" dataKey={d1Key} filter="url(#glow-cyan)"
                stroke={d1Color} strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: d1Color }} />
            )}
            {d2Key && (
              <Line name={d2Code} type="monotone" dataKey={d2Key} filter="url(#glow-orange)"
                stroke={d2Color} strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: d2Color }} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ── Delta gap chart with tracking indicator ── */
function DeltaChart({ data, fullData, currentIndex }) {
  const currentDelta = fullData[currentIndex]?.delta_ms ?? 0;
  const currentDistance = fullData[currentIndex]?.distance ?? 0;

  return (
    <div style={{ background: "#0f0f1a", border: "1px solid #1e1e35", borderRadius: "8px", padding: "16px", height: "290px", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexShrink: 0 }}>
        <span style={{ fontSize: "9px", fontWeight: 700, color: "#e8e8f0", letterSpacing: "0.15em", fontFamily: "'IBM Plex Mono', monospace" }}>RUNNING TIME GAP (ms)</span>
        <span style={{ fontSize: "10px", fontWeight: 900, color: "#e8e8f0", fontFamily: "'IBM Plex Mono', monospace" }}>
          GAP: {currentDelta > 0 ? `+${currentDelta}` : currentDelta} ms
        </span>
      </div>
      <div style={{ flex: 1 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 5 }}>
            <CartesianGrid stroke="#1a1a2e" strokeDasharray="3 3" />
            <XAxis dataKey="distance" stroke="#3a3a50" tick={{ fill: "#ffffff" }} style={{ fontSize: 8, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} unit="m" />
            <YAxis stroke="#3a3a50" tick={{ fill: "#ffffff" }} style={{ fontSize: 8, fontFamily: "'IBM Plex Mono', monospace" }} />
            <ReferenceLine y={0} stroke="#e8002d" strokeOpacity={0.4} strokeDasharray="4 4" />
            <ReferenceLine x={currentDistance} stroke="#e8002d" strokeWidth={1.5} strokeDasharray="3 3" label={{ value: "NOW", fill: "#e8002d", fontSize: 7, fontWeight: "bold", position: "top" }} />
            <Line name="Delta" type="monotone" dataKey="delta_ms"
              stroke="#e8e8f0" strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ── Public export ── */
export default function TelemetryChart({ 
  chartData, d1Code, d2Code, d1Color, d2Color, onScrubIndex,
  zoom = 1, currentIndex = 0
}) {
  if (!chartData?.length) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "200px", color: "#5a5a7a", fontSize: "10px", fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "0.15em" }}>
        INGESTING DATA ARRAYS...
      </div>
    );
  }

  const data = chartData;
  const Z = zoom;
  const idx = currentIndex;

  let displayData = data;
  let startIdx = 0;
  if (data.length > 0 && Z > 1) {
    const W = Math.round(data.length / Z);
    startIdx = Math.max(0, Math.min(data.length - W, idx - Math.round(W / 2)));
    const endIdx = startIdx + W;
    displayData = data.slice(startIdx, endIdx);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Global SVG Filters for Glow Effect */}
      <svg style={{ height: 0, width: 0, position: "absolute" }}>
        <defs>
          <filter id="glow-cyan" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-orange" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      </svg>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
        <IsolatedChart title="SPEED PROFILE (km/h)"  data={displayData} fullData={data} currentIndex={idx} d1Key="d1_speed"    d2Key="d2_speed"    d1Code={d1Code} d2Code={d2Code} d1Color={d1Color} d2Color={d2Color} yDomain={[40, 310]} onScrubIndex={onScrubIndex} unit=" km/h" />
        <IsolatedChart title="THROTTLE MAP (%)"       data={displayData} fullData={data} currentIndex={idx} d1Key="d1_throttle" d2Key="d2_throttle" d1Code={d1Code} d2Code={d2Code} d1Color={d1Color} d2Color={d2Color} yDomain={[0, 100]} onScrubIndex={onScrubIndex} unit="%" />
        <IsolatedChart title="BRAKE INTENSITY (%)"    data={displayData} fullData={data} currentIndex={idx} d1Key="d1_brake"    d2Key="d2_brake"    d1Code={d1Code} d2Code={d2Code} d1Color={d1Color} d2Color={d2Color} yDomain={[0, 100]} onScrubIndex={onScrubIndex} unit="%" />
        <DeltaChart data={displayData} fullData={data} currentIndex={idx} />
      </div>
    </div>
  );
}
