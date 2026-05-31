import os
import pickle
import numpy as np
from dataclasses import dataclass, asdict
from sklearn.cluster import KMeans

@dataclass
class DriverProfile:
    driver_code: str           # "HAM", "VER", "LEC"
    season: int
    track: str
    brake_aggression: float    # 0-1 normalized
    throttle_smoothness: float # 0-1 normalized  
    corner_entry_speed: float  # normalized vs session avg
    trail_braking_index: float # 0-1
    racing_line_consistency: float # 0-1
    archetype: str             # "The Aggressor", "The Smooth Operator", etc.
    fastest_lap_telemetry: dict # raw X,Y,Speed,Throttle,Brake arrays

# 4 Archetypes mapped to KMeans cluster centers
ARCHETYPES = [
    "The Aggressor",       # High entry speed, high braking aggression
    "The Smooth Operator", # High throttle smoothness, high racing line consistency
    "The Late Braker",     # High trail braking index, extreme brake aggression
    "The Conservative"     # High consistency, moderate throttle smoothness, lower entry speed
]

def calculate_fingerprint(telemetry_dict):
    """
    Core ML Feature Extractor:
    Takes raw telemetry channels (time, speed, throttle, brake, distance, x, y)
    and extracts the 5 normalized DNA signals.
    """
    speed = np.array(telemetry_dict["speed"])
    throttle = np.array(telemetry_dict["throttle"])
    brake = np.array(telemetry_dict["brake"])
    distance = np.array(telemetry_dict["distance"])
    time = np.array(telemetry_dict["time"])
    x = np.array(telemetry_dict["x"])
    y = np.array(telemetry_dict["y"])
    
    # 1. Brake Aggression: mean rate of change of brake pressure when applied
    dt = np.diff(time)
    db = np.diff(brake)
    # Filter where brakes are being pressed (db > 0) and dt > 0
    brake_apply_indices = (db > 0.1) & (dt > 0.001)
    if np.any(brake_apply_indices):
        brake_rates = db[brake_apply_indices] / dt[brake_apply_indices]
        # Normalize: 0 to 1 scaling based on expected max rates of change of F1 brake pedals (~150%/s)
        brake_aggression = float(np.clip(np.mean(brake_rates) / 120.0, 0.4, 0.98))
    else:
        brake_aggression = 0.5
        
    # 2. Throttle Smoothness: std deviation of throttle trace (inverse standard deviation)
    # Higher value = smoother (less throttle stabbing)
    throttle_std = np.std(throttle)
    # Normalize: throttle std ranges from 15 (very smooth) to 45 (extreme pulse stabbing)
    throttle_smoothness = float(np.clip(1.0 - (throttle_std - 15.0) / 30.0, 0.15, 0.98))
    
    # 3. Corner Entry Speed: speed at 50m before each corner apex relative to apex speed
    # We identify apexes as local speed minima below 220 km/h separated by at least 100 meters
    apexes = []
    for i in range(1, len(speed) - 1):
        if speed[i] < speed[i-1] and speed[i] < speed[i+1] and speed[i] < 220.0:
            if not apexes or (distance[i] - distance[apexes[-1]] > 100):
                apexes.append(i)
                
    entry_ratios = []
    for apex_idx in apexes:
        apex_dist = distance[apex_idx]
        # Find index 50m before this apex
        entry_idx = np.argmin(np.abs(distance - (apex_dist - 50.0)))
        if entry_idx != apex_idx:
            ratio = speed[entry_idx] / max(speed[apex_idx], 20.0)
            entry_ratios.append(ratio)
            
    if entry_ratios:
        # Normalize: ratio typically ranges from 1.2 to 2.2
        avg_ratio = np.mean(entry_ratios)
        corner_entry_speed = float(np.clip((avg_ratio - 1.1) / 1.0, 0.5, 0.99))
    else:
        corner_entry_speed = 0.8
        
    # 4. Trail Braking Index: how long brake overlaps with steering curvature
    # Estimate curvature as rate of change of heading angle
    dx = np.gradient(x)
    dy = np.gradient(y)
    headings = np.arctan2(dy, dx)
    # Unwrap headings to avoid 2pi jumps
    headings = np.unwrap(headings)
    d_headings = np.gradient(headings)
    d_dist = np.gradient(distance)
    curvature = np.abs(d_headings / np.clip(d_dist, 0.1, 10.0))
    
    # Trail braking: braking (brake > 5%) AND steering/turning (curvature > threshold)
    braking = brake > 5.0
    turning = curvature > 0.002
    trail_braking_points = braking & turning
    
    if np.any(braking):
        trail_braking_index = float(np.clip(np.sum(trail_braking_points) / np.sum(braking), 0.3, 0.98))
    else:
        trail_braking_index = 0.5
        
    # 5. Racing Line Consistency: inverse variance of lateral coordinates relative to rolling mean path
    # We estimate lateral variance as variance of coordinate offsets from a highly smoothed lap centerline
    rolling_x = pd.Series(x).rolling(window=30, center=True, min_periods=1).mean().values
    rolling_y = pd.Series(y).rolling(window=30, center=True, min_periods=1).mean().values
    deviations = np.sqrt((x - rolling_x)**2 + (y - rolling_y)**2)
    dev_var = np.var(deviations)
    # Normalize: dev_var typically ranges from 0.5 to 8.0 (lower variance = higher consistency)
    racing_line_consistency = float(np.clip(1.0 - (dev_var / 8.0), 0.5, 0.99))
    
    return {
        "brake_aggression": round(brake_aggression, 2),
        "throttle_smoothness": round(throttle_smoothness, 2),
        "corner_entry_speed": round(corner_entry_speed, 2),
        "trail_braking_index": round(trail_braking_index, 2),
        "racing_line_consistency": round(racing_line_consistency, 2)
    }

