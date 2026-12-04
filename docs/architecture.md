# Q-DRIVE System Architecture & Pipeline Specification

## 1. High-Level System Architecture

```
USER
  |
  v
WEB APPLICATION (React.js + Vite + Tailwind CSS)
  |
  v
REST API GATEWAY (FastAPI)
  |
  +----------------------+----------------------+
  |                      |                      |
IMAGE UPLOAD           VIDEO UPLOAD           DEMO PRESETS
  |                      |                      |
  v                      v                      v
YOLO DETECTION         YOLO DETECTION        TRAFFIC NETWORK
  |                      |                      |
  |                      v                      |
  |                 BYTE-TRACK                  |
  |                      |                      |
  v                      v                      v
TRAFFIC FEATURE EXTRACTION (Density, Flow, Queue, Congestion)
  |
  v
TRAFFIC NETWORK MODEL (Graph Nodes & Edges)
  |
  +----------------------+----------------------+
  |                                             |
  v                                             v
CLASSICAL OPTIMIZER                       QUBO FORMULATOR
(Exact Brute-Force / SciPy MILP /          (Penalty Matrices for
 Dijkstra Shortest Path)                   Signal & Route Problems)
  |                                             |
  |                                             v
  |                                       QAOA MODULE
  |                                       (Qiskit Aer Simulator)
  |                                             |
  +----------------------+----------------------+
                         |
                         v
                 RESULT COMPARISON (Objective, Runtime, Qubits, Feasibility)
                         |
                         v
                 DASHBOARD & VISUALIZATIONS
```

---

## 2. Component Specifications

### 2.1 Computer Vision Module (`/backend/app/vision/`)
- **Detection Engine**: Integrates Ultralytics YOLOv8 for vehicle object detection and OpenCV computer vision contour fallback.
- **Class Categories**: Car, Bus, Truck, Motorcycle, Bicycle. Low-confidence objects are labeled as `unknown`.
- **Tracking Subsystem**: `EuclideanVehicleTracker` maintains unique vehicle IDs across video frames, preventing double counting and calculating directional vectors.
- **Derived Metrics**:
  - Vehicle Density: Bounding box area ratio relative to frame resolution.
  - Flow Rate: $\frac{\text{Unique Vehicles}}{\text{Observation Time (Minutes)}}$.
  - Estimated Queue Length: $N_{\text{vehicles}} \times L_{\text{avg}} \times \text{Density}$.

### 2.2 Optimization Engine Core (`/backend/app/optimization/`)
- **Classical Baselines**:
  - Exact Solver: Brute-force enumeration of signal phase combinations.
  - SciPy SLSQP: Continuous constrained optimization.
  - Dijkstra: Dynamic weighted graph routing.
- **QUBO Formulator**:
  - Signal allocation: One-hot selection per phase with total cycle duration constraints.
  - Dynamic routing: Flow conservation penalties across directed graph nodes.
- **QAOA Engine**:
  - Qiskit Aer quantum simulator running parameterized quantum circuits.
  - Variational optimizer (COBYLA) updating $(\gamma, \beta)$ parameters.
