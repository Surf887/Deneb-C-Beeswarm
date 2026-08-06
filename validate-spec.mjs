/**
 * Headless validation for the cohort predictability spec.
 *
 * Catches expression parse errors, schema violations, namespace collisions and
 * runtime failures without the Deneb round-trip. Also reports the things you
 * actually need to tune: bin occupancy, slot clamping, off-scale counts and
 * which cohorts trip the quarantine band.
 *
 *   npm install vega
 *   node validate-spec.mjs <spec.json> <data.json> [width] [height]
 *
 * <data.json> is an array of row objects carrying the fields the spec expects:
 *   ProjectId, ProjectName, SanctionYear, SanctionedCost,
 *   MetricValue, MetricName, PctComplete
 *
 * Export those from the Projects sheet of the sample workbook, or from Power BI
 * itself via the Deneb data pane. Run it once per metric mode - MetricName is
 * what flips the spec's geometry, so a single run only proves one branch works.
 */

import * as vega from 'vega';
import fs from 'fs';

const [specPath, dataPath, w = 600, h = 360] = process.argv.slice(2);
if (!specPath || !dataPath) {
  console.error('usage: node validate-spec.mjs <spec.json> <data.json> [width] [height]');
  process.exit(1);
}

const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const rows = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

// Deneb injects rows into the dataset named "dataset" and controls the viewport,
// so emulate both rather than trusting the spec's own sizing.
const target = spec.data.find(d => d.name === 'dataset');
if (!target) { console.error('FAIL: no data set named "dataset"'); process.exit(1); }
target.values = rows;
spec.width = Number(w);
spec.height = Number(h);
delete spec.autosize;

let view;
try {
  view = new vega.View(vega.parse(spec), { renderer: 'none' });
  view.warn = (...a) => console.warn('  [warn]', ...a);
  await view.runAsync();
} catch (e) {
  console.error(`FAIL  ${e.message}`);
  process.exit(1);
}

const pts = view.data('points');
const focus = view.data('focus');
const cap = Math.floor(view.signal('bandHalf') / view.signal('dotSpacingPx')) * 2 + 1;

const occ = new Map();
for (const d of pts) {
  const k = `${d.SanctionYear}|${d.binIdx}`;
  occ.set(k, (occ.get(k) || 0) + 1);
}
const busiest = Math.max(...occ.values());
const clamped = pts.filter(d => d.isCrowded).length;
const offScale = pts.filter(d => d.isOffScale).length;

console.log(`PASS  ${view.signal('metricName')}  ${spec.width}x${spec.height}`);
console.log(`  rows in / plotted      ${rows.length} / ${pts.length}`);
console.log(`  y domain               ${view.signal('yMin')} to ${view.signal('yMax')}`);
console.log(`  bins occupied          ${occ.size}`);
console.log(`  slots per bin          ${cap}   (busiest bin holds ${busiest})`);
console.log(`  clamped to column edge ${clamped}${clamped ? '  <-- raise dotBinPx resolution or lower dotSpacingPx' : ''}`);
console.log(`  off-scale (triangles)  ${offScale}`);
console.log(`  quarantined cohorts    ${view.data('quarantine').map(d => d.SanctionYear).join(', ') || 'none'}`);
console.log(`  focus labels           ${focus.length}`);
for (const d of focus) {
  console.log(`    ${String(d.exposureRank).padStart(2)}. ${d.ProjectName.padEnd(30)} ` +
              `${(d.MetricValue * 100).toFixed(1).padStart(7)}%  ` +
              `$${(d.SanctionedCost / 1e6).toFixed(0)}M`);
}

// Determinism: identical input must give identical layout.
const fingerprint = v => v.data('points')
  .map(d => `${d.ProjectId}:${d.xPx.toFixed(3)}:${d.yPx.toFixed(3)}`).join('|');
const a = fingerprint(view);
const view2 = new vega.View(vega.parse(spec), { renderer: 'none' });
await view2.runAsync();
console.log(`  layout reproducible    ${a === fingerprint(view2) ? 'yes' : 'NO - layout is not deterministic'}`);