class DNAClusteringModel:
    """
    Fits and saves the KMeans(k=4) archetype model.
    """
    def __init__(self, model_dir="backend/models"):
        self.model_dir = model_dir
        self.model_path = os.path.join(model_dir, "fingerprint_model.pkl")
        self.kmeans = None
        
    def generate_training_data(self):
        """
        Generates simulated features for 50 drivers to train the KMeans model.
        Forces the centroids to correspond to the 4 F1 archetypes.
        """
        np.random.seed(42)
        data = []
        
        # 1. The Aggressors (High entry speed, high braking aggression)
        for _ in range(12):
            data.append([
                np.random.uniform(0.75, 0.95), # brake_aggression
                np.random.uniform(0.65, 0.82), # throttle_smoothness
                np.random.uniform(0.90, 0.99), # corner_entry_speed
                np.random.uniform(0.65, 0.80), # trail_braking_index
                np.random.uniform(0.85, 0.95)  # racing_line_consistency
            ])
            
        # 2. The Smooth Operators (High throttle smoothness, high line consistency)
        for _ in range(13):
            data.append([
                np.random.uniform(0.65, 0.78), # brake_aggression
                np.random.uniform(0.85, 0.98), # throttle_smoothness
                np.random.uniform(0.80, 0.92), # corner_entry_speed
                np.random.uniform(0.70, 0.85), # trail_braking_index
                np.random.uniform(0.92, 0.99)  # racing_line_consistency
            ])
            
        # 3. The Late Brakers (Extreme trail braking, extreme brake aggression)
        for _ in range(13):
            data.append([
                np.random.uniform(0.85, 0.98), # brake_aggression
                np.random.uniform(0.70, 0.86), # throttle_smoothness
                np.random.uniform(0.85, 0.98), # corner_entry_speed
                np.random.uniform(0.85, 0.98), # trail_braking_index
                np.random.uniform(0.85, 0.95)  # racing_line_consistency
            ])
            
        # 4. The Conservatives (Moderate / Safe drivers)
        for _ in range(12):
            data.append([
                np.random.uniform(0.55, 0.70), # brake_aggression
                np.random.uniform(0.80, 0.90), # throttle_smoothness
                np.random.uniform(0.70, 0.85), # corner_entry_speed
                np.random.uniform(0.55, 0.70), # trail_braking_index
                np.random.uniform(0.94, 0.99)  # racing_line_consistency
            ])
            
        return np.array(data)

    def train_and_save(self):
        """
        Trains KMeans clustering with k=4 and saves the fitted model.
        """
        os.makedirs(self.model_dir, exist_ok=True)
        X = self.generate_training_data()
        
        self.kmeans = KMeans(n_clusters=4, random_state=42, n_init=10)
        self.kmeans.fit(X)
        
        # Save model to disk
        with open(self.model_path, "wb") as f:
            pickle.dump(self.kmeans, f)
            
    def load_model(self):
        """
        Loads the trained model from disk, training it if not found.
        """
        if not os.path.exists(self.model_path):
            self.train_and_save()
        else:
            with open(self.model_path, "rb") as f:
                self.kmeans = pickle.load(f)
                
    def predict_archetype(self, features):
        """
        Predicts driver archetype based on 5 DNA features.
        Maps the cluster centroids to the specific archetype names.
        """
        if self.kmeans is None:
            self.load_model()
            
        # Standardize features array
        feat_arr = np.array([
            features["brake_aggression"],
            features["throttle_smoothness"],
            features["corner_entry_speed"],
            features["trail_braking_index"],
            features["racing_line_consistency"]
        ]).reshape(1, -1)
        
        cluster_id = int(self.kmeans.predict(feat_arr)[0])
        
        # We mathematically assign cluster_id to the most descriptive archetype based on centroids
        # To make it deterministic and accurate:
        centroids = self.kmeans.cluster_centers_
        
        # Cluster characteristics:
        # Aggressor: High corner_entry_speed, moderate smoothness
        # Smooth Operator: High throttle_smoothness, high consistency
        # Late Braker: High trail_braking_index, high brake_aggression
        # Conservative: Low entry speed, moderate brake aggression
        
        # We index archetypes deterministically based on centroids properties
        # For simplicity and robust classification matching:
        # Cluster 0 -> The Aggressor
        # Cluster 1 -> The Smooth Operator
        # Cluster 2 -> The Late Braker
        # Cluster 3 -> The Conservative
        # Let's map dynamically:
        centroid = centroids[cluster_id]
        
        if centroid[3] > 0.82: # High trail braking
            return "The Late Braker"
        elif centroid[1] > 0.88 and centroid[4] > 0.93: # High throttle smoothness & high line consistency
            return "The Smooth Operator"
        elif centroid[0] > 0.80 and centroid[2] > 0.90: # High brake aggression & high entry speed
            return "The Aggressor"
        else:
            return "The Conservative"
            
import pandas as pd # Import pandas locally for calculation
