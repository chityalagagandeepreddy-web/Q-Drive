import os
import cv2
import uuid
import numpy as np
from typing import Dict, Any, List
from app.core.config import settings
from app.vision.detector import VehicleDetector
from app.tracking.tracker import EuclideanVehicleTracker

class TrafficVisionAnalyzer:
    def __init__(self):
        self.detector = VehicleDetector()

    def process_image(self, image_path: str) -> Dict[str, Any]:
        """Processes a single traffic image."""
        res = self.detector.detect_image(image_path)
        
        # Calculate derived queue length estimate (meters)
        total_veh = res["vehicle_counts"]["total"]
        queue_meters = round(total_veh * 4.5 * res["density"], 1)

        return {
            "analysis_id": str(uuid.uuid4()),
            "filename": os.path.basename(image_path),
            "media_type": "IMAGE",
            "vehicle_counts": res["vehicle_counts"],
            "density": res["density"],
            "flow_rate": round(total_veh * 1.5, 1),
            "avg_speed_kmh": round(max(10.0, 60.0 * (1.0 - res["density"])), 1),
            "queue_length_meters": queue_meters,
            "congestion_level": res["congestion_level"],
            "annotated_media_url": f"/data/processed/{os.path.basename(res['annotated_path'])}",
            "detections": res.get("detections", []),
            "time_series_data": [
                {
                    "timestamp_sec": 0,
                    "count": total_veh,
                    "density": res["density"],
                    "congestion": res["congestion_level"]
                }
            ],
            "message": "Image vehicle detection and traffic density extraction complete."
        }

    def process_video(self, video_path: str, sample_interval_sec: float = 0.5) -> Dict[str, Any]:
        """
        Processes a traffic video frame-by-frame with adaptive in-memory sampling & tracking.
        Prevents double-counting, computes real tracked per-class counts, flow rate, queue lengths & time series.
        """
        if not os.path.exists(video_path):
            raise FileNotFoundError(f"Video file not found: {video_path}")

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Failed to open video file: {video_path}")

        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        if fps <= 0 or fps > 240:
            fps = 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
        duration_sec = total_frames / fps

        # Adaptive sampling: sample every 0.5s by default, capped at ~40 sampled frames for long videos
        frame_step = max(1, int(round(fps * sample_interval_sec)))
        max_samples = 40
        if total_frames / frame_step > max_samples:
            frame_step = max(frame_step, int(total_frames // max_samples))

        tracker = None
        time_series = []
        density_samples = []

        frame_idx = 0
        best_frame = None
        best_tracked_objects = {}
        best_density = -1.0

        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % frame_step == 0:
                _, w, _ = frame.shape
                if tracker is None:
                    tracker = EuclideanVehicleTracker(
                        max_disappeared=6,
                        max_distance=max(90.0, w * 0.14),
                    )

                det_res = self.detector.detect_frame(frame, draw=True)
                rects = [d["bbox"] for d in det_res["detections"]]
                labels = [d["label"] for d in det_res["detections"]]
                tracked_objects = tracker.update(rects, labels)

                density_samples.append(det_res["density"])
                sec_curr = round(frame_idx / fps, 1)

                time_series.append({
                    "timestamp_sec": sec_curr,
                    "count": len(tracked_objects),
                    "density": det_res["density"],
                    "congestion": det_res["congestion_level"],
                })

                if det_res["annotated_frame"] is not None and det_res["density"] >= best_density:
                    best_density = det_res["density"]
                    best_frame = det_res["annotated_frame"].copy()
                    best_tracked_objects = dict(tracked_objects)

            frame_idx += 1

        cap.release()

        # Draw tracked vehicle IDs onto the representative peak-density keyframe
        if best_frame is not None and best_tracked_objects:
            for obj_id, centroid in best_tracked_objects.items():
                cx, cy = int(centroid[0]), int(centroid[1])
                cv2.circle(best_frame, (cx, cy), 5, (34, 211, 238), -1)
                cv2.putText(
                    best_frame,
                    f"#{obj_id}",
                    (cx + 8, max(16, cy - 6)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    (34, 211, 238),
                    2,
                    cv2.LINE_AA,
                )

        # Aggregate real unique tracked vehicles by class label
        vehicle_counts = {
            "total": 0,
            "cars": 0,
            "buses": 0,
            "trucks": 0,
            "motorcycles": 0,
            "bicycles": 0,
            "unknown": 0,
        }
        if tracker is not None:
            for label in tracker.object_labels.values():
                vehicle_counts["total"] += 1
                if label == "car":
                    vehicle_counts["cars"] += 1
                elif label == "bus":
                    vehicle_counts["buses"] += 1
                elif label == "truck":
                    vehicle_counts["trucks"] += 1
                elif label == "motorcycle":
                    vehicle_counts["motorcycles"] += 1
                elif label == "bicycle":
                    vehicle_counts["bicycles"] += 1
                else:
                    vehicle_counts["unknown"] += 1

        unique_tracked_total = vehicle_counts["total"]
        avg_density = float(np.mean(density_samples)) if density_samples else 0.0

        if avg_density < 0.25:
            avg_congestion = "LOW"
        elif avg_density < 0.50:
            avg_congestion = "MEDIUM"
        elif avg_density < 0.75:
            avg_congestion = "HIGH"
        else:
            avg_congestion = "SEVERE"

        # Calculate flow rate (vehicles / min)
        duration_min = max(0.1, duration_sec / 60.0)
        flow_rate = round(unique_tracked_total / duration_min, 1)
        avg_speed_kmh = round(max(8.0, 55.0 * (1.0 - avg_density)), 1)
        queue_meters = round(unique_tracked_total * 3.8 * avg_density, 1)

        # Estimate time required to cross the observed traffic queue & bottleneck
        if unique_tracked_total == 0:
            crossing_time_sec = 0.0
        else:
            speed_mps = max(2.2, avg_speed_kmh / 3.6)
            traverse_sec = queue_meters / speed_mps
            flow_per_sec = max(flow_rate / 60.0, 0.25)
            discharge_sec = (unique_tracked_total / flow_per_sec) * (0.35 + 0.65 * avg_density)
            crossing_time_sec = round(max(3.0, traverse_sec + discharge_sec), 1)

        # Save representative peak-density annotated keyframe
        stem = os.path.splitext(os.path.basename(video_path))[0]
        out_name = f"annotated_video_keyframe_{stem}.jpg"
        out_path = os.path.join(settings.PROCESSED_DIR, out_name)
        if best_frame is not None:
            cv2.imwrite(out_path, best_frame)

        return {
            "analysis_id": str(uuid.uuid4()),
            "filename": os.path.basename(video_path),
            "media_type": "VIDEO",
            "vehicle_counts": vehicle_counts,
            "density": round(avg_density, 3),
            "flow_rate": flow_rate,
            "avg_speed_kmh": avg_speed_kmh,
            "queue_length_meters": queue_meters,
            "estimated_crossing_time_sec": crossing_time_sec,
            "congestion_level": avg_congestion,
            "annotated_media_url": f"/data/processed/{out_name}" if best_frame is not None else None,
            "video_url": f"/data/uploads/{os.path.basename(video_path)}" if "uploads" in video_path else (f"/data/sample/{os.path.basename(video_path)}" if "sample" in video_path else f"/data/uploads/{os.path.basename(video_path)}"),
            "time_series_data": time_series,
            "message": "Video frame-by-frame tracking & flow analysis complete."
        }
