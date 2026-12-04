import os
import cv2
import numpy as np
import pytest
from app.vision.detector import VehicleDetector
from app.tracking.tracker import EuclideanVehicleTracker
from app.vision.analyzer import TrafficVisionAnalyzer
from app.core.config import settings

def test_detector_synthetic_image(tmp_path):
    # Create synthetic test image with shapes
    img = np.zeros((400, 600, 3), dtype=np.uint8)
    cv2.rectangle(img, (50, 50), (150, 100), (255, 255, 255), -1)
    cv2.rectangle(img, (200, 200), (350, 300), (255, 255, 255), -1)
    
    test_file = str(tmp_path / "test_traffic.jpg")
    cv2.imwrite(test_file, img)
    
    detector = VehicleDetector()
    res = detector.detect_image(test_file)
    
    assert "vehicle_counts" in res
    assert "density" in res
    assert "congestion_level" in res
    assert res["density"] >= 0.0

def test_euclidean_tracker():
    tracker = EuclideanVehicleTracker()
    rects1 = [[10, 10, 50, 50], [100, 100, 150, 150]]
    objects1 = tracker.update(rects1)
    assert len(objects1) == 2
    
    rects2 = [[12, 12, 52, 52], [102, 102, 152, 152]]
    objects2 = tracker.update(rects2)
    assert len(objects2) == 2
    assert tracker.next_object_id - 1 == 2

def test_vision_analyzer(tmp_path):
    img = np.zeros((300, 300, 3), dtype=np.uint8)
    test_file = str(tmp_path / "test_analyzer.jpg")
    cv2.imwrite(test_file, img)
    
    analyzer = TrafficVisionAnalyzer()
    res = analyzer.process_image(test_file)
    
    assert res["media_type"] == "IMAGE"
    assert "vehicle_counts" in res
    assert "queue_length_meters" in res
