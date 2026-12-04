# Q-DRIVE Mathematical & QUBO Formulations

## 1. Traffic Signal Optimization QUBO

### Problem Formulation
Consider an intersection with signal phases $P = \{1, \dots, N_p\}$ and discrete green time options $T = \{g_1, \dots, g_M\}$.
Decision variable:
$$x_{i, t} \in \{0, 1\} \quad \text{where } x_{i,t}=1 \iff \text{phase } i \text{ is allocated green time option } g_t$$

### Objective Cost Function
$$\min_x C_{\text{traffic}}(x) = \sum_{i \in P} \sum_{t \in T} w_i \cdot \text{Delay}_i(g_t) \cdot x_{i, t}$$
where phase delay is calculated from observed queue $q_i$ and flow rate $f_i$:
$$\text{Delay}_i(g_t) = q_i (C_{\text{cycle}} - g_t) + \frac{q_i^2}{2 f_i g_t}$$

### Quadratic Penalty Terms
1. **One-Hot Constraint**:
   $$P_{\text{one-hot}}(x) = \lambda_1 \sum_{i \in P} \left( \sum_{t \in T} x_{i, t} - 1 \right)^2$$
2. **Cycle Allocation Constraint**:
   $$P_{\text{cycle}}(x) = \lambda_2 \left( \sum_{i \in P} \sum_{t \in T} g_t x_{i, t} + Y - C_{\text{target}} \right)^2$$

### Final QUBO Matrix Representation
$$H(x) = C_{\text{traffic}}(x) + P_{\text{one-hot}}(x) + P_{\text{cycle}}(x) = x^T Q_{\text{signal}} x + c^T x$$

---

## 2. Dynamic Route Optimization QUBO

### Problem Formulation
Given directed traffic graph $G=(V, E)$ from origin $s$ to destination $d$, with edge weight $w_e = \text{Dist}_e + \alpha \cdot \text{Congestion}_e + \beta \cdot \text{Queue}_e$.
Decision variable $y_e \in \{0, 1\}$ for each edge $e \in E$.

### Objective Function
$$\min_y C_{\text{route}}(y) = \sum_{e \in E} w_e y_e$$

### Flow Conservation Penalty
$$P_{\text{flow}}(y) = \lambda_{\text{flow}} \sum_{v \in V} \left( \sum_{e \in \delta^+(v)} y_e - \sum_{e \in \delta^-(v)} y_e - b_v \right)^2$$
where $b_s = 1$, $b_d = -1$, and $b_v = 0 \ (\forall v \notin \{s, d\})$.

### Combined QUBO Matrix
$$H(y) = y^T Q_{\text{route}} y + c^T y = \sum_{e \in E} w_e y_e + P_{\text{flow}}(y)$$
