# Q-DRIVE: Quantum-Enhanced Dynamic Traffic and Route Optimization Using Video-Based Vehicle Detection

> *"Smarter Traffic. Faster Routes. Powered by Quantum Optimization."*

Q-DRIVE is a software-only intelligent traffic optimization platform developed as a final-year B.Tech Capstone Project. It combines Computer Vision (YOLO + ByteTrack) for vehicle detection and flow extraction with Classical Optimization and Quantum Approximate Optimization Algorithm (QAOA) using Qiskit.

---

## Key Features

- **Computer Vision Vehicle Detection**: Processes uploaded traffic images and videos to count, classify, and track vehicles across frames.
- **Traffic Feature Extraction**: Computes vehicle density, flow rate (veh/min), direction, queue length, average speed, and congestion levels.
- **Graph-Based Traffic Network**: Models intersections as nodes and road links as weighted edges.
- **QUBO Formulation**: Formulates traffic signal timing and dynamic route planning into Quadratic Unconstrained Binary Optimization problems.
- **QAOA Quantum Optimization**: Solves QUBO instances using Qiskit Aer local quantum simulator.
- **Classical Baselines**: Compares QAOA solution quality, runtime, and feasibility against Exact Brute-Force, SciPy MILP, and Dijkstra shortest-path algorithms.
- **Single-Click Demo Mode**: Runs end-to-end computer vision and quantum optimization benchmarks instantly using pre-packaged sample media.

---

## Installation & Setup

### Requirements
- Python 3.11+
- Node.js v18+ & npm

### Backend Setup
1. Navigate to `backend/` directory:
   ```bash
   cd backend
   python -m venv .venv
   ```
2. Activate Virtual Environment:
   - Windows:
     ```bash
     .venv\Scripts\activate
     ```
   - Linux/macOS:
     ```bash
     source .venv/bin/activate
     ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run FastAPI Server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```

### Frontend Setup
1. Navigate to `frontend/` directory:
   ```bash
   cd frontend
   npm install
   ```
2. Start Development Server:
   ```bash
   npm run dev
   ```
3. Open Web Dashboard in browser:
   `http://localhost:3000`

---

## API Documentation

- Swagger Interactive UI: `http://localhost:8000/docs`
- Key Endpoints:
  - `POST /api/upload`: Upload image/video media
  - `POST /api/analyze/image`: Detect vehicles & calculate density
  - `POST /api/analyze/video`: Frame-by-frame vehicle tracking & flow rate
  - `POST /api/optimize/signal/classical`: Classical signal solver
  - `POST /api/optimize/signal/qaoa`: Qiskit QAOA signal solver
  - `POST /api/compare`: Classical vs QAOA comparative benchmark
  - `GET /api/demo/run`: Instant single-click demonstration

---

## Research Questions & Limitations

### Central Research Question
*"Can quantum optimization using QAOA improve or provide competitive solutions for dynamic traffic signal timing and route planning when traffic-flow information is automatically extracted from uploaded road videos?"*

### Acknowledged Limitations
- Camera angle and lighting affect detection accuracy.
- Single video feeds observe individual intersections; network models represent multi-node cities.
- QAOA is parameterized for small-scale QUBO instances (4–16 qubits) executable on local quantum simulators.
- No artificial quantum advantage is claimed; empirical metrics are reported transparently.

---

## License & Credits
Developed for B.Tech CSE Academic Capstone Demonstration using Qiskit, OpenCV, Ultralytics YOLO, and FastAPI.
