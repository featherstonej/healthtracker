import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../context/useTheme';
import { formatAvg, getMonthFullName, getMonthShortName } from '../lib/format';
import type { BloodPressureMonthlyAvg } from '../types/api';

interface BpChartProps {
  data: BloodPressureMonthlyAvg[];
  year: number;
  loading?: boolean;
}

interface ChartPoint {
  month: number;
  label: string;
  avgSystolic: number | null;
  avgDiastolic: number | null;
  avgHeartRate: number | null;
  count: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}

function BpTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-slate-100 pb-1.5 dark:border-slate-800">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {getMonthFullName(point.month)}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {point.count} {point.count === 1 ? 'reading' : 'readings'}
        </span>
      </div>
      {point.count === 0 ? (
        <p className="text-slate-500 dark:text-slate-400">No readings recorded</p>
      ) : (
        <dl className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span className="h-2 w-2 rounded-full bg-teal-600 dark:bg-teal-400" />
              Systolic
            </dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {formatAvg(point.avgSystolic)} mmHg
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span className="h-2 w-2 rounded-full bg-sky-600 dark:bg-sky-400" />
              Diastolic
            </dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {formatAvg(point.avgDiastolic)} mmHg
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <span className="h-2 w-2 rounded-full bg-rose-500 dark:bg-rose-400" />
              Heart Rate
            </dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {formatAvg(point.avgHeartRate)} bpm
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}

export function BpChart({ data, year, loading = false }: BpChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTickFill = isDark ? '#94a3b8' : '#64748b';
  const axisLineStroke = isDark ? '#334155' : '#cbd5e1';
  const dotStroke = isDark ? '#0f172a' : '#ffffff';
  const sysColor = isDark ? '#2dd4bf' : '#0d9488';
  const diaColor = isDark ? '#38bdf8' : '#0284c7';
  const hrColor = isDark ? '#fb7185' : '#e11d48';

  const byMonth = new Map<number, BloodPressureMonthlyAvg>();
  for (const item of data) {
    byMonth.set(item.month, item);
  }

  const chartData: ChartPoint[] = Array.from({ length: 12 }, (_, idx) => {
    const month = idx + 1;
    const item = byMonth.get(month);
    return {
      month,
      label: getMonthShortName(month),
      avgSystolic: item?.avgSystolic !== null && item?.avgSystolic !== undefined ? Number(item.avgSystolic.toFixed(1)) : null,
      avgDiastolic: item?.avgDiastolic !== null && item?.avgDiastolic !== undefined ? Number(item.avgDiastolic.toFixed(1)) : null,
      avgHeartRate: item?.avgHeartRate !== null && item?.avgHeartRate !== undefined ? Number(item.avgHeartRate.toFixed(1)) : null,
      count: item?.count ?? 0,
    };
  });

  const hasAnyData = chartData.some((p) => p.count > 0);

  return (
    <section
      aria-label={`Monthly Blood Pressure Averages for ${year}`}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Monthly Averages — {year}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Average systolic, diastolic (mmHg), and resting heart rate (bpm) across Jan–Dec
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
            No readings recorded in {year}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Log a blood pressure reading to see monthly trends here.
          </p>
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: axisTickFill }}
                axisLine={{ stroke: axisLineStroke }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: axisTickFill }}
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                width={40}
              />
              <Tooltip content={<BpTooltip />} />
              <Legend
                wrapperStyle={{
                  fontSize: '12px',
                  paddingTop: '8px',
                  color: isDark ? '#cbd5e1' : '#334155',
                }}
              />
              <Line
                type="monotone"
                dataKey="avgSystolic"
                name="Systolic (mmHg)"
                stroke={sysColor}
                strokeWidth={2.5}
                dot={{ r: 4, fill: sysColor, strokeWidth: 2, stroke: dotStroke }}
                activeDot={{ r: 6 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="avgDiastolic"
                name="Diastolic (mmHg)"
                stroke={diaColor}
                strokeWidth={2.5}
                dot={{ r: 4, fill: diaColor, strokeWidth: 2, stroke: dotStroke }}
                activeDot={{ r: 6 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="avgHeartRate"
                name="Heart Rate (bpm)"
                stroke={hrColor}
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={{ r: 3.5, fill: hrColor, strokeWidth: 2, stroke: dotStroke }}
                activeDot={{ r: 5.5 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
