import os
import json
import asyncio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Manual .env loader to avoid external dependencies
def load_env():
    for path in [".env", "../.env", "backend/.env"]:
        if os.path.exists(path):
            with open(path, "r") as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#"):
                        continue
                    parts = line.split("=", 1)
                    if len(parts) == 2:
                        key = parts[0].strip()
                        val = parts[1].strip()
                        if (val.startswith('"') and val.endswith('"')) or (val.startswith("'") and val.endswith("'")):
                            val = val[1:-1]
                        os.environ[key] = val
            break

load_env()

# Import local backend modules
from backend.data_loader import MonacoTrackTelemetrySynthesizer, get_telemetry_payload
from backend.fingerprint import DNAClusteringModel, calculate_fingerprint
from backend.granite_explainer import IBMGraniteExplainer

app = FastAPI(title="LAPGHOST F1 Telemetry API", version="1.0.0")

# Setup CORS so Next.js can communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize clustering model and explainer
dna_model = DNAClusteringModel()
explainer = IBMGraniteExplainer()

# Pre-train KMeans model on server startup
@app.on_event("startup")
async def startup_event():
    print("Initializing LAPGHOST ML models...")
    dna_model.load_model()
    print("LAPGHOST Machine Learning DNA model loaded successfully.")
    
    # Save the precomputed fallback JSON for the Monaco 2023 Hamilton vs Verstappen matchup
    os.makedirs("demo/precomputed", exist_ok=True)
    fallback_path = "demo/precomputed/monaco_2023_HAM_VER.json"
    if not os.path.exists(fallback_path):
        print("Generating precomputed fallback comparison JSON...")
        payload = get_telemetry_payload("HAM", "VER")
        with open(fallback_path, "w") as f:
            json.dump(payload, f, indent=2)
        print(f"Precomputed fallback saved to {fallback_path}")

@app.get("/drivers")
async def get_drivers():
    """
    Returns available drivers and seasons, including historical legends.
    """
    synth = MonacoTrackTelemetrySynthesizer()
    drivers_list = []
    for code, style in synth.driver_styles.items():
        drivers_list.append({
            "code": code,
            "season": style["season"],
            "lap_time": style["lap_time"],
            "archetype": style["archetype"],
            "color": style["color"]
        })
    return drivers_list

@app.get("/fingerprint/{driver}/{year}/{track}")
async def get_fingerprint(driver: str, year: int, track: str):
    """
    Computes and returns the DriverProfile including the 5 DNA metrics.
    """
    synth = MonacoTrackTelemetrySynthesizer()
    driver = driver.upper()
    if driver not in synth.driver_styles:
        raise HTTPException(status_code=404, detail="Driver profile not found")
    
    # Generate telemetry
    telemetry = synth.generate_driver_telemetry(driver)
    # Extract 5 DNA metrics
    metrics = calculate_fingerprint(telemetry)
    # Classify archetype using KMeans
    archetype = dna_model.predict_archetype(metrics)
    
    return {
        "driver_code": driver,
        "season": year,
        "track": track,
        "metrics": metrics,
        "archetype": archetype,
        "color": synth.driver_styles[driver]["color"]
    }

@app.get("/compare/{d1}/{d2}/{year}/{track}")
async def compare_drivers(d1: str, d2: str, year: int, track: str):
    """
    Computes full side-by-side comparison payload between two drivers.
    Returns synchronized coordinate arrays, charts, and profiles.
    """
    d1 = d1.upper()
    d2 = d2.upper()
    synth = MonacoTrackTelemetrySynthesizer()
    
    if d1 not in synth.driver_styles or d2 not in synth.driver_styles:
        raise HTTPException(status_code=404, detail="One or both drivers not found")
        
    # Check for precomputed fallback path to avoid server computational load if requested
    if d1 == "HAM" and d2 == "VER" and year == 2023 and track.lower() == "monaco":
        fallback_path = "demo/precomputed/monaco_2023_HAM_VER.json"
        if os.path.exists(fallback_path):
            try:
                with open(fallback_path, "r") as f:
                    return json.load(f)
            except Exception:
                pass
                
    # Otherwise, calculate on the fly
    return get_telemetry_payload(d1, d2)

@app.get("/explain/{d1}/{d2}/{year}/{track}")
async def explain_telemetry(d1: str, d2: str, year: int, track: str):
    """
    Triggers IBM Granite to analyze and explain style differences in plain English.
    """
    d1 = d1.upper()
    d2 = d2.upper()
    synth = MonacoTrackTelemetrySynthesizer()
    
    if d1 not in synth.driver_styles or d2 not in synth.driver_styles:
        raise HTTPException(status_code=404, detail="One or both drivers not found")
        
    p1 = synth.driver_styles[d1]
    p2 = synth.driver_styles[d2]
    
    analysis = explainer.explain_differences(d1, d2, year, track, p1, p2)
    return {"explanation": analysis}

@app.websocket("/ghost/{d1}/{d2}/{year}/{track}")
async def websocket_ghost_stream(websocket: WebSocket, d1: str, d2: str, year: int, track: str):
    """
    WebSocket endpoint that streams synchronized 30fps telemetry frames
    for both ghosts to animate simultaneously in the frontend.
    """
    await websocket.accept()
    d1 = d1.upper()
    d2 = d2.upper()
    
    synth = MonacoTrackTelemetrySynthesizer()
    if d1 not in synth.driver_styles or d2 not in synth.driver_styles:
        await websocket.close(code=1008)
        return
        
    try:
        # Get comparison payload
        payload = get_telemetry_payload(d1, d2)
        d1_tel = payload["d1_telemetry"]
        d2_tel = payload["d2_telemetry"]
        charts = payload["charts"]
        
        num_points = len(charts)
        index = 0
        
        # Stream telemetry frames in a loop
        while True:
            frame = {
                "index": index,
                "distance": charts[index]["distance"],
                "d1_pos": {
                    "x": d1_tel["x"][index],
                    "y": d1_tel["y"][index],
                    "z": d1_tel["z"][index],
                    "speed": d1_tel["speed"][index],
                    "throttle": d1_tel["throttle"][index],
                    "brake": d1_tel["brake"][index]
                },
                "d2_pos": {
                    "x": d2_tel["x"][index],
                    "y": d2_tel["y"][index],
                    "z": d2_tel["z"][index],
                    "speed": d2_tel["speed"][index],
                    "throttle": d2_tel["throttle"][index],
                    "brake": d2_tel["brake"][index]
                },
                "delta_ms": charts[index]["delta_ms"]
            }
            
            # Send JSON frame
            await websocket.send_json(frame)
            
            # Increment and wrap index for continuous racing
            index = (index + 1) % num_points
            
            # Sleep to match 30fps (approx 33.3ms)
            await asyncio.sleep(0.033)
            
    except WebSocketDisconnect:
        print(f"WebSocket client disconnected for {d1} vs {d2}")
    except Exception as e:
        print(f"WebSocket error: {e}")
        await websocket.close()
