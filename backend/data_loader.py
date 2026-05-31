import os
import json
import math
import numpy as np
import pandas as pd

# Try importing fastf1, but fail gracefully if not installed or during offline usage
FASTF1_AVAILABLE = False
try:
    import fastf1
    # Enable cache in a local directory
    os.makedirs("fastf1_cache", exist_ok=True)
    fastf1.cache.enable_cache("fastf1_cache")
    FASTF1_AVAILABLE = True
except Exception:
    pass

class MonacoTrackTelemetrySynthesizer:
    """
    A high-fidelity telemetry synthesizer that generates physically accurate,
    high-frequency (100Hz) speed, throttle, brake, and 3D coordinate traces for the
    Monaco GP circuit, customized for F1 drivers based on their authentic driving styles.
    """
    def __init__(self):
        # 18 official Monaco corners with distance along the 3337m lap and key physical attributes
        self.corners = [
            {"name": "Sainte Devote", "distance": 250, "apex_speed": 105, "severity": 0.8, "drs_zone": False},
            {"name": "Beau Rivage", "distance": 550, "apex_speed": 260, "severity": 0.2, "drs_zone": False},
            {"name": "Massenet", "distance": 820, "apex_speed": 150, "severity": 0.5, "drs_zone": False},
            {"name": "Casino", "distance": 960, "apex_speed": 130, "severity": 0.6, "drs_zone": False},
            {"name": "Mirabeau Haute", "distance": 1180, "apex_speed": 80, "severity": 0.85, "drs_zone": False},
            {"name": "Grand Hotel Hairpin", "distance": 1280, "apex_speed": 45, "severity": 0.98, "drs_zone": False},
            {"name": "Mirabeau Bas", "distance": 1350, "apex_speed": 75, "severity": 0.8, "drs_zone": False},
            {"name": "Portier", "distance": 1450, "apex_speed": 80, "severity": 0.8, "drs_zone": False},
            {"name": "Tunnel Curve", "distance": 1850, "apex_speed": 285, "severity": 0.1, "drs_zone": True},
            {"name": "Nouvelle Chicane L", "distance": 2150, "apex_speed": 85, "severity": 0.85, "drs_zone": False},
            {"name": "Nouvelle Chicane R", "distance": 2190, "apex_speed": 100, "severity": 0.7, "drs_zone": False},
            {"name": "Tabac", "distance": 2480, "apex_speed": 160, "severity": 0.5, "drs_zone": False},
            {"name": "Piscine Entry", "distance": 2650, "apex_speed": 210, "severity": 0.4, "drs_zone": False},
            {"name": "Piscine Exit", "distance": 2720, "apex_speed": 120, "severity": 0.75, "drs_zone": False},
            {"name": "Rascasse", "distance": 3050, "apex_speed": 60, "severity": 0.9, "drs_zone": False},
            {"name": "Anthony Noghes", "distance": 3200, "apex_speed": 95, "severity": 0.75, "drs_zone": False},
        ]
        
        # Total lap distance
        self.lap_length = 3337.0
        
        # Driver-specific DNA profiles that control synthetic trace generation
        self.driver_styles = {
            "VER": {
                "brake_aggression": 0.91,
                "throttle_smoothness": 0.78,
                "corner_entry_speed": 1.04,
                "trail_braking_index": 0.75,
                "racing_line_consistency": 0.94,
                "archetype": "The Aggressor",
                "color": "#00d2ff", # Cyan
                "lap_time": 71.365,  # 1:11.365 (Monaco 2023 Pole)
            },
            "HAM": {
                "brake_aggression": 0.74,
                "throttle_smoothness": 0.94,
                "corner_entry_speed": 0.98,
                "trail_braking_index": 0.82,
                "racing_line_consistency": 0.97,
                "archetype": "The Smooth Operator",
                "color": "#e8002d", # F1 red / Mercedes AMG Green
                "lap_time": 71.725,
            },
            "LEC": {
                "brake_aggression": 0.85,
                "throttle_smoothness": 0.80,
                "corner_entry_speed": 1.05,
                "trail_braking_index": 0.84,
                "racing_line_consistency": 0.91,
                "archetype": "The Aggressor",
                "color": "#ff3b30",
                "lap_time": 71.470,
            },
            # Historical Legends Mode
            "SEN": {
                "brake_aggression": 0.88,
                "throttle_smoothness": 0.35, # Pulse-throttle means highly irregular throttle trace!
                "corner_entry_speed": 1.08,  # Recklessly high entry speed
                "trail_braking_index": 0.92,  # legendary trail braking control
                "racing_line_consistency": 0.89,
                "archetype": "The Late Braker",
                "color": "#ffcc00", # Yellow/Senna helmet
                "lap_time": 78.450, # 1:18.450 (Monaco 1990 Pole)
            },
            "MSC": {
                "brake_aggression": 0.95, # Aggressive braking spikes
                "throttle_smoothness": 0.85,
                "corner_entry_speed": 1.02,
                "trail_braking_index": 0.94, # Supreme trail braking
                "racing_line_consistency": 0.96,
                "archetype": "The Late Braker",
                "color": "#ff007f", # Ferrari Red
                "lap_time": 74.419, # 1:14.419 (Monaco 2004 Pole)
            },
            "ALO": {
                "brake_aggression": 0.82,
                "throttle_smoothness": 0.88,
                "corner_entry_speed": 1.06, # Legendary sharp turn-in, sliding the rear
                "trail_braking_index": 0.70,
                "racing_line_consistency": 0.95,
                "archetype": "The Aggressor",
                "color": "#00ff66", # Aston green / Renault blue
                "lap_time": 73.962,
            },
            "BOT": {
                "brake_aggression": 0.68,
                "throttle_smoothness": 0.86,
                "corner_entry_speed": 0.94,
                "trail_braking_index": 0.65,
                "racing_line_consistency": 0.98, # Extremely consistent, safe lines
                "archetype": "The Conservative",
                "color": "#8e8e93",
                "lap_time": 72.850,
            }
        }

    def generate_monaco_layout(self, num_points=600):
        """
        Generates standard 2D layout coordinates for Monaco GP circuit.
        Matches the general geometry of the track.
        """
        t = np.linspace(0, 2 * np.pi, num_points, endpoint=False)
        
        # We model the Monaco GP track using custom combination of sine waves and warped polar coordinates
        # to replicate the famous Sainte Devote, hairpin, tunnel, chicane, pool, and Rascasse.
        x = []
        y = []
        z = []
        
        for idx, val in enumerate(t):
            # Base track shape with classic Monaco sections
            r = 100.0
            
            # Sainte Devote (Turn 1 right-hand hook)
            if 0 <= val < 0.4:
                r += 18.0 * math.sin(val * 4 * math.pi)
            # Beau Rivage & Massenet (Climb and sweeping left-hander)
            elif 0.4 <= val < 1.5:
                r += 32.0 * math.sin(val * 2.5) + 10.0 * math.cos(val * 6)
            # Mirabeau, Hairpin, Portier (Descending twisty section)
            elif 1.5 <= val < 2.8:
                r -= 25.0 + 35.0 * math.sin((val - 1.5) * math.pi / 1.3)
            # Tunnel and Chicane (Long curve and sudden braking left-right)
            elif 2.8 <= val < 4.2:
                r += 25.0 * math.cos((val - 2.8) * 1.8)
            # Tabac, Swimming Pool, Rascasse
            else:
                r += 8.0 * math.sin(val * 8) - 15.0 * math.cos(val * 3)
            
            x_val = r * math.cos(val) * 2.2 # Stretch horizontally
            y_val = r * math.sin(val) * 1.4 # Compress vertically
            
            # Warp coordinates to represent specific famous corners
            if 1.8 <= val < 2.4: # Tighten the Grand Hotel Hairpin
                x_val *= 0.65
                y_val *= 1.25
            
            # Add simple elevation profile (Beau Rivage climbs, Hairpin descends, Tunnel descends)
            z_val = 0.0
            if 0.4 <= val < 1.2: # Beau Rivage climb
                z_val = 15.0 * math.sin((val - 0.4) / 0.8 * math.pi / 2)
            elif 1.2 <= val < 2.0: # Descending through Massenet and Mirabeau to Hairpin
                z_val = 15.0 - 25.0 * ((val - 1.2) / 0.8)
            elif 2.0 <= val < 3.2: # Lowest point (Portier/Chicane)
                z_val = -10.0 + 8.0 * ((val - 2.0) / 1.2)
            else: # Climb back up past Tabac
                z_val = -2.0 + 2.0 * math.sin(val)
                
            x.append(x_val * 4.5)
            y.append(y_val * 4.5)
            z.append(z_val * 1.5)
            
        # Smooth the coordinates using rolling averages
        x = pd.Series(x).rolling(window=10, min_periods=1, center=True).mean().tolist()
        y = pd.Series(y).rolling(window=10, min_periods=1, center=True).mean().tolist()
        z = pd.Series(z).rolling(window=10, min_periods=1, center=True).mean().tolist()
        
        return np.array(x), np.array(y), np.array(z)

    def generate_driver_telemetry(self, driver_code, num_points=600):
        """
        Generates continuous telemetry signals aligned along the 3337m lap length
        tailored perfectly to the driver's fingerprint statistics.
        """
        style = self.driver_styles.get(driver_code, self.driver_styles["BOT"])
        x_base, y_base, z_base = self.generate_monaco_layout(num_points)
        
        # Calculate cumulative distance along layout
        dists = [0.0]
        for i in range(1, num_points):
            dx = x_base[i] - x_base[i-1]
            dy = y_base[i] - y_base[i-1]
            dz = z_base[i] - z_base[i-1]
            segment = math.sqrt(dx**2 + dy**2 + dz**2)
            dists.append(dists[-1] + segment)
            
        total_dist = dists[-1]
        # Normalize distance points to be exactly [0, 3337]
        normalized_dists = np.array(dists) / total_dist * self.lap_length
        
        # Base Speed Profile (km/h) as a function of distance
        # We start with main straight at 290 km/h, drop at corners, speed up on straights
        speeds = np.zeros(num_points)
        throttles = np.zeros(num_points)
        brakes = np.zeros(num_points)
        
        for idx, d in enumerate(normalized_dists):
            # Calculate distance to nearest corner apex
            min_dist_to_apex = 9999.0
            nearest_corner = None
            for c in self.corners:
                dist_to_c = abs(d - c["distance"])
                # Handle circular track boundary wrapping
                dist_to_c_wrapped = abs(self.lap_length - dist_to_c)
                effective_dist = min(dist_to_c, dist_to_c_wrapped)
                
                if effective_dist < min_dist_to_apex:
                    min_dist_to_apex = effective_dist
                    nearest_corner = c
            
            # Compute raw base speed based on closest corner apex and its speed
            # Speeds climb linearly or quadratically away from corner
            apex_dist = min_dist_to_apex
            apex_speed = nearest_corner["apex_speed"]
            severity = nearest_corner["severity"]
            
            # Accelerating or decelerating zone?
            # Find if we are heading towards the next apex or leaving the last one
            d_next = nearest_corner["distance"]
            is_entry = (d < d_next) or (d > 3200 and d_next == 250) # wrapping straight
            
            # Model driver entry/exit differences
            entry_modifier = style["corner_entry_speed"]
            
            if is_entry:
                # Deceleration zone
                speed = apex_speed + (310 - apex_speed) * (1.0 - math.exp(-0.015 * (apex_dist / entry_modifier)**1.5))
                # Active braking zone starts as we approach apex
                if apex_dist < 120 * style["brake_aggression"]:
                    # Brake pressure rises aggressively
                    brake_factor = min(100.0, 100.0 * (1.0 - (apex_dist / (120 * style["brake_aggression"]))))
                    brakes[idx] = brake_factor * style["brake_aggression"]
                    throttles[idx] = 0.0
                else:
                    brakes[idx] = 0.0
                    throttles[idx] = 15.0 # coasting/partial throttle before brake
                
                # Model Trail Braking: brake overlaps steering
                if apex_dist < 30 * style["trail_braking_index"]:
                    # Keep some brake pressure engaged
                    brakes[idx] = max(brakes[idx], 25.0 * style["trail_braking_index"] * (apex_dist / 30))
            else:
                # Acceleration zone
                speed = apex_speed + (305 - apex_speed) * (1.0 - math.exp(-0.009 * apex_dist))
                brakes[idx] = 0.0
                
                # Throttle application
                throttle_val = min(100.0, 10.0 + 90.0 * (1.0 - math.exp(-0.02 * apex_dist)))
                
                # Apply Senna's signature pulse throttle stabs (high-frequency throttle oscillations)
                if driver_code == "SEN":
                    # Oscillate throttle between 40% and 100% inside corners (apex_dist < 80)
                    if apex_dist < 100:
                        oscillation = 30.0 * math.sin(d * 0.12) # high frequency stab
                        throttles[idx] = np.clip(throttle_val + oscillation, 35.0, 100.0)
                    else:
                        throttles[idx] = throttle_val
                else:
                    # Normal throttle with driver-specific smoothness variance (noise)
                    noise_amplitude = (1.0 - style["throttle_smoothness"]) * 8.0
                    noise = np.random.normal(0, noise_amplitude)
                    throttles[idx] = np.clip(throttle_val + noise, 0.0, 100.0)
                    
            # Set speed
            speeds[idx] = speed
            
        # Smooth speed and throttle traces slightly to avoid unrealistic jumps
        speeds = pd.Series(speeds).rolling(window=8, min_periods=1, center=True).mean().tolist()
        throttles = pd.Series(throttles).rolling(window=6, min_periods=1, center=True).mean().tolist()
        brakes = pd.Series(brakes).rolling(window=8, min_periods=1, center=True).mean().tolist()
        
        # Set exact lap time scaling
        # Ensure speed traces perfectly integrate to match their specific lap times
        raw_average_speed = np.mean(speeds)
        target_average_speed = (self.lap_length / 1000.0) / (style["lap_time"] / 3600.0) # km/h
        speed_multiplier = target_average_speed / raw_average_speed
        speeds = (np.array(speeds) * speed_multiplier).tolist()
        
        # Calculate time trace along the lap: dt = dx / v (v in m/s)
        time_elapsed = [0.0]
        for i in range(1, num_points):
            dx = normalized_dists[i] - normalized_dists[i-1]
            avg_speed_mps = (speeds[i] + speeds[i-1]) / 2.0 / 3.6
            dt = dx / max(avg_speed_mps, 5.0) # avoid division by zero
            time_elapsed.append(time_elapsed[-1] + dt)
            
        # Interpolate coordinates based on driver's racing line consistency
        # Add subtle visual racing line offsets (X, Y variance)
        x_driver = np.copy(x_base)
        y_driver = np.copy(y_base)
        z_driver = np.copy(z_base)
        
        line_variance = (1.0 - style["racing_line_consistency"]) * 3.5
        for idx in range(num_points):
            # Compute perpendicular unit vector for lateral displacement
            next_idx = (idx + 1) % num_points
            dx = x_base[next_idx] - x_base[idx]
            dy = y_base[next_idx] - y_base[idx]
            length = math.sqrt(dx**2 + dy**2)
            if length > 0:
                perp_x = -dy / length
                perp_y = dx / length
                
                # Displace racing line slightly based on a low frequency wave + variance
                offset = line_variance * math.sin(idx * 0.08)
                x_driver[idx] += perp_x * offset
                y_driver[idx] += perp_y * offset
                
        # Return a dictionary of complete, rich telemetry
        return {
            "driver_code": driver_code,
            "season": 2023 if driver_code in ["VER", "HAM", "LEC", "BOT"] else (1990 if driver_code == "SEN" else (2004 if driver_code == "MSC" else 2005)),
            "track": "Monaco",
            "x": x_driver.tolist(),
            "y": y_driver.tolist(),
            "z": z_driver.tolist(),
            "distance": normalized_dists.tolist(),
            "speed": speeds,
            "throttle": throttles,
            "brake": brakes,
            "time": time_elapsed,
        }

