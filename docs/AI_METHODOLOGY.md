# ElderCare — AI Methodology & Limitations

## 1. Philosophy: Explainable, Individualized, Non-Diagnostic

ElderCare does **not** use demographic averages or opaque anomaly scores. Every calculation runs exclusively on an individual resident's own historical routine and reports the exact statistical evidence behind every alert.

## 2. Personalized Baseline Learning (`src/lib/ai/baseline.ts`)

- Cohorts are split into **weekday** and **weekend** days whenever ≥3 days exist per cohort.
- Core non-parametric metrics per dimension (wake-up time, sleep cue, daily events, meals, kitchen, fridge, bathroom, movement, transitions, nighttime visits, longest daytime inactivity):
  - **Median**, **Q1**, **Q3**, **IQR** (`Q3 - Q1`), **MAD** (`median(|x_i - median(x)|)`), and **Tukey fences** (`Q1 - k·IQR`, `Q3 + k·IQR`).
- **Data Sufficiency Indicator:**
  - `< 7 days`: `insufficient` (alerts downgraded with wider uncertainty)
  - `7–13 days`: `emerging` (provisional baseline)
  - `14+ days`: `established`

## 3. Short-Term Anomaly Detection (`src/lib/ai/anomaly.ts`)

The target day is evaluated against *prior* days only (preventing an anomaly from polluting its own baseline):
- **Iglewicz–Hoaglin Robust Z-Score:** `z = 0.6745 × (x − median) / MAD` (with safe fallback to `IQR / 1.349` or floor scale when `MAD = 0`).
- **Delayed Wake-Up:** Triggered when `observed − cohort_median ≥ delayedWakeMinutes` (or `≥45 min` with `z ≥ robustZThreshold`).
- **Repeated Activity Burst:** Sliding window (`repeatedBurstWindowMin`, default 90 min) checking clustered bathroom/hallway transitions.
- **Missing Expected Meal:** Compares kitchen/appliance meal cues against cohort median, corroborated with refrigerator contact count.
- **Extended Daytime Inactivity & Explicit Inactivity Events:** Flags gaps above Tukey upper fence or explicitly ingested `inactivity_alert` events.

## 4. LOTAR — Long-Term Behavioural Trend Analysis (`src/lib/ai/lotar.ts`)

Compares a configurable recent sliding window (`7`, `15`, or `30` days; default **15 days**) against the preceding historical window:
- **Routine Regularity Index:** Cosine similarity between each day's 24-hour activity vector and the baseline mean 24-hour profile (0–100%).
- **Daily Trend Slope:** Ordinary Least Squares linear slope per day across the recent window.
- **Effect Size:** Cohen's `d` comparing recent vs baseline means.
- **Persistence:** Percentage of days outside Tukey IQR fences + longest consecutive anomalous streak.
- **4-Tier Classification:**
  1. `temporary_variation`
  2. `repeated_short_term_anomaly`
  3. `persistent_behavioural_deviation`
  4. `potential_long_term_decline`

## 5. False-Positive Mitigation

- Temporal persistence separates single-day off-routines from multi-week drift.
- Multi-source corroboration boosts confidence only when ≥2 independent adapters agree.
- Active context flags (`long_shower`, `meditation`, `visitors`, `routine_change`, `travel`, `rest_day`) transparently downgrade expected deviations while logging the suppression reason.

## 6. Known Limitations & Clinical Caution

- Passive sensors cannot detect guests vs. residents, food consumption, mood, medication ingestion, or medical conditions.
- Eating outside the home, travel, or power outages can look like reduced indoor activity.
- Synthetic demonstration data illustrates algorithm behaviour and is **not** clinical validation.
- Future LSTM / Hierarchical HMM models (stubbed in `ai-service/lotar_engine.py`) require consented, ethically approved longitudinal multi-home datasets before deployment.
