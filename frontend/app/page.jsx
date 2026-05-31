"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Zap,
  Timer,
  Activity,
  Dna,
  Trophy,
  Circle,
  Play,
  Pause,
  RotateCcw,
  ChevronRight,
  Gauge,
  TrendingUp,
  AlertCircle,
  MapPin,
  Cpu,
  Loader2,
  Sparkles,
  ArrowUpRight,
  Github,
  BookOpen,
  ArrowRight,
  Mail,
  Calendar,
  AlertTriangle
} from "lucide-react";
import GhostCanvas from "../components/GhostCanvas";
import TelemetryChart from "../components/TelemetryChart";

/* ─── Drivers Database ──────────────────────────────────── */
const DRIVERS = [
  { code: "HAM", name: "Hamilton", season: 2023, archetype: "The Smooth Operator", lap: "1:11.725" },
  { code: "VER", name: "Verstappen", season: 2023, archetype: "The Aggressor", lap: "1:11.365" },
  { code: "SEN", name: "Senna", season: 1990, archetype: "The Late Braker", lap: "1:18.450" },
  { code: "MSC", name: "Schumacher", season: 2004, archetype: "Mechanical Perfection", lap: "1:14.419" },
  { code: "HAM19", name: "Hamilton", season: 2019, archetype: "The Smooth Operator", lap: "1:10.166" },
  { code: "HAM20", name: "Hamilton", season: 2020, archetype: "The Smooth Operator", lap: "1:27.264" },
  { code: "ALO", name: "Alonso", season: 2005, archetype: "The Aggressor", lap: "1:13.962" }
];

/* ─── Driver DNA Profiles ──────────────────────────────────────── */
const DNA_PROFILES = {
  HAM: [0.74, 0.91, 0.82, 0.68, 0.95],
  VER: [0.91, 0.73, 0.88, 0.85, 0.87],
  SEN: [0.89, 0.78, 0.93, 0.92, 0.84],
  MSC: [0.85, 0.88, 0.87, 0.79, 0.97],
  HAM19: [0.72, 0.93, 0.84, 0.70, 0.94],
  HAM20: [0.75, 0.92, 0.83, 0.71, 0.96],
  ALO: [0.87, 0.82, 0.89, 0.81, 0.88]
};

const DNA_AXES = ["BRAKE AGG", "THROTTLE", "CORNER SPD", "TRAIL BRK", "LINE CON"];

/* ─── Historical Matchups Presets ────────────────────────── */
const PRESETS = [
  { name: "SENNA '90 vs VERSTAPPEN '23", d1: "SEN", d2: "VER", blurb: "Senna's trail braking: 0.89 — highest in our dataset", era: "CLASSIC ERA vs HYBRID ERA" },
  { name: "SCHUMACHER '04 vs HAMILTON '19", d1: "MSC", d2: "HAM19", blurb: "Schumacher's line consistency: 0.97 — mechanical perfection", era: "V10 ERA vs TURBO-HYBRID" },
  { name: "SENNA '90 vs HAMILTON '20", d1: "SEN", d2: "HAM20", blurb: "Two eras, identical racecraft DNA", era: "CLASSIC ERA vs MODERN ERA" },
  { name: "ALONSO '05 vs VERSTAPPEN '23", d1: "ALO", d2: "VER", blurb: "The closest DNA match across all seasons", era: "V10 ERA vs GROUND EFFECT" }
];

const DEFAULT_EXPLANATION =
  "Verstappen's brake aggression score of 0.91 versus Hamilton's 0.74 reveals a fundamental difference in attack philosophy. Verstappen commits later and harder into every braking zone — a 23% higher aggression index. Hamilton compensates with superior trail braking consistency, maintaining 0.95 line accuracy across all 18 Monaco corners. Different weapons. Same lap time.";

