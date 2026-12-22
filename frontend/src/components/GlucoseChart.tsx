import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../context/useTheme';
import {
  formatAvg,
  getMonthFullName,
  getMonthShortName,
  parseLocalDateTime,
} from '../lib/format';
import type { GlucoseMonthlyAvg, GlucoseReading } from '../types/api';

interface GlucoseChartProps {
  data: GlucoseMonthlyAvg[];
  year: number | 'all';
  readings?: GlucoseReading[];
  yearRangeLabel?: string;
  loading?: boolean;
}

interface ChartPoint {
  key: string;
  label: string;
  fullLabel: string;
  avgGlucose: number | null;
  count: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}

const MAX_CONTINUOUS_MONTHS = 60;

function GlucoseTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-slate-100 pb-1.5 dark:border-slate-800">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {point.fullLabel}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {point.count} {point.count === 1 ? 'reading' : 'readings'}
        </span>
      </div>
      {point.count === 0 ? (
        <p className="text-slate-500 dark:text-slate-400">No readings recorded</p>
      ) : (
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
            Avg Glucose
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {formatAvg(point.avgGlucose)} mg/dL
          </span>
        </div>
      )}
    </div>
  );
}

function buildAllYearsGlucoseTimeline(readings: GlucoseReading[]): ChartPoint[] {
  if (readings.length === 0) return [];

  const buckets = new Map<string, { year: number; month: number; sum: number; count: number }>();
  let minSerial = Infinity;
  let maxSerial = -Infinity;

  for (const r of readings) {
    const dt = parseLocalDateTime(r.readingAt);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const serial = y * 12 + (m - 1);
    if (serial < minSerial) minSerial = serial;
    if (serial > maxSerial) maxSerial = serial;

    const key = `${y}-${String(m).padStart(2, '0')}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.sum += r.glucoseLevel;
      existing.count += 1;
    } else {
      buckets.set(key, { year: y, month: m, sum: r.glucoseLevel, count: 1 });
    }
  }

  const span = maxSerial - minSerial + 1;
  if (span <= MAX_CONTINUOUS_MONTHS) {
    const points: ChartPoint[] = [];
    for (let serial = minSerial; serial <= maxSerial; serial += 1) {
      const y = Math.floor(serial / 12);
      const m = (serial % 12) + 1;
      const key = `${y}-${String(m).padStart(2, '0')}`;
      const bucket = buckets.get(key);
      points.push({
        key,
        label: `${getMonthShortName(m)} '${String(y).slice(-2)}`,
        fullLabel: `${getMonthFullName(m)} ${y}`,
        avgGlucose: bucket ? Number((bucket.sum / bucket.count).toFixed(1)) : null,
        count: bucket?.count ?? 0,
      });
    }
    return points;
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, bucket]) => ({
      key,
      label: `${getMonthShortName(bucket.month)} '${String(bucket.year).slice(-2)}`,
      fullLabel: `${getMonthFullName(bucket.month)} ${bucket.year}`,
      avgGlucose: Number((bucket.sum / bucket.count).toFixed(1)),
      count: bucket.count,
    }));
}

export function GlucoseChart({
  data,
  year,
  readings = [],
  yearRangeLabel,
  loading = false,
}: GlucoseChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTickFill = isDark ? '#94a3b8' : '#64748b';
  const axisLineStroke = isDark ? '#334155' : '#cbd5e1';
  const dotStroke = isDark ? '#0f172a' : '#ffffff';
  const glucoseColor = isDark ? '#34d399' : '#059669';
  const lowColor = isDark ? '#fb7185' : '#e11d48';
  const targetColor = isDark ? '#fbbf24' : '#d97706';

  const chartData = useMemo<ChartPoint[]>(() => {
    if (year === 'all') {
      return buildAllYearsGlucoseTimeline(readings);
    }

    const byMonth = new Map<number, GlucoseMonthlyAvg>();
    for (const item of data) {
      byMonth.set(item.month, item);
    }

    return Array.from({ length: 12 }, (_, idx) => {
      const month = idx + 1;
      const item = byMonth.get(month);
      return {
        key: `${year}-${month}`,
        label: getMonthShortName(month),
        fullLabel: `${getMonthFullName(month)} ${year}`,
        avgGlucose:
          item?.avgGlucose !== null && item?.avgGlucose !== undefined
            ? Number(item.avgGlucose.toFixed(1))
            : null,
        count: item?.count ?? 0,
      };
    });
  }, [year, data, readings]);

  const hasAnyData = chartData.some((p) => p.count > 0);
  const headingScope =
    year === 'all'
      ? yearRangeLabel
        ? `All Years (${yearRangeLabel})`
        : 'All Years'
      : String(year);

  return (
    <section
      aria-label={`Monthly Blood Glucose Averages for ${headingScope}`}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Monthly Averages — {headingScope}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {year === 'all'
              ? 'Average blood glucose (mg/dL) with 70–140 mg/dL reference band across all recorded months'
              : 'Average blood glucose (mg/dL) with 70–140 mg/dL reference band across Jan–Dec'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex h-72 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
          Loading chart data…
        </div>
      ) : !hasAnyData ? (
        <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center dark:border-slate-700 dark:bg-slate-800/40">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {year === 'all' ? 'No readings recorded yet' : `No readings recorded in ${year}`}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Log a blood sugar reading to see monthly averages here.
          </p>
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 24, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: axisTickFill }}
                axisLine={{ stroke: axisLineStroke }}
                tickLine={false}
                interval={year === 'all' ? 'preserveStartEnd' : 0}
                minTickGap={year === 'all' ? 24 : 5}
              />
              <YAxis
                tick={{ fontSize: 12, fill: axisTickFill }}
                axisLine={false}
                tickLine={false}
                domain={[
                  (dataMin: number) => Math.min(60, Math.floor(dataMin - 10)),
                  (dataMax: number) => Math.max(150, Math.ceil(dataMax + 15)),
                ]}
                width={42}
              />
              <Tooltip content={<GlucoseTooltip />} />
              <Legend
                wrapperStyle={{
                  fontSize: '12px',
                  paddingTop: '8px',
                  color: isDark ? '#cbd5e1' : '#334155',
                }}
              />
              <ReferenceLine
                y={70}
                stroke={lowColor}
                strokeDasharray="4 4"
                label={{ value: '70 Low', position: 'insideTopRight', fill: lowColor, fontSize: 11 }}
              />
              <ReferenceLine
                y={140}
                stroke={targetColor}
                strokeDasharray="4 4"
                label={{ value: '140 Target', position: 'insideTopRight', fill: targetColor, fontSize: 11 }}
              />
              <Line
                type="monotone"
                dataKey="avgGlucose"
                name="Avg Glucose (mg/dL)"
                stroke={glucoseColor}
                strokeWidth={2.5}
                dot={{ r: 4, fill: glucoseColor, strokeWidth: 2, stroke: dotStroke }}
                activeDot={{ r: 6 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
