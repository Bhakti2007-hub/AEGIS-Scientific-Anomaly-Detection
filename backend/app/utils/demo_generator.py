"""Deterministic generator for AEGIS's synthetic scientific sensor dataset.

This dataset is explicitly SYNTHETIC and generated purely for demonstration,
reproducible testing, and interactive exploration without requiring an upload.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd

# Documented synthetic anomalies injected into the 480-row stream (0-indexed)
SYNTHETIC_INJECTION_NOTES: list[dict[str, object]] = [
    {"indices": [42, 43], "type": "thermal_spike", "description": "Sudden temperature excursion with coupled humidity drop."},
    {"indices": [118, 119, 120], "type": "pressure_transient", "description": "Sharp barometric pressure drop with elevated vibration."},
    {"indices": [186, 187], "type": "emi_burst", "description": "Electromagnetic interference burst across magnetic flux and spectral drift."},
    {"indices": [244], "type": "mechanical_resonance", "description": "Isolated high-amplitude mechanical vibration spike."},
    {"indices": [311, 312], "type": "multivariate_coupling_break", "description": "Elevated temperature paired simultaneously with abnormally high humidity."},
    {"indices": [368, 369, 370], "type": "sensor_drift_surge", "description": "Optical spectral drift excursion coupled with minor flux perturbation."},
    {"indices": [419, 420], "type": "thermal_cold_drop", "description": "Rapid cryogenic dip in chamber temperature with pressure oscillation."},
    {"indices": [456, 457], "type": "compound_transient", "description": "Simultaneous vibration, magnetic flux, and pressure transient."},
]


def generate_synthetic_sensor_dataset(
    output_path: Path | None = None,
    n_samples: int = 480,
    seed: int = 42,
) -> pd.DataFrame:
    """Create a realistic synthetic multi-sensor scientific time series."""
    rng = np.random.default_rng(seed)
    t = np.arange(n_samples, dtype=float)

    timestamps = pd.date_range(
        start="2026-03-01T00:00:00Z",
        periods=n_samples,
        freq="15min",
    )

    # 96 samples = 24 hours at 15-minute cadence
    diurnal = np.sin(2.0 * np.pi * (t - 20.0) / 96.0)
    slow_wave = np.cos(2.0 * np.pi * t / 320.0)

    temperature = 22.4 + 2.8 * diurnal + 0.35 * slow_wave + rng.normal(0.0, 0.38, n_samples)
    pressure = 101.32 + 0.48 * slow_wave - 0.14 * diurnal + rng.normal(0.0, 0.085, n_samples)
    humidity = 52.0 - 9.5 * diurnal + 1.4 * np.sin(2.0 * np.pi * t / 240.0) + rng.normal(0.0, 1.35, n_samples)
    magnetic_flux = 48.20 + 0.65 * np.sin(2.0 * np.pi * t / 64.0) + rng.normal(0.0, 0.19, n_samples)
    vibration = 0.42 + 0.06 * np.abs(diurnal) + rng.normal(0.0, 0.045, n_samples)
    vibration = np.clip(vibration, 0.15, None)
    spectral_drift = 1.85 + 0.28 * slow_wave + 0.12 * diurnal + rng.normal(0.0, 0.09, n_samples)

    # Inject documented abnormal scientific events (guarded for smaller custom n_samples)
    # 1. Thermal spike
    for idx, bump in [(42, 9.4), (43, 11.2)]:
        if idx < n_samples:
            temperature[idx] += bump
            humidity[idx] -= 18.0
    # 2. Pressure transient
    for idx, drop, vib in [(118, -1.65, 0.62), (119, -2.35, 0.94), (120, -1.42, 0.51)]:
        if idx < n_samples:
            pressure[idx] += drop
            vibration[idx] += vib
    # 3. EMI burst
    for idx, flux, drift in [(186, 4.9, 1.75), (187, 5.8, 2.20)]:
        if idx < n_samples:
            magnetic_flux[idx] += flux
            spectral_drift[idx] += drift
    # 4. Mechanical resonance spike
    if 244 < n_samples:
        vibration[244] += 1.48
    # 5. Multivariate coupling break (warm AND unusually humid)
    for idx in (311, 312):
        if idx < n_samples:
            temperature[idx] += 4.6
            humidity[idx] += 21.5
    # 6. Optical spectral drift surge
    for idx, drift, flux in [(368, 2.65, 1.85), (369, 3.10, 2.35), (370, 2.15, 1.50)]:
        if idx < n_samples:
            spectral_drift[idx] += drift
            magnetic_flux[idx] += flux
    # 7. Rapid cold drop
    for idx, drop, p_bump in [(419, -8.8, 0.92), (420, -10.1, 1.08)]:
        if idx < n_samples:
            temperature[idx] += drop
            pressure[idx] += p_bump
    # 8. Compound transient
    for idx, vib, flux, p_drop in [(456, 1.12, -3.9, -1.25), (457, 1.38, -4.6, -1.55)]:
        if idx < n_samples:
            vibration[idx] += vib
            magnetic_flux[idx] += flux
            pressure[idx] += p_drop

    # Round to realistic instrument precision
    df = pd.DataFrame(
        {
            "timestamp": timestamps.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "temperature_c": np.round(temperature, 3),
            "pressure_kpa": np.round(pressure, 3),
            "humidity_pct": np.round(np.clip(humidity, 5.0, 99.0), 2),
            "magnetic_flux_ut": np.round(magnetic_flux, 3),
            "vibration_mm_s": np.round(vibration, 4),
            "spectral_drift_ppm": np.round(spectral_drift, 3),
            "sensor_node": rng.choice(["NODE-ALPHA", "NODE-BETA", "NODE-GAMMA"], size=n_samples),
            "calibration_status": "NOMINAL",  # Intentionally constant to demonstrate validation
        }
    )

    # Inject a few realistic missing readings (never on injected anomaly rows)
    missing_humidity_rows = [r for r in [17, 94, 213, 345] if r < n_samples]
    missing_pressure_rows = [r for r in [63, 281, 402] if r < n_samples]
    if missing_humidity_rows:
        df.loc[missing_humidity_rows, "humidity_pct"] = np.nan
    if missing_pressure_rows:
        df.loc[missing_pressure_rows, "pressure_kpa"] = np.nan

    if output_path is not None:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(output_path, index=False)

    return df
