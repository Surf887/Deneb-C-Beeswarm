# Deneb-CBeeswarm

A production Vega 5 beeswarm chart specification for Power BI Deneb, visualizing cost predictability and forecast drift across 700+ oil & gas capital projects.

## What it does

- **Outcome Deviation mode** — Shows EAC vs sanctioned funding (ln ratio, displayed as %). Identifies which project cohorts overrun and by how much.
- **Forecast Drift mode** — Shows mean absolute forecast revision per project. Identifies forecast stability and which cohorts churn through revisions.
- **Cohort-aware** — Year of sanction on the x-axis. Median outcome/drift per cohort as a connecting line. Projects below 70% complete are quarantined.
- **90–110% tolerance band** — Your business rule: projects outside this band are colour-coded (Under/Within/Over/Severe).
- **Colour-contrast hardened** — All text meets WCAG AA (axis labels, legend). Bubble fills meet the 3:1 graphical-object threshold.
- **Cross-filter capable** — Integrates with Power BI selection; focus labels show top projects by exposure.

## Files

- **cohort-predictability-beeswarm.vega.json** — The Vega spec. Bind to your data and paste into a Deneb visual.
- **predictability-sample-data.xlsx** — 720 projects, 7,088 snapshots. Four sheets: ReadMe, Projects, Snapshots, CohortCheck. Use for testing before your real data.
- **validate-spec.mjs** — Headless Node.js validation harness. Run `npm install vega && node validate-spec.mjs` to check rendering.
- **preview-*.png** — Screenshots of the chart in three modes: full interactive, report (4 labels), and drift mode.

## Quick start

### In Power BI / Deneb

1. Create a table with columns: `ProjectId`, `ProjectName`, `SanctionYear`, `SanctionedCost`, `PctComplete`, and one of:
   - `OutcomeDeviation` (pre-computed as ln(TEC/approved))
   - `ForecastDrift` (mean absolute forecast revision)
2. Paste `cohort-predictability-beeswarm.vega.json` into a Deneb custom visual.
3. Bind the five required fields to the Values well. **Set all numerics to "Don't summarize".**

The spec resolves column names flexibly:
- **Case-insensitive:** `ProjectId`, `PROJECTID`, `projectid`
- **Snowflake UPPERCASE:** `PROJECTID`, `SANCTIONYEAR`
- **Power BI prefixes:** `Sum of SanctionedCost`, `Average of PctComplete`
- **Raw source columns:** If you bind `GATE_1_FINAL_REVIEW`, `TEC_FORECAST_USD`, `CURRENT_APPROVED_FUNDING_USD`, the spec derives the rest.

### Field resolution precedence

