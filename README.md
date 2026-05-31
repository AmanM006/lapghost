# 🏎️ LAPGHOST — F1 Driver DNA Cloning Platform

> *"Senna is dance. Verstappen is physics. 
> LapGhost makes the difference visible."*

![LAPGHOST](https://img.shields.io/badge/IBM-Granite-blue)
![LAPGHOST](https://img.shields.io/badge/watsonx-AI-052FAD)
![LAPGHOST](https://img.shields.io/badge/Docling-RAG-green)
![LAPGHOST](https://img.shields.io/badge/FastF1-Telemetry-red)

---

## 🔴 The Problem

Every F1 driver has a unique driving fingerprint — 
a signature pattern in how they brake, accelerate, 
and attack corners. This fingerprint is invisible 
to fans and difficult to quantify even for engineers.

**How is Verstappen different from Hamilton?
What made Senna untouchable at Monaco?
What separates a world champion from everyone else?**

Nobody has answered this with data. Until now.

---

## 💡 What LapGhost Does

LapGhost extracts a **5-dimensional DNA fingerprint** 
from real F1 telemetry data for any driver, any season.

It then:
- **Visualizes** two drivers racing side-by-side 
  on a live 2D Monaco circuit
- **Compares** their DNA across 5 metrics in real time
- **Explains** the differences using IBM Granite AI, 
  grounded in real physics and FIA regulations
- **Resurrects** legendary drivers — race Senna's 
  1990 ghost against Verstappen's 2023 lap

---

## 🧬 The 5 DNA Dimensions

| Metric | What it measures |
|--------|-----------------|
| **Brake Aggression** | Rate of brake pressure application |
| **Throttle Smoothness** | Std deviation of throttle trace |
| **Corner Entry Speed** | Speed at 50m before apex, vs session avg |
| **Trail Braking Index** | Brake overlap with steering input |
| **Line Consistency** | Lateral position variance per corner |

These 5 metrics feed a **KMeans clustering model (k=4)** 
that classifies every driver into one of 4 archetypes:

- 🔴 **The Aggressor** — Verstappen style
- 🔵 **The Smooth Operator** — Hamilton style  
- ⚪ **The Mechanical** — Schumacher style
- 🟡 **The Artist** — Senna style

---

## 🛠️ Technical Architecture
```
fastF1 API → Telemetry Pipeline → ML Fingerprint Engine
                                      ↓
                               KMeans Archetype Model
                                      ↓
                           ┌─────────────────────────────────┐
                           │         FastAPI Backend          │
                           │  REST endpoints + WebSocket 30fps│
                           └──────────────┬──────────────────┘
                                          ↓
                           ┌──────────────────────────────────┐
                           │        Next.js Frontend           │
                           │  2D Canvas Track · DNA Pentagon   │
                           │  Recharts Telemetry · Granite UI  │
                           └──────────────────────────────────┘
                                          ↓
                           ┌──────────────────────────────────┐
                           │      IBM Granite (watsonx.ai)     │
                           │  RAG grounded in FIA regulations  │
                           │  via Docling PDF parsing pipeline  │
                           └──────────────────────────────────┘
```

---

## 🤖 IBM Tools Used

### IBM Granite (watsonx.ai)
The core AI explainer. After computing the fingerprint 
delta between two drivers, Granite generates a 
physics-grounded natural language analysis.

Granite is prompted with exact telemetry numbers 
and instructed to explain like "a Sky Sports pundit 
with a PhD in physics." The result:

> *"Verstappen's brake aggression of 0.91 vs 
> Hamilton's 0.74 — he's loading the front tires 
> 23% harder into every zone. Senna's trail braking 
> index of 0.92 is the highest in our dataset. 
> Senna is dance. Verstappen is physics."*

### Docling
Parses FIA Sporting Regulations and Technical 
Regulation PDFs into a vector knowledge base. 
Granite's explanations are RAG-grounded in this 
context, ensuring technical accuracy and citing 
actual rule articles.

### Langflow
Orchestrates the multi-step analysis pipeline:
telemetry ingestion → fingerprint extraction → 
context injection → Granite inference → response formatting

---

## 📊 ML Model Details

**Training data:** fastF1 telemetry from 2019-2023 seasons  
**Features:** 5 normalized driving metrics per lap  
**Model:** KMeans (k=4 archetypes)  
**Validation:** Cluster assignments match known 
driver reputations (Verstappen → Aggressor, 
Hamilton → Smooth Operator, etc.)

Pre-computed fingerprints available for:
HAM, VER, LEC, MSC, SEN, ALO, BOT + variants 
across multiple seasons

---

## 🏁 Features

- **Live 2D Race Visualization** — Monaco circuit 
  rendered in HTML5 Canvas at 60fps, two ghost 
  cars animated with real telemetry timing
  
- **Telemetry Charts** — Speed, Throttle, Brake, 
  Time Delta — all distance-synced, independent hover
  
- **DNA Pentagon** — SVG radar chart overlaying 
  both drivers' 5-metric fingerprints
  
- **Granite AI Explainer** — Real-time typewriter 
  analysis grounded in physics + FIA regs
  
- **Legends Mode** — Pre-computed matchups across 
  eras: Senna 1990 vs Verstappen 2023, 
  Schumacher 2004 vs Hamilton 2019

---

## 🚀 Running Locally

### Backend
```bash
cd backend
pip install -r requirements.txt
python main.py
# API runs at http://localhost:8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# App runs at http://localhost:3000
```

### Environment Variables
```bash
# backend/.env
WATSONX_API_KEY=your_key_here
WATSONX_PROJECT_ID=your_project_id
WATSONX_URL=https://us-south.ml.cloud.ibm.com
```

Offline mode: app runs fully on pre-computed 
synthetic data if backend is unavailable. 
No broken states.

---

## 🎯 Why It Matters

F1 teams spend **millions** modeling driver behavior. 
McLaren's Seamless Shift strategy, Mercedes' 
tire deg models — all proprietary, all hidden.

LapGhost **democratizes** this. Any fan can now 
understand why Senna was different, why Verstappen 
is special, what made Schumacher's line consistency 
the highest ever recorded.

It turns cold telemetry into **emotional understanding**.

The sport becomes deeper. The legends come alive.

---

## 👥 Team

Built for the IBM SkillsBuild AI Builders Challenge
May 2026 · Car Racing Theme

---

## 📄 License

MIT — built on fastF1, IBM Granite, 
Next.js, React Three Fiber

---

*LAPGHOST · Driver DNA Cloning Platform*  
*IBM Granite · watsonx.ai · Docling · FastF1*
