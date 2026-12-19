# Sample Synthetic Scientific Dataset

AEGIS ships with a **deterministic, clearly labelled synthetic dataset** stored at:

`backend/datasets/synthetic_atmospheric_sensor_telemetry.csv`

It is **not real laboratory or field telemetry**. It is generated programmatically by `backend/app/utils/demo_generator.py` (`seed=42`) so anyone cloning the repository can test the full anomaly detection workflow without supplying a file first.

## Schema (480 rows × 9 columns, 15-minute cadence)

| Column | Type | Role | Description |
| ------ | ---- | ---- | ----------- |
| `timestamp` | ISO-8601 UTC | Time axis | 5 days (`2026-03-01T00:00:00Z` – `2026-03-05T23:45:00Z`) |
| `temperature_c` | numeric | Feature | Diurnal sinusoidal cycle (~22.4 °C ± 2.8 °C) + noise |
| `pressure_kpa` | numeric | Feature | Barometric wave (~101.32 kPa) with 3 missing values (`NaN`) |
| `humidity_pct` | numeric | Feature | Inverse-coupled diurnal cycle (~52%) with 4 missing values (`NaN`) |
| `magnetic_flux_ut` | numeric | Feature | Ambient baseline (~48.2 µT) with harmonic modulation |
| `vibration_mm_s` | numeric | Feature | Low-level mechanical noise (~0.42 mm/s) |
| `spectral_drift_ppm` | numeric | Feature | Optical sensor drift baseline (~1.85 ppm) |
| `sensor_node` | categorical | Excluded | Non-numeric metadata (`NODE-ALPHA`, `NODE-BETA`, `NODE-GAMMA`) |
| `calibration_status` | constant | Excluded | Constant `NOMINAL` string to verify zero-variance exclusion |

## Deliberately Injected Abnormal Observations (0-indexed row IDs)

- **42–43**: Thermal spike paired with sharp humidity drop.
- **118–120**: Barometric pressure transient with elevated vibration.
- **186–187**: Electromagnetic interference burst (magnetic flux + spectral drift).
- **244**: Isolated mechanical resonance vibration spike.
- **311–312**: Multivariate coupling break (elevated temperature AND abnormally high humidity simultaneously).
- **368–370**: Optical spectral drift surge coupled with flux perturbation.
- **419–420**: Rapid cold drop with pressure oscillation.
- **456–457**: Compound transient across vibration, magnetic flux, and pressure.