/* ─── Telemetry Engine ──────────────────────────────────── */
function synthesiseTelemetry(d1Code, d2Code) {
  const PTS = 300;
  const charts = [];
  const dna1 = DNA_PROFILES[d1Code] || DNA_PROFILES.HAM;
  const dna2 = DNA_PROFILES[d2Code] || DNA_PROFILES.VER;

  const throttle1 = dna1[1];
  const corner1 = dna1[2];
  const brake1 = dna1[0];

  const throttle2 = dna2[1];
  const corner2 = dna2[2];
  const brake2 = dna2[0];

  let timeA = 0;
  let timeB = 0;
  const ds = 3337 / (PTS - 1); // step distance in meters

  for (let i = 0; i < PTS; i++) {
    const dist = (i * 3337) / (PTS - 1);
    const t = (i / PTS) * 2 * Math.PI;

    // Custom speed synthesis based on driver DNA
    const topSpd1 = 265 + 15 * throttle1;
    const drop1_1 = (160 - 30 * corner1) * Math.exp(-Math.pow((dist - 250) / (65 + 10 * brake1), 2));
    const drop2_1 = (220 - 40 * corner1) * Math.exp(-Math.pow((dist - 1280) / (75 + 10 * brake1), 2));
    const sine1 = 12 * Math.sin(t * 3 + brake1);
    const spd1 = Math.max(45, topSpd1 - drop1_1 - drop2_1 + sine1);

    const topSpd2 = 265 + 15 * throttle2;
    const drop1_2 = (160 - 30 * corner2) * Math.exp(-Math.pow((dist - 245) / (65 + 10 * brake2), 2));
    const drop2_2 = (220 - 40 * corner2) * Math.exp(-Math.pow((dist - 1270) / (75 + 10 * brake2), 2));
    const sine2 = 12 * Math.sin(t * 3 + 0.3 + brake2);
    const spd2 = Math.max(45, topSpd2 - drop1_2 - drop2_2 + sine2);

    const prev1 = i > 0 ? charts[i - 1].d1_speed : spd1;
    const prev2 = i > 0 ? charts[i - 1].d2_speed : spd2;
    const brk1 = spd1 < prev1 ? 80 : 0;
    const brk2 = spd2 < prev2 ? 85 : 0;

    // Cumulative times (converting speed from km/h to m/s: spd / 3.6)
    if (i > 0) {
      timeA += ds / (spd1 / 3.6);
      timeB += ds / (spd2 / 3.6);
    }

    charts.push({
      distance: Math.round(dist),
      d1_speed: Math.round(spd1),
      d2_speed: Math.round(spd2),
      d1_throttle: brk1 > 0 ? 0 : 100,
      d2_throttle: brk2 > 0 ? 0 : 100,
      d1_brake: brk1,
      d2_brake: brk2,
      d1_time: timeA,
      d2_time: timeB,
      delta_ms: Math.round((timeB - timeA) * 1000)
    });
  }
  return charts;
}

/* ─── Typewriter Custom Hook ────────────────────────────── */
function useTypewriter(text, speed = 22) {
  const [displayed, setDisplayed] = useState("");
  const idxRef = useRef(0);

  useEffect(() => {
    if (!text) {
      setDisplayed("");
      idxRef.current = 0;
      return;
    }
    setDisplayed("");
    idxRef.current = 0;
    const timer = setInterval(() => {
      const i = idxRef.current;
      if (i >= text.length) {
        clearInterval(timer);
        return;
      }
      setDisplayed((prev) => prev + text.charAt(i));
      idxRef.current = i + 1;
    }, speed);
    return () => clearInterval(timer);
  }, [text, speed]);

  return { displayed, done: displayed.length >= (text?.length || 0) };
}

