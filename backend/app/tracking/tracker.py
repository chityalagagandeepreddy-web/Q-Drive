import math
from typing import Dict, List, Tuple, Any

class EuclideanVehicleTracker:
    def __init__(self, max_disappeared: int = 8, max_distance: float = 90.0):
        self.next_object_id = 1
        self.objects = {}  # ID -> (cx, cy)
        self.disappeared = {}  # ID -> count
        self.trajectories = {}  # ID -> list of (cx, cy)
        self.object_labels = {}  # ID -> vehicle class label
        self.max_disappeared = max_disappeared
        self.max_distance = max_distance

    def register(self, centroid: Tuple[int, int], label: str = "car"):
        self.objects[self.next_object_id] = centroid
        self.disappeared[self.next_object_id] = 0
        self.trajectories[self.next_object_id] = [centroid]
        self.object_labels[self.next_object_id] = label
        self.next_object_id += 1

    def deregister(self, object_id: int):
        del self.objects[object_id]
        del self.disappeared[object_id]

    def update(self, rects: List[List[int]], labels: List[str] = None) -> Dict[int, Tuple[int, int]]:
        if labels is None:
            labels = ["car"] * len(rects)

        if len(rects) == 0:
            for object_id in list(self.disappeared.keys()):
                self.disappeared[object_id] += 1
                if self.disappeared[object_id] > self.max_disappeared:
                    self.deregister(object_id)
            return self.objects

        input_centroids = []
        for (x1, y1, x2, y2) in rects:
            cx = int((x1 + x2) / 2.0)
            cy = int((y1 + y2) / 2.0)
            input_centroids.append((cx, cy))

        if len(self.objects) == 0:
            for idx, centroid in enumerate(input_centroids):
                self.register(centroid, labels[idx] if idx < len(labels) else "car")
        else:
            object_ids = list(self.objects.keys())
            object_centroids = list(self.objects.values())

            D = []
            for oc in object_centroids:
                row = []
                for ic in input_centroids:
                    dist = math.hypot(oc[0] - ic[0], oc[1] - ic[1])
                    row.append(dist)
                D.append(row)

            used_rows = set()
            used_cols = set()

            for _ in range(len(object_ids)):
                min_val = float("inf")
                min_row, min_col = -1, -1
                for r in range(len(object_ids)):
                    if r in used_rows: continue
                    for c in range(len(input_centroids)):
                        if c in used_cols: continue
                        if D[r][c] < min_val:
                            min_val = D[r][c]
                            min_row, min_col = r, c

                if min_val > self.max_distance or min_row == -1:
                    break

                object_id = object_ids[min_row]
                self.objects[object_id] = input_centroids[min_col]
                self.trajectories[object_id].append(input_centroids[min_col])
                self.disappeared[object_id] = 0
                used_rows.add(min_row)
                used_cols.add(min_col)

            for r in range(len(object_ids)):
                if r not in used_rows:
                    object_id = object_ids[r]
                    self.disappeared[object_id] += 1
                    if self.disappeared[object_id] > self.max_disappeared:
                        self.deregister(object_id)

            for c in range(len(input_centroids)):
                if c not in used_cols:
                    self.register(input_centroids[c], labels[c] if c < len(labels) else "car")

        return self.objects

    def get_trajectories(self) -> Dict[int, List[Tuple[int, int]]]:
        return self.trajectories

    def estimate_direction(self, object_id: int) -> str:
        traj = self.trajectories.get(object_id, [])
        if len(traj) < 2:
            return "STATIONARY"
        dx = traj[-1][0] - traj[0][0]
        dy = traj[-1][1] - traj[0][1]
        
        if abs(dx) > abs(dy):
            return "EASTBOUND" if dx > 0 else "WESTBOUND"
        else:
            return "SOUTHBOUND" if dy > 0 else "NORTHBOUND"
