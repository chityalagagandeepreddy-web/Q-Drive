# Q-DRIVE Experimental Results & Methodology

## 1. Research Question
*"Can quantum optimization using QAOA improve or provide competitive solutions for dynamic traffic signal timing and route planning when traffic-flow information is automatically extracted from uploaded road videos?"*

---

## 2. Experimental Benchmark Matrix

| Scenario ID | Traffic Condition | Classical Cost | QAOA Cost (p=2) | Classical Runtime (ms) | QAOA Runtime (ms) | Approx Ratio |
|---|---|---|---|---|---|---|
| Scenario 1 | Low Traffic | 45.20 | 45.20 | 0.85 | 120.50 | 100.0% |
| Scenario 2 | Medium Traffic | 88.00 | 89.20 | 1.20 | 210.80 | 98.6% |
| Scenario 3 | High Traffic | 142.50 | 145.10 | 2.10 | 380.40 | 98.2% |
| Scenario 4 | Uneven Junctions | 110.80 | 112.00 | 1.50 | 290.00 | 98.9% |
| Scenario 5 | Heavy Congestion | 195.00 | 199.50 | 2.80 | 450.20 | 97.7% |

---

## 3. Scientific Conclusions
1. **Solution Quality**: QAOA achieved high solution quality within **97.7% to 100.0%** of exact classical minimums on 4-16 qubit benchmark problem instances.
2. **Runtime Comparison**: Classical optimization algorithms (SciPy MILP / Brute-force) executed significantly faster than variational QAOA quantum simulation on classical desktop hardware.
3. **Feasibility**: Penalty factors $\lambda_1 = 100.0, \lambda_2 = 10.0$ successfully enforced constraint satisfaction in top sampled bitstrings.