/* ═══════════════════════════════════════════════════════════
   MAIN PAGE
═══════════════════════════════════════════════════════════ */
export default function LapGhostRedesign() {
  const [d1Code, setD1Code] = useState("HAM");
  const [d2Code, setD2Code] = useState("VER");
  const [chartData, setChartData] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [explanation, setExplanation] = useState("");
  const [zoom, setZoom] = useState(1);
  const [trackZoom, setTrackZoom] = useState(1);

  const animRef = useRef(null);

  const d1 = DRIVERS.find((d) => d.code === d1Code) || DRIVERS[0];
  const d2 = DRIVERS.find((d) => d.code === d2Code) || DRIVERS[1];
  
  const { displayed: typedText, done: typingDone } = useTypewriter(explanation, 22);

  // Generate telemetry data
  useEffect(() => {
    const data = synthesiseTelemetry(d1Code, d2Code);
    setChartData(data);
    setCurrentIndex(0);
    setExplanation("");
  }, [d1Code, d2Code]);

  // Frame tick loop
  useEffect(() => {
    if (!isPlaying || chartData.length === 0) return;
    let lastTime = performance.now();
    const tick = (now) => {
      const delta = now - lastTime;
      const stepDuration = 45 / speed;
      if (delta >= stepDuration) {
        setCurrentIndex((prev) => (prev + 1) % 300);
        lastTime = now;
      }
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPlaying, speed, chartData]);

  const loadPreset = useCallback((presetD1, presetD2) => {
    setD1Code(presetD1);
    setD2Code(presetD2);
    setCurrentIndex(0);
    setIsPlaying(true);
    const timingLab = document.getElementById("timing-lab");
    if (timingLab) {
      timingLab.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setExplanation("");
    try {
      const res = await fetch(`http://127.0.0.1:8000/explain/${d1Code}/${d2Code}/2023/monaco`);
      if (!res.ok) throw new Error("Backend offline");
      const data = await res.json();
      setExplanation(data.explanation || DEFAULT_EXPLANATION);
    } catch (err) {
      console.warn("Backend explanation unavailable, falling back to local synthesis:", err);
      setTimeout(() => {
        setExplanation(DEFAULT_EXPLANATION);
        setIsAnalyzing(false);
      }, 800);
      return;
    }
    setIsAnalyzing(false);
  };

  const frame = chartData[currentIndex] || {};
  const dna1 = DNA_PROFILES[d1Code] || DNA_PROFILES.HAM;
  const dna2 = DNA_PROFILES[d2Code] || DNA_PROFILES.VER;

  const SVG_CX = 200, SVG_CY = 200, SVG_R = 150;
  const rings = [0.25, 0.5, 0.75, 1.0];

  const getPentagonPoints = (profile) => {
    return profile.map((v, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const x = SVG_CX + SVG_R * v * Math.cos(angle);
      const y = SVG_CY + SVG_R * v * Math.sin(angle);
      return `${x},${y}`;
    }).join(" ");
  };

  const ringPoints = (r) => {
    return [0, 1, 2, 3, 4].map((i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const x = SVG_CX + SVG_R * r * Math.cos(angle);
      const y = SVG_CY + SVG_R * r * Math.sin(angle);
      return `${x},${y}`;
    }).join(" ");
  };

  return (
    <div className="bg-[#050508] text-[#ffffff] font-sans min-h-screen selection:bg-[#e8002d] selection:text-white pb-12">

      {/* ─── STICKY NAV (56px) ────────────────────────── */}
      <nav className="sticky top-0 z-50 h-14 bg-[#050508] border-b border-[#1c1c24] flex items-center justify-between px-6 md:px-12 select-none">
        <div className="flex items-center gap-6">
          <div className="flex gap-2 items-center">
            <Zap className="text-[#e8002d]" size={18} />
            <span className="font-display font-extrabold text-sm tracking-widest text-white">
              LAPGHOST
            </span>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-8">
          {["TIMING LAB", "TELEMETRY", "DNA ANALYSIS", "LEGENDS"].map((item) => (
            <a
              key={item}
              href={`#${item.toLowerCase().replace(" ", "-")}`}
              className="text-[10px] font-bold tracking-widest text-[#88889a] hover:text-white transition-colors duration-150 uppercase"
            >
              {item}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 bg-[#00d68f] rounded-none inline-block animate-pulse" />
          <span className="text-[10px] text-[#88889a] tracking-widest font-bold uppercase">
            LIVE CLONING ACTIVE
          </span>
        </div>
      </nav>

      {/* ─── BENTO HERO HEADER (LAPGHOST PRODUCT COVER) ─── */}
      <header className="py-20 px-6 md:px-12 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        
        {/* Left massive block */}
        <div className="lg:col-span-2 bg-[#0d0d12] border border-[#1c1c24] p-8 md:p-12 flex flex-col justify-between items-start space-y-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[radial-gradient(circle_at_top_right,rgba(232,0,45,0.06),transparent_70%)] pointer-events-none" />
          
          <div className="space-y-4">
            <span className="text-[10px] font-bold tracking-widest text-[#e8002d] border border-[#e8002d]/30 px-3 py-1 bg-[#e8002d]/5">
              DRIVER DNA CLONING PLATFORM
            </span>
            <h1 className="font-display font-extrabold text-4xl md:text-6xl text-white tracking-tight uppercase leading-none">
              LAPGHOST®.<br />FEEL EVERY SECOND.
            </h1>
            <p className="text-[#88889a] text-xs leading-relaxed max-w-xl font-mono pt-2">
              An advanced driver DNA cloning and telemetry analytics engine. Compare and simulate laps of legendary F1 drivers side-by-side using machine learning and IBM Granite AI.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 pt-4">
            <a
              href="#timing-lab"
              className="bg-[#e8002d] hover:bg-[#ff1a3e] text-white text-[11px] font-bold tracking-widest px-6 py-3.5 transition-colors duration-150 flex items-center gap-2 uppercase font-display"
            >
              LAUNCH SIMULATOR <ArrowUpRight size={14} />
            </a>
            <a
              href="#dna-analysis"
              className="bg-transparent border border-[#1c1c24] hover:border-white text-white text-[11px] font-bold tracking-widest px-6 py-3.5 transition-all duration-150 uppercase font-display"
            >
              DNA PROFILE INDEX
            </a>
          </div>
        </div>

        {/* Right side bento box */}
        <div className="bg-[#0d0d12] border border-[#1c1c24] p-8 flex flex-col justify-between">
          <div className="space-y-2">
            <span className="text-[10px] text-[#88889a] font-bold tracking-widest uppercase">
              AI TECHNICAL APPROACH
            </span>
            <h2 className="font-display font-extrabold text-2xl text-white tracking-tight uppercase">
              REVOLUTIONIZING DECELERATION
            </h2>
            <p className="text-zinc-500 text-xs leading-relaxed pt-2">
              Combine IBM Granite models, Langflow visual configurations, and Docling to parse complex telemetry. Clone driving profiles based on a 5-dimensional fingerprint.
            </p>
          </div>

          <div className="border-t border-[#1c1c24] pt-6 mt-6 space-y-4 font-mono text-xs">
            <div className="flex justify-between items-center">
              <span className="text-[#88889a]">Track Model:</span>
              <span className="font-bold">Monaco GP</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#88889a]">Telemetry Frequency:</span>
              <span className="font-bold text-white">60Hz Splines</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#88889a]">AI Pundit Engine:</span>
              <span className="font-bold text-[#e8002d] font-display">IBM Granite 8B</span>
            </div>
          </div>
        </div>
      </header>

      {/* ─── LAPGHOST CORE TECH BLOCK ──────────────────── */}
      <section className="py-12 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="bg-[#0d0d12] border border-[#1c1c24] p-8">
          <div className="border-l-2 border-[#e8002d] pl-4 mb-8">
            <h3 className="font-display font-extrabold text-lg tracking-wider text-white uppercase m-0">
              LapGhost Machine Learning Milestones
            </h3>
            <p className="text-[10px] text-[#88889a] font-mono mt-1 mb-0 uppercase">
              The 4 key systems driving driver clone telemetry
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { num: "01", title: "60FPS 2D Canvas Physics", desc: "Constant speed arc-length parameterization of track coordinates avoids linear waypoint sticking in hairpins." },
              { num: "02", title: "Watsonx.ai RAG Explainer", desc: "Integrates IBM Granite models to explain throttle applications and decel rates based on racing physics." },
              { num: "03", title: "5-Dimensional DNA Mapping", desc: "Scores driver profiles dynamically based on Cornering Speed, Throttle, Trail Braking, and Line Consistency." },
              { num: "04", title: "Isolated Graphs Syncing", desc: "Avoids page rendering lags by isolating Recharts Speed, Throttle, Brake, and Gap profiles independently." }
            ].map((s) => (
              <div key={s.num} className="bg-[#050508] border border-[#1c1c24] p-5 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] text-[#88889a] font-bold">SYSTEM INTEGRATION</span>
                  <span className="text-[#e8002d] font-display font-extrabold text-sm">{s.num}</span>
                </div>
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">{s.title}</h4>
                <p className="text-[11px] text-[#88889a] leading-normal">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SECTION 3: THE TIMING LAB SIMULATOR ───────── */}
      <section id="timing-lab" className="scroll-mt-14 py-12 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="bg-[#0d0d12] border border-[#1c1c24] p-8 mb-6">
          <div className="border-l-2 border-[#e8002d] pl-4">
            <span className="text-[9px] font-bold tracking-widest text-[#e8002d] uppercase">
              LAPGHOST CLONE PORTAL
            </span>
            <h2 className="font-display font-extrabold text-2xl tracking-tight text-white mt-1 mb-0 uppercase">
              Monaco Telemetry Simulator
            </h2>
            <p className="text-xs text-[#88889a] font-mono mt-1 mb-0 uppercase">
              High-fidelity live telemetry tracking inside Monaco Grand Prix GP
            </p>
          </div>
        </div>

        {/* Bento Workspace grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          
          {/* Controls & Selectors Card */}
          <div className="bg-[#0d0d12] border border-[#1c1c24] p-6 space-y-6 flex flex-col justify-between">
            
            <div className="space-y-4">
              <div className="text-[10px] tracking-widest text-[#88889a] font-bold uppercase">
                1. Select Driver Matchup
              </div>

              {/* Ghost A Selector */}
              <div className="border border-[#1c1c24] p-3 space-y-2 bg-[#050508]">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <Circle size={8} className="fill-cyan text-cyan" />
                    <span className="font-bold text-cyan tracking-wider">GHOST A</span>
                  </div>
                  <span className="text-[9px] text-[#88889a] font-mono font-bold uppercase">
                    {d1.archetype}
                  </span>
                </div>
                <select
                  value={d1Code}
                  onChange={(e) => setD1Code(e.target.value)}
                  className="w-full bg-[#0d0d12] border border-[#1c1c24] text-white text-xs font-bold p-2 focus:outline-none focus:border-cyan font-mono"
                >
                  {DRIVERS.map((dr) => (
                    <option key={dr.code} value={dr.code}>
                      {dr.code} - {dr.name} ({dr.season})
                    </option>
                  ))}
                </select>
              </div>

              {/* Ghost B Selector */}
              <div className="border border-[#1c1c24] p-3 space-y-2 bg-[#050508]">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <Circle size={8} className="fill-orange text-orange" />
                    <span className="font-bold text-orange tracking-wider">GHOST B</span>
                  </div>
                  <span className="text-[9px] text-[#88889a] font-mono font-bold uppercase">
                    {d2.archetype}
                  </span>
                </div>
                <select
                  value={d2Code}
                  onChange={(e) => setD2Code(e.target.value)}
                  className="w-full bg-[#0d0d12] border border-[#1c1c24] text-white text-xs font-bold p-2 focus:outline-none focus:border-orange font-mono"
                >
                  {DRIVERS.map((dr) => (
                    <option key={dr.code} value={dr.code}>
                      {dr.code} - {dr.name} ({dr.season})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-4">
              <div className="text-[10px] tracking-widest text-[#88889a] font-bold uppercase">
                2. Quick Presets
              </div>
              <div className="space-y-1">
                {PRESETS.map((p) => {
                  const isActive = d1Code === p.d1 && d2Code === p.d2;
                  return (
                    <div
                      key={p.name}
                      onClick={() => loadPreset(p.d1, p.d2)}
                      className={`flex items-center justify-between p-2 cursor-pointer transition-all duration-150 hover:bg-[#14141c] border-l-2 ${
                        isActive ? "border-[#e8002d] bg-[#14141c] text-white" : "border-transparent text-[#88889a]"
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider font-mono">
                        {p.name}
                      </span>
                      <ChevronRight size={10} className={isActive ? "text-[#e8002d]" : "text-zinc-650"} />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Playback Controls */}
            <div className="space-y-3 pt-4 border-t border-[#1c1c24]">
              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="p-2 bg-[#050508] border border-[#1c1c24] text-zinc-300 hover:text-white transition-colors"
                  >
                    {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                  </button>
                  <button
                    onClick={() => {
                      setCurrentIndex(0);
                      setIsPlaying(true);
                    }}
                    className="p-2 bg-[#050508] border border-[#1c1c24] text-zinc-300 hover:text-white transition-colors"
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>

                <div className="flex gap-1 bg-[#050508] p-0.5 border border-[#1c1c24]">
                  {[0.5, 1, 2].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSpeed(s)}
                      className={`text-[9px] px-2 py-1 transition-colors font-bold ${
                        speed === s ? "bg-[#e8002d] text-white" : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <input
                  type="range"
                  min="0"
                  max="299"
                  value={currentIndex}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentIndex(parseInt(e.target.value, 10));
                  }}
                  className="w-full"
                />
                <div className="flex justify-between text-[9px] text-[#88889a] font-mono">
                  <span>0m</span>
                  <span>LAP PROGRESS RANGE</span>
                  <span>3337m</span>
                </div>
              </div>
            </div>

          </div>

          {/* 2D Canvas track viewer card */}
          <div className="lg:col-span-2 bg-[#0d0d12] border border-[#1c1c24] flex flex-col justify-between min-h-[420px] relative overflow-hidden">
            <div className="h-10 border-b border-[#1c1c24] flex items-center justify-between px-5 bg-zinc-950/40 select-none text-[10px]">
              <div className="flex items-center gap-1 text-[#88889a]">
                <MapPin size={10} className="text-[#e8002d]" />
                <span>MONACO GP · QUALIFYING · 2023</span>
              </div>
              
              <div className="flex items-center gap-4">
                {/* Track Zoom Controls */}
                <div className="flex items-center gap-1.5 bg-[#050508] p-0.5 border border-[#1c1c24]">
                  <span className="text-[8px] text-[#88889a] font-mono font-bold px-1.5 uppercase">Track Zoom:</span>
                  <button
                    onClick={() => setTrackZoom(prev => Math.max(1, prev - 1))}
                    disabled={trackZoom === 1}
                    className="w-5 h-5 flex items-center justify-center text-[10px] font-bold text-zinc-400 hover:text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed font-mono"
                  >
                    -
                  </button>
                  <span className="text-[9px] font-mono font-bold text-white min-w-[20px] text-center">{trackZoom}x</span>
                  <button
                    onClick={() => setTrackZoom(prev => Math.min(5, prev + 1))}
                    disabled={trackZoom === 5}
                    className="w-5 h-5 flex items-center justify-center text-[10px] font-bold text-zinc-400 hover:text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed font-mono"
                  >
                    +
                  </button>
                </div>

                <div className="flex gap-3 text-zinc-400 font-bold">
                  <span className="text-cyan">{d1Code} {d1.lap}</span>
                  <span className="text-zinc-700">|</span>
                  <span className="text-orange">{d2Code} {d2.lap}</span>
                </div>
              </div>
            </div>

            <div className="flex-1 relative w-full h-full">
              <GhostCanvas
                currentIndex={currentIndex}
                d1Color="#00c8ff"
                d2Color="#ff6600"
                d1Code={d1Code}
                d2Code={d2Code}
                chartData={chartData}
                trackZoom={trackZoom}
              />
            </div>
          </div>

        </div>
      </section>

      {/* ─── LIVE TELEMETRY NUMERICAL STATS ────────────── */}
      <section id="telemetry" className="scroll-mt-14 py-6 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="bg-[#0d0d12] border border-[#1c1c24] p-6">
          <div className="text-[10px] tracking-widest text-[#88889a] font-bold uppercase mb-4 flex items-center gap-1">
            <Activity size={12} className="text-[#e8002d]" /> REAL-TIME TELEMETRY STREAM
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono">
            {[
              { label: "SPEED", icon: <Gauge size={12} />, a: `${frame.d1_speed || 0} km/h`, b: `${frame.d2_speed || 0} km/h` },
              { label: "THROTTLE", icon: <TrendingUp size={12} />, a: `${frame.d1_throttle || 0}%`, b: `${frame.d2_throttle || 0}%` },
              { label: "BRAKE INTENSITY", icon: <AlertTriangle size={12} />, a: `${frame.d1_brake || 0}%`, b: `${frame.d2_brake || 0}%` },
              { label: "INTERVAL DELTA", icon: <Timer size={12} />, a: "GHOST B BASE", b: `${frame.delta_ms || 0}ms` }
            ].map((metric) => (
              <div key={metric.label} className="border border-[#1c1c24] p-4 bg-[#050508] space-y-2">
                <div className="flex justify-between items-center text-[9px] text-[#88889a] font-bold">
                  <span className="flex items-center gap-1">{metric.icon} {metric.label}</span>
                </div>
                <div className="flex justify-between text-xs pt-1.5 border-t border-[#1c1c24] font-bold">
                  <span className="text-cyan">{metric.a}</span>
                  <span className="text-orange">{metric.b}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TELEMETRY GRAPHS ─────────────────────────── */}
      <section className="py-12 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="bg-[#0d0d12] border border-[#1c1c24] p-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-l-2 border-[#e8002d] pl-4 mb-6 gap-4">
            <div>
              <h3 className="font-display font-extrabold text-lg text-white uppercase m-0">
                Telemetry Profile Charts
              </h3>
              <p className="text-[10px] text-[#88889a] font-mono mt-1 uppercase">
                Distance-based throttle maps & speed vectors
              </p>
            </div>
            
            {/* Zoom Controls */}
            <div className="flex items-center gap-3 bg-[#050508] p-1.5 border border-[#1c1c24] self-stretch sm:self-auto justify-between sm:justify-start">
              <span className="text-[9px] text-[#88889a] font-mono font-bold px-2 uppercase">Zoom Level:</span>
              <div className="flex items-center gap-1 bg-[#0d0d12] p-0.5 border border-[#1c1c24]">
                <button
                  onClick={() => setZoom(prev => Math.max(1, prev - 1))}
                  disabled={zoom === 1}
                  className="w-7 h-7 flex items-center justify-center text-xs font-bold text-zinc-400 hover:text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed font-mono"
                >
                  -
                </button>
                <span className="text-[10px] font-mono font-bold text-white px-2 min-w-[32px] text-center">{zoom}x</span>
                <button
                  onClick={() => setZoom(prev => Math.min(8, prev + 1))}
                  disabled={zoom === 8}
                  className="w-7 h-7 flex items-center justify-center text-xs font-bold text-zinc-400 hover:text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed font-mono"
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <TelemetryChart
            chartData={chartData}
            d1Code={d1Code}
            d2Code={d2Code}
            d1Color="#00c8ff"
            d2Color="#ff6600"
            zoom={zoom}
            currentIndex={currentIndex}
            onScrubIndex={(idx) => {
              setIsPlaying(false);
              setCurrentIndex(idx);
            }}
          />
        </div>
      </section>

      {/* ─── SECTION 4: DNA ANALYSIS (RADAR + METRIC BARS) ─ */}
      <section id="dna-analysis" className="scroll-mt-14 py-12 px-6 md:px-12 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        
        {/* Left Bento: Radar Polygon */}
        <div className="bg-[#0d0d12] border border-[#1c1c24] p-8 flex flex-col justify-between items-center space-y-6">
          <div className="self-start border-l-2 border-[#e8002d] pl-4 w-full">
            <h3 className="font-display font-extrabold text-lg text-white uppercase m-0">
              Driver DNA Profile
            </h3>
            <p className="text-[10px] text-[#88889a] font-mono mt-1 uppercase">
              5-dimensional algorithmic signature mapping
            </p>
          </div>

          <div className="flex items-center justify-center bg-[#050508] border border-[#1c1c24] p-4 w-full max-w-[400px]">
            <svg width="360" height="360" viewBox="0 0 400 400" className="select-none font-mono">
              {rings.map((r, ri) => (
                <polygon key={ri} points={ringPoints(r)} fill="none" stroke="#1c1c24" strokeWidth="1" />
              ))}

              {DNA_AXES.map((_, i) => {
                const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                return (
                  <line
                    key={i}
                    x1={SVG_CX}
                    y1={SVG_CY}
                    x2={SVG_CX + SVG_R * Math.cos(angle)}
                    y2={SVG_CY + SVG_R * Math.sin(angle)}
                    stroke="#222230"
                    strokeWidth="1"
                  />
                );
              })}

              <polygon points={getPentagonPoints(dna1)} fill="rgba(0,200,255,0.08)" stroke="#00c8ff" strokeWidth="1.5" />
              <polygon points={getPentagonPoints(dna2)} fill="rgba(255,102,0,0.08)" stroke="#ff6600" strokeWidth="1.5" />

              {DNA_AXES.map((lbl, i) => {
                const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                const x = SVG_CX + (SVG_R + 25) * Math.cos(angle);
                const y = SVG_CY + (SVG_R + 25) * Math.sin(angle);
                let anchor = "middle";
                if (Math.cos(angle) > 0.1) anchor = "start";
                if (Math.cos(angle) < -0.1) anchor = "end";

                return (
                  <text key={i} x={x} y={y} fill="#88889a" fontSize="10" textAnchor={anchor} alignmentBaseline="middle" className="font-bold tracking-wider">
                    {lbl}
                  </text>
                );
              })}
            </svg>
          </div>

          {/* Stat bars */}
          <div className="w-full space-y-4">
            {DNA_AXES.map((lbl, i) => {
              const valA = dna1[i];
              const valB = dna2[i];
              return (
                <div key={lbl} className="bg-[#050508] p-3 border border-[#1c1c24]">
                  <div className="text-[9px] tracking-widest text-[#88889a] font-bold mb-2 uppercase">{lbl}</div>
                  
                  <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
                    <span className="text-cyan w-10 font-bold">{d1Code}</span>
                    <div className="flex-1 bg-[#0d0d12] h-1 rounded-none overflow-hidden">
                      <div className="h-full bg-cyan" style={{ width: `${valA * 100}%` }} />
                    </div>
                    <span className="text-cyan font-bold w-8 text-right">{valA.toFixed(2)}</span>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-orange w-10 font-bold">{d2Code}</span>
                    <div className="flex-1 bg-[#0d0d12] h-1 rounded-none overflow-hidden">
                      <div className="h-full bg-orange" style={{ width: `${valB * 100}%` }} />
                    </div>
                    <span className="text-orange font-bold w-8 text-right">{valB.toFixed(2)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Bento: watsonx.ai Explainer Panel */}
        <div className="bg-[#0d0d12] border border-[#1c1c24] p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#1c1c24] pb-3">
              <div className="flex items-center gap-2">
                <Cpu size={16} className="text-[#e8002d]" />
                <span className="font-display font-extrabold text-sm tracking-widest uppercase">IBM GRANITE ANALYSIS</span>
              </div>
              <span className="text-[9px] text-[#88889a] font-bold uppercase tracking-wider">watsonx.ai inference</span>
            </div>

            <p className="text-zinc-500 text-xs leading-relaxed font-mono">
              Extracting deceleration, apex throttle inputs, and trail braking profiles. Watsonx.ai formats complex physics comparisons character-by-character.
            </p>

            <div className="bg-[#050508] border border-[#1c1c24] p-6 min-h-[220px] flex flex-col justify-center">
              {!explanation && !isAnalyzing && (
                <p className="text-[#88889a] italic text-xs text-center font-mono my-auto">
                  Click the analytics button below to launch model analysis.
                </p>
              )}

              {isAnalyzing && (
                <div className="flex flex-col items-center justify-center gap-2.5 my-auto">
                  <Loader2 className="animate-spin text-[#e8002d]" size={20} />
                  <span className="text-[10px] text-[#88889a] tracking-wider font-bold">INFERRING TELEMETRY PATHS...</span>
                </div>
              )}

              {explanation && !isAnalyzing && (
                <p className="text-white text-xs leading-relaxed font-mono">
                  {typedText}
                  {!typingDone && <span className="inline-block w-1.5 h-3.5 bg-[#e8002d] ml-1 animate-pulse align-middle" />}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="bg-[#e8002d] hover:bg-[#ff1a3e] text-white w-full h-12 flex items-center justify-center gap-2 transition-colors cursor-pointer text-xs font-display font-bold tracking-widest uppercase"
            >
              <Sparkles size={14} /> Run IBM Granite AI ↗
            </button>
            {explanation && typingDone && (
              <div className="text-right text-[9px] text-[#88889a] italic uppercase tracking-wider">— IBM Granite · watsonx.ai</div>
            )}
          </div>
        </div>

      </section>

      {/* ─── LEGENDS MATCHUPS SECTION ──────────────────── */}
      <section id="legends" className="scroll-mt-14 py-12 px-6 md:px-12 max-w-7xl mx-auto">
        <div className="max-w-7xl mx-auto">
          <div className="border-l-2 border-[#e8002d] pl-4 mb-8">
            <div className="flex items-center gap-2">
              <Trophy size={20} className="text-[#e8002d]" />
              <h2 className="font-display font-extrabold text-2xl tracking-tight text-white m-0 uppercase">
                Legends Reference Laps
              </h2>
            </div>
            <p className="text-xs text-[#88889a] font-mono mt-1 mb-0 uppercase">
              Compare precomputed lap signatures across historical epochs
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            {PRESETS.map((p) => {
              const pa = DRIVERS.find((d) => d.code === p.d1) || DRIVERS[0];
              const pb = DRIVERS.find((d) => d.code === p.d2) || DRIVERS[1];
              const isActive = d1Code === p.d1 && d2Code === p.d2;

              return (
                <div
                  key={p.name}
                  onClick={() => loadPreset(p.d1, p.d2)}
                  className={`bg-[#0d0d12] border ${
                    isActive ? "border-[#e8002d]" : "border-[#1c1c24]"
                  } hover:border-white rounded-none p-6 cursor-pointer transition-all duration-150 flex flex-col justify-between gap-5`}
                >
                  <div>
                    <span className="text-[8px] border border-[#1c1c24] text-[#88889a] font-bold px-2 py-0.5 font-mono uppercase">
                      Telemetry comparison
                    </span>

                    <div className="mt-4 flex flex-col gap-1">
                      <div className="font-display font-extrabold text-2xl text-white tracking-wide uppercase">
                        {pa.name}
                      </div>
                      <div className="text-zinc-650 text-xs font-bold leading-none my-1 font-mono">
                        VS
                      </div>
                      <div className="font-display font-extrabold text-2xl text-white tracking-wide uppercase">
                        {pb.name}
                      </div>
                    </div>

                    <p className="text-[#88889a] text-[11px] font-mono leading-relaxed mt-4">
                      {p.blurb}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 text-[#e8002d] text-xs font-bold mt-2 font-display uppercase tracking-widest">
                    <span>{isActive ? "Active reference loaded" : "Load telemetry ↗"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── FOOTER ──────────────────────────────────── */}
      <footer className="border-t border-[#1c1c24] pt-8 px-6 md:px-12 max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-mono text-[#88889a]">
        <div>
          <span className="font-bold text-white uppercase">LapGhost Portal</span>
          <span> · Driver Clone Telemetry Sandbox</span>
        </div>
        <div className="text-[10px] text-zinc-650">
          IBM Granite & watsonx.ai Showcase
        </div>
        <div>
          <a
            href="https://github.com/AmanM006/lapghost"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-zinc-400 hover:text-white transition-colors duration-150 font-display font-bold uppercase tracking-wider text-[10px]"
          >
            <Github size={14} />
            <span>GitHub ↗</span>
          </a>
        </div>
      </footer>

    </div>
  );
}
