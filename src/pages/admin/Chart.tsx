// Learners who started and who finished, week by week: two lines, with the exact numbers on hover and as a table.
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { num, shortDay } from './parts';

type Point = { week: string; started: number; finished: number };
const W = 760, H = 320, L = 44, R = 100, T = 16, B = 34;

/** A round number at or above the largest value, so the top grid line is easy to read. */
function ceiling(max: number) {
  if (max <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [1, 2, 4, 5, 10]) if (max <= m * step) return m * step;
  return 10 * step;
}

export function WeekChart({ series }: { series: Point[] }) {
  const [at, setAt] = useState<number | null>(null);
  const n = series.length, last = n - 1;
  const top = ceiling(Math.max(1, ...series.map((p) => Math.max(p.started, p.finished))));
  const x = (i: number) => L + (n > 1 ? (i * (W - L - R)) / last : 0);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const path = (key: 'started' | 'finished') => 'M' + series.map((p, i) => `${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(' L');
  const empty = series.every((p) => !p.started && !p.finished);
  const labelEvery = Math.max(1, Math.ceil(n / 5));
  // keep the two end labels apart when the lines end close together
  const endS = y(series[last]?.started ?? 0), endF0 = y(series[last]?.finished ?? 0);
  const endF = Math.abs(endF0 - endS) < 34 ? endS + (endF0 >= endS ? 34 : -34) : endF0;
  const move = (e: PointerEvent) => {
    const box = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setAt(Math.max(0, Math.min(last, Math.round(((px - L) / (W - L - R)) * last))));
  };
  const p = at === null ? null : series[at];
  const summary = t('Learners who started and who finished, per week. In the last week {s} started and {f} finished.', { s: series[last]?.started ?? 0, f: series[last]?.finished ?? 0 });
  return (
    <div class="ad-chart">
      <div class="legend" aria-hidden="true"><span><i class="a" />Started</span><span><i class="b" />Finished</span></div>
      <div class="plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} onPointerMove={move} onPointerLeave={() => setAt(null)}>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => <g><line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} class="grid" /><text x={L - 10} y={y(top * f) + 4} text-anchor="end">{num(Math.round(top * f))}</text></g>)}
          {series.map((s, i) => (i % labelEvery === 0 || i === last) && (i === last || last - i >= labelEvery / 2) && <text x={x(i)} y={H - 10} text-anchor="middle">{shortDay(s.week)}</text>)}
          {!empty && <>
            <path d={path('started')} class="line a" /><path d={path('finished')} class="line b" />
            <circle cx={x(last)} cy={y(series[last].started)} r="5" class="dot a" /><circle cx={x(last)} cy={y(series[last].finished)} r="5" class="dot b" />
            <text x={x(last) + 12} y={endS - 2} class="end">{num(series[last].started)}</text><text x={x(last) + 12} y={endS + 13}>{t('started')}</text>
            <text x={x(last) + 12} y={endF - 2} class="end">{num(series[last].finished)}</text><text x={x(last) + 12} y={endF + 13}>{t('finished')}</text>
          </>}
          {p && at !== null && <g><line x1={x(at)} x2={x(at)} y1={T} y2={H - B} class="cross" /><circle cx={x(at)} cy={y(p.started)} r="5" class="dot a" /><circle cx={x(at)} cy={y(p.finished)} r="5" class="dot b" /></g>}
        </svg>
        {empty && <p class="none">No learners yet in this period.</p>}
        {p && at !== null && (
          <div class="tip" style={{ left: `${(x(at) / W) * 100}%`, transform: `translateX(${at > last / 2 ? 'calc(-100% - 12px)' : '12px'})` }} aria-hidden="true">
            <b>{t('Week of {date}', { date: shortDay(p.week) })}</b><span><i class="a" />{t('Started')}<em>{num(p.started)}</em></span><span><i class="b" />{t('Finished')}<em>{num(p.finished)}</em></span>
          </div>
        )}
      </div>
      <details>
        <summary>Show as a table</summary>
        <div class="ad-scroll"><table class="ad-t">
          <thead><tr><th scope="col">Week of</th><th scope="col" class="n">Started</th><th scope="col" class="n">Finished</th></tr></thead>
          <tbody>{series.map((s) => <tr><th scope="row">{shortDay(s.week)}</th><td class="n">{num(s.started)}</td><td class="n">{num(s.finished)}</td></tr>)}</tbody>
        </table></div>
      </details>
    </div>
  );
}
