from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class OptimizationRequest(BaseModel):
    analysis_id: Optional[str] = None
    problem_type: str = "SIGNAL"  # "SIGNAL" or "ROUTE"
    qaoa_p_depth: int = Field(default=2, ge=1, le=10)
    qaoa_shots: int = Field(default=1024, ge=100, le=10000)
    num_qubits: Optional[int] = 4
    start_node: Optional[str] = "A"
    target_node: Optional[str] = "F"
    scenario: Optional[str] = "MEDIUM_TRAFFIC"

class ClassicalResult(BaseModel):
    objective_value: float
    runtime_ms: float
    feasibility: bool
    solution: Dict[str, Any]

class QAOAResult(BaseModel):
    objective_value: float
    runtime_ms: float
    feasibility: bool
    repaired: bool
    circuit_depth: int
    num_qubits: int
    shots: int
    solution: Dict[str, Any]
    bitstring: str

class OptimizationComparisonResponse(BaseModel):
    run_id: str
    problem_type: str
    classical: ClassicalResult
    qaoa: QAOAResult
    approximation_ratio: float
    recommendation: Dict[str, Any]
    summary_message: str