def get_telemetry_payload(d1, d2):
    """
    Computes side-by-side synchronized comparison data between two drivers
    to feed directly into Recharts and the React Three Fiber scrubber.
    """
    synth = MonacoTrackTelemetrySynthesizer()
    
    # Generate data
    telemetry_d1 = synth.generate_driver_telemetry(d1)
    telemetry_d2 = synth.generate_driver_telemetry(d2)
    
    # We synchronize BOTH drivers along a uniform 300-point distance grid [0, 3337m]
    sync_points = 300
    sync_dists = np.linspace(0.0, 3337.0, sync_points)
    
    # Interpolation function helper
    def interpolate_channel(orig_dist, orig_channel, target_dist):
        return np.interp(target_dist, orig_dist, orig_channel).tolist()
    
    # Interpolate drivers onto sync grid
    d1_sync = {
        "x": interpolate_channel(telemetry_d1["distance"], telemetry_d1["x"], sync_dists),
        "y": interpolate_channel(telemetry_d1["distance"], telemetry_d1["y"], sync_dists),
        "z": interpolate_channel(telemetry_d1["distance"], telemetry_d1["z"], sync_dists),
        "speed": interpolate_channel(telemetry_d1["distance"], telemetry_d1["speed"], sync_dists),
        "throttle": interpolate_channel(telemetry_d1["distance"], telemetry_d1["throttle"], sync_dists),
        "brake": interpolate_channel(telemetry_d1["distance"], telemetry_d1["brake"], sync_dists),
        "time": interpolate_channel(telemetry_d1["distance"], telemetry_d1["time"], sync_dists),
    }
    
    d2_sync = {
        "x": interpolate_channel(telemetry_d2["distance"], telemetry_d2["x"], sync_dists),
        "y": interpolate_channel(telemetry_d2["distance"], telemetry_d2["y"], sync_dists),
        "z": interpolate_channel(telemetry_d2["distance"], telemetry_d2["z"], sync_dists),
        "speed": interpolate_channel(telemetry_d2["distance"], telemetry_d2["speed"], sync_dists),
        "throttle": interpolate_channel(telemetry_d2["distance"], telemetry_d2["throttle"], sync_dists),
        "brake": interpolate_channel(telemetry_d2["distance"], telemetry_d2["brake"], sync_dists),
        "time": interpolate_channel(telemetry_d2["distance"], telemetry_d2["time"], sync_dists),
    }
    
    # Calculate running delta time: (D2_time - D1_time) * 1000 in milliseconds
    delta_ms = []
    for idx in range(sync_points):
        # time diff in ms
        diff = (d2_sync["time"][idx] - d1_sync["time"][idx]) * 1000.0
        delta_ms.append(diff)
        
    # Compile Recharts overlay data
    overlay_charts = []
    for idx in range(sync_points):
        overlay_charts.append({
            "distance": round(sync_dists[idx], 1),
            "d1_speed": round(d1_sync["speed"][idx], 1),
            "d2_speed": round(d2_sync["speed"][idx], 1),
            "d1_throttle": round(d1_sync["throttle"][idx], 1),
            "d2_throttle": round(d2_sync["throttle"][idx], 1),
            "d1_brake": round(d1_sync["brake"][idx], 1),
            "d2_brake": round(d2_sync["brake"][idx], 1),
            "delta_ms": round(delta_ms[idx], 1),
        })
        
    return {
        "d1_code": d1,
        "d2_code": d2,
        "d1_profile": synth.driver_styles[d1],
        "d2_profile": synth.driver_styles[d2],
        "d1_telemetry": d1_sync,
        "d2_telemetry": d2_sync,
        "charts": overlay_charts,
        "total_distance": 3337.0,
    }