1. **MetricValue** / **MetricName** (if you've built DAX measures with a disconnected slicer for mode switching)
2. **OutcomeDeviation** / **ForecastDrift** (raw columns, any case variant)
3. **Raw source columns** (e.g., `GATE_1_FINAL_REVIEW`, `TEC_FORECAST_USD`) — the spec computes SanctionYear, OutcomeDeviation, and ForecastDrift on the fly.

## Signals to tune

All in the `signals` block. Edit values, not expressions.

### Essential

- **toleranceRatioHi** / **toleranceRatioLo** — Your acceptable band (default 1.10 / 0.90 = ±10%). Set to your business rule.
- **minCohortN** — Cohorts with fewer projects than this get flagged as unreliable and break the median line (default 8).
- **maturityThreshold** — Gate 1 projects below this %complete are quarantined as "Not yet comparable" (default 0.70).
- **autoDomain** — `false` for report pages (pinned axis, month-to-month comparable). `true` for exploration (axis follows the filtered data).
- **printMode** — `false` for interactive (8 focus labels). `true` for reports (4 labels, non-focus bubbles dim to 20% opacity).
- **fontScale** — Scales all text 1.0 = current; 1.15–1.3 for half-width or projected tiles.

### Layout

- **plotTop** — Height reserved above the plot for a heading (default 34px). Set to 8 if your heading is outside the visual.
- **labelGutter** — Right-hand space reserved for focus labels (default 128px).
- **focusCount** — Number of projects to label (default 8, must be ≤ row count of focus data).

## Data requirements

### Minimum fields

| Field | Type | Notes |
|---|---|---|
| ProjectId | String | Unique per project. If duplicates, projects are dropped from the chart with a warning. |
| ProjectName | String | Shown in focus labels and tooltips. |
| SanctionYear | Int | Year the project was funded. Or `GATE_1_FINAL_REVIEW` / `GATE_1_PLAN_FINAL_REVIEW` (spec derives the year). |
| SanctionedCost | Decimal | Sanctioned budget (USD or your currency). Denominator of the outcome ratio. |
| PctComplete | Decimal | Schedule progress (0–1). Projects < maturityThreshold get quarantined. |
| OutcomeDeviation or ForecastDrift | Decimal | Pre-computed, or sourced from raw TEC/approved columns. |

### Recommended (for correct supplement handling)

- **ORIGINAL_APPROVED_FUNDING_USD** — Earliest approved budget at or after the full-funding gate. If not supplied, the basis note warns that overruns are understated (deviation mode) or drift is inflated (drift mode) due to mid-life supplements.

### Optional (for drift calculation)

- **TEC_FORECAST_USD** — Total estimated cost forecast. If supplied with `CURRENT_APPROVED_FUNDING_USD`, the spec recomputes outcome deviation on the fly.

## Important notes

### Outcome Deviation

The metric is `ln(TEC/approved)` stored internally, displayed as a true percentage via `exp(v)−1`. A +500% deviation is stored as `ln(6.0) = 1.79`, not 5.0. This compression (symlog scale) lets you see both ±10% (around zero) and ±500% (in the tail) on the same chart.

- **Positive:** Over budget.
- **Negative:** Under budget.
- **Neutral band:** ±10% of sanctioned (90–110%).

### Forecast Drift

The metric is the **mean absolute change in the log ratio per reporting period**, not the arithmetic mean. A `driftThreshold` of 0.10 means ~10.5% relative movement, not 10.0%.

- **Stable:** < 0.10 (revisions < ~10.5%).
- **Revising:** 0.10–0.25.
- **Volatile:** > 0.25 (major mid-life course corrections).

### Cohort maturity

Projects sanctioned recently (2025, 2026 in the sample) sit in a beige quarantine band labeled **"Not yet comparable"** if < 70% complete. Their median line breaks. This prevents the maturity artefact — newer projects naturally read as on-budget because they haven't had time to overrun. **Do not read cohort medians from the quarantine zone.**

Tune `maturityThreshold` based on your project timelines. 0.70 (70% complete) assumes a typical multi-year project. If yours run 2–3 years on average, consider 0.50–0.60.

### Funding basis

If your current-approved-funding column includes approved supplements after full funding, the deviation metric **under-reports overruns** — a project can run 30% over but read as on-budget if a 30% supplement was approved.

**Fix:** Expose the earliest approved budget at or after the full-funding gate as `ORIGINAL_APPROVED_FUNDING_USD`. The spec measures against that automatically. You can see the supplement ratio in the tooltip (`Supplement vs original`).

### Duplicate ProjectIds

If a project appears multiple times in your source view (e.g., joined to a per-reporting-period snapshot table without aggregating to project grain first), the spec **drops all instances** of that project with a warning. This prevents one project from appearing as four bubbles and corrupting the swarm and median.

**Fix:** Aggregate to one row per project in your data source before binding.

## Customization

### Colours

In the `marks` > `projectDot` → `encode` → `update` → `fill`, the colour scale references `colourBand`, which is computed from the metric value. The scale `colour` defines the four outcomes (favourable/neutral/adverse/severe) and three drifts (low/mid/high). Edit the signal definitions for `colFavourable`, `colNeutral`, `colAdverse`, `colSevere`, `driftLow`, `driftMid`, `driftHigh`.

All colours are defined as signals at the top of the spec for easy tuning.

### Theme colours

- **themeInk** — Text colour for labels and titles (default #22201C, ~black).
- **themeMuted** — Text colour for axes and secondary labels (default #5A5450, brown-grey, meets WCAG AA).
- **themeGrid** — Gridline colour (default #E8E6E1).

### Y-axis ticks

Pinned to round percentages in log space: −50, −25, −10, 0, +10, +25, +50, +100, +200, +500. To change: edit the `values` signal on the left axis.

## Validation

```bash
npm install vega
node validate-spec.mjs
```

Outputs per-mode rendering statistics (bubbles, off-scale, clamped, reproducibility).

## Known limitations

- **No wheel zoom.** Wheel events inside a Power BI visual fight the report canvas scroll. Use `autoDomain: true` on an exploration page instead — filtering plus axis auto-fit is the zoom.
- **No Forecast Drift without a time series.** If you don't have a per-reporting-period snapshot table, pre-compute drift elsewhere or use Outcome Deviation only.
- **Symlog scale assumes positive ratios.** Projects with zero or negative sanctioned cost will cause NaN. Data quality gate recommends cost > $0.

## Author notes

Built as a production-grade tool for oil & gas capital project controls, integrating AACE TCM standards, IPA/CII benchmarking, and Monte Carlo QCRA/QSRA insights into a single interactive chart. Deterministic layout (no force simulation), cross-filter capable, and hardened for accessibility and report legibility.

---

Questions? See the `usermeta` block in the JSON for detailed documentation on every subsystem.
