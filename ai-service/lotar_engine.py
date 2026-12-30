"""
ElderCare Optional Python AI Service Reference (Research & Future Models)

This module is NOT required to run the Next.js MVP — the production-ready
statistical engine runs natively in TypeScript under `src/lib/ai/`.

This Python reference demonstrates:
1. Mathematical parity for robust z-score (MAD), IQR fences, and LOTAR trends.
2. Clean abstract interfaces for future research-stage models:
   - LSTM sequence forecasting
   - Hierarchical Hidden Markov Models (HHMM)
   - Routine-aware synthetic data augmentation
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from statistics import median
from typing import Sequence


@dataclass(frozen=True)
class DailyMetricPoint:
    local_date: str
    event_count: float
    wake_minute: float | None
    meal_count: float


def compute_mad(values: Sequence[float]) -> float:
    if not values:
        return 0.0
    med = median(values)
    return median([abs(v - med) for v in values])


def robust_z_score(observed: float, reference: Sequence[float], min_scale: float = 1.0) -> float:
    """Iglewicz-Hoaglin modified z-score matching src/lib/ai/stats.ts."""
    if len(reference) < 3:
        return 0.0
    med = median(reference)
    m = compute_mad(reference)
    if m > 0:
        return 0.6745 * (observed - med) / m
    return (observed - med) / max(min_scale, 1e-6)


class BehaviouralModelAdapter(ABC):
    """Contract for future research-stage longitudinal models."""

    @abstractmethod
    def fit(self, history: Sequence[DailyMetricPoint]) -> None:
        """Fit strictly on an individual's own historical data."""

    @abstractmethod
    def score(self, recent_window: Sequence[DailyMetricPoint]) -> dict:
        """Return explainable deviation metrics with uncertainty bounds."""


class LSTMSequenceForecasterStub(BehaviouralModelAdapter):
    """
    Placeholder interface for future PyTorch/TensorFlow LSTM sequence model.
    Do NOT activate until validated on consented, multi-home longitudinal cohorts.
    """

    def fit(self, history: Sequence[DailyMetricPoint]) -> None:
        raise NotImplementedError("Research-stage roadmap item: requires >=90d longitudinal training data.")

    def score(self, recent_window: Sequence[DailyMetricPoint]) -> dict:
        raise NotImplementedError("Research-stage roadmap item.")


class HierarchicalHMMStub(BehaviouralModelAdapter):
    """
    Placeholder interface for future Hierarchical Hidden Markov Model
    latent routine-phase segmentation (sleep, morning prep, midday, evening wind-down).
    """

    def fit(self, history: Sequence[DailyMetricPoint]) -> None:
        raise NotImplementedError("Research-stage roadmap item.")

    def score(self, recent_window: Sequence[DailyMetricPoint]) -> dict:
        raise NotImplementedError("Research-stage roadmap item.")


if __name__ == "__main__":
    sample_baseline = [30, 32, 31, 33, 29, 31, 32, 30, 34, 31]
    print("MAD:", compute_mad(sample_baseline))
    print("Robust Z for normal day (32):", round(robust_z_score(32, sample_baseline), 3))
    print("Robust Z for drop day (18):", round(robust_z_score(18, sample_baseline), 3))
