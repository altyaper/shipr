import { useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  type TooltipProps,
} from "recharts";
import MuiTooltip from "@mui/material/Tooltip";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { useQuery } from "@tanstack/react-query";
import { getLoadingMetrics, type LoadingMetricsPoint } from "../services/api";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

const METRICS = [
  { key: "ttfbMs", label: "TTFB", color: "#3fb950", dash: undefined },
  { key: "fcpMs", label: "FCP", color: "#58a6ff", dash: "6 3" },
  { key: "lcpMs", label: "LCP", color: "#d29922", dash: "2 3" },
  { key: "loadedMs", label: "Loaded", color: "#bc8cff", dash: "8 4" },
  { key: "dclMs", label: "DCL", color: "#f85149", dash: "4 2 1 2" },
] as const;

type MetricKey = "ttfbMs" | "fcpMs" | "lcpMs" | "loadedMs" | "dclMs";

interface LoadingBucket {
  label: string;
  timeRange: string;
  ttfbMs: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  loadedMs: number | null;
  dclMs: number | null;
  sampleCount: number;
}

function computeMedian(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function determineBucketSize(runCount: number): { bucketMs: number; bucketCount: number } {
  if (runCount >= 144) {
    return { bucketMs: 60 * 60 * 1000, bucketCount: 72 };
  }
  if (runCount >= 12) {
    return { bucketMs: 6 * 60 * 60 * 1000, bucketCount: 12 };
  }
  return { bucketMs: 12 * 60 * 60 * 1000, bucketCount: 6 };
}

function formatBucketLabel(date: Date, bucketMs: number): string {
  const day = date.toLocaleDateString(undefined, { weekday: "short" });
  if (bucketMs <= 6 * 60 * 60 * 1000) {
    const hour = date.toLocaleTimeString(undefined, { hour: "numeric", hour12: true });
    return `${day} ${hour}`;
  }
  const period = date.getHours() < 12 ? "AM" : "PM";
  return `${day} ${period}`;
}

function formatBucketRange(startMs: number, endMs: number): string {
  const s = new Date(startMs);
  const e = new Date(endMs);
  const dateOpts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  const timeOpts: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", hour12: true };
  return `${s.toLocaleDateString(undefined, dateOpts)}, ${s.toLocaleTimeString(undefined, timeOpts)} – ${e.toLocaleTimeString(undefined, timeOpts)}`;
}

function medianForMetric(
  points: LoadingMetricsPoint[],
  getter: (p: LoadingMetricsPoint) => number | null,
): number | null {
  const values = points
    .map(getter)
    .filter((v): v is number => v != null)
    .sort((a, b) => a - b);
  if (values.length === 0) return null;
  return computeMedian(values);
}

function computeLoadingBuckets(points: LoadingMetricsPoint[]): LoadingBucket[] {
  const now = Date.now();
  const windowStart = now - THREE_DAYS_MS;
  const { bucketMs, bucketCount } = determineBucketSize(points.length);

  const buckets: LoadingBucket[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const s = windowStart + i * bucketMs;
    const e = windowStart + (i + 1) * bucketMs;

    const inBucket = points.filter((p) => {
      const t = new Date(p.createdAt).getTime();
      return t >= s && t < e;
    });

    buckets.push({
      label: formatBucketLabel(new Date(s), bucketMs),
      timeRange: formatBucketRange(s, e),
      ttfbMs: medianForMetric(inBucket, (p) => p.ttfbMs),
      fcpMs: medianForMetric(inBucket, (p) => p.fcpMs),
      lcpMs: medianForMetric(inBucket, (p) => p.lcpMs),
      loadedMs: medianForMetric(inBucket, (p) => p.loadedMs),
      dclMs: medianForMetric(inBucket, (p) => p.domContentLoadedMs),
      sampleCount: inBucket.length,
    });
  }

  return buckets;
}

function formatDurationValue(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

function formatYTick(ms: number, maxMs: number): string {
  if (maxMs < 1000) return `${Math.round(ms)}ms`;
  if (maxMs < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

function LoadingSummaryRow({ points }: { points: LoadingMetricsPoint[] }) {
  const latest = points[points.length - 1];
  if (!latest) return null;

  const items: { label: string; value: number | null; color: string }[] = [
    { label: "TTFB", value: latest.ttfbMs, color: "#3fb950" },
    { label: "FCP", value: latest.fcpMs, color: "#58a6ff" },
    { label: "LCP", value: latest.lcpMs, color: "#d29922" },
    { label: "Loaded", value: latest.loadedMs, color: "#bc8cff" },
    { label: "DCL", value: latest.domContentLoadedMs, color: "#f85149" },
  ];

  return (
    <Box sx={{ display: "flex", gap: 3, mb: 2.5 }}>
      {items.map((item) => (
        <Box key={item.label}>
          <Typography sx={{ fontSize: 11, color: "text.disabled", fontWeight: 600 }}>
            {item.label}
          </Typography>
          <Typography sx={{ fontSize: 16, fontWeight: 700, color: item.color }}>
            {item.value != null ? formatDurationValue(item.value) : "—"}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function LoadingTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload as LoadingBucket;

  return (
    <Box
      sx={{
        bgcolor: "#161b22",
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        px: 1.5,
        py: 1,
        fontSize: 11,
      }}
    >
      <Typography sx={{ fontWeight: 600, fontSize: 11, mb: 0.5 }}>
        {data.timeRange}
      </Typography>
      {data.sampleCount === 0 ? (
        <Typography sx={{ color: "text.disabled", fontSize: 11 }}>No runs</Typography>
      ) : (
        <>
          {METRICS.map((m) => (
            <Typography key={m.key} sx={{ color: m.color, fontSize: 11 }}>
              {m.label}: {data[m.key] != null ? formatDurationValue(data[m.key]!) : "—"}
            </Typography>
          ))}
          <Typography sx={{ color: "text.disabled", fontSize: 11, mt: 0.5 }}>
            {data.sampleCount} run{data.sampleCount !== 1 ? "s" : ""}
          </Typography>
        </>
      )}
    </Box>
  );
}

interface LoadingMetricsChartProps {
  checkHashId: string;
}

export default function LoadingMetricsChart({ checkHashId }: LoadingMetricsChartProps) {
  const start = useMemo(() => new Date(Date.now() - THREE_DAYS_MS).toISOString(), []);
  const end = useMemo(() => new Date().toISOString(), []);

  const { data: points, isLoading } = useQuery({
    queryKey: ["loadingMetrics", checkHashId, start, end],
    queryFn: () => getLoadingMetrics(checkHashId, start, end),
    enabled: !!checkHashId,
  });

  const buckets = useMemo(() => {
    if (!points || points.length === 0) return [];
    return computeLoadingBuckets(points);
  }, [points]);

  const maxMs = useMemo(() => {
    let max = 0;
    for (const b of buckets) {
      for (const m of METRICS) {
        const v = b[m.key];
        if (v != null && v > max) max = v;
      }
    }
    return max;
  }, [buckets]);

  const xTickInterval = useMemo(() => {
    if (buckets.length <= 12) return 0;
    return Math.max(0, Math.floor(buckets.length / 6) - 1);
  }, [buckets]);

  return (
    <Paper
      elevation={0}
      sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5 }}
    >
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography variant="body1" sx={{ fontWeight: 600 }}>
            Loading
          </Typography>
          <MuiTooltip
            title="Shows the Web Vitals relevant to the first page load in your browser session. Low numbers are a good indication visitors get quick feedback that your page is loading meaningful content."
            arrow
            placement="right"
          >
            <InfoOutlinedIcon sx={{ fontSize: 15, color: "text.disabled", cursor: "help" }} />
          </MuiTooltip>
        </Box>
        <Typography variant="caption" sx={{ color: "text.disabled" }}>
          Web Vitals over the last 3 days
        </Typography>
      </Box>

      {isLoading && <LinearProgress color="success" sx={{ mb: 1 }} />}

      {!isLoading && (!points || points.length === 0) && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No loading data in the last 3 days.
        </Typography>
      )}

      {!isLoading && points && points.length > 0 && (
        <>
          <LoadingSummaryRow points={points} />

          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={buckets}>
              <XAxis
                dataKey="label"
                tick={{ fill: "#848d97", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "#30363d" }}
                interval={xTickInterval}
              />
              <YAxis
                tick={{ fill: "#848d97", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "#30363d" }}
                width={48}
                tickFormatter={(v: number) => formatYTick(v, maxMs)}
              />
              <Tooltip
                content={<LoadingTooltip />}
                cursor={{ stroke: "#30363d", strokeDasharray: "3 3" }}
              />
              <Legend
                verticalAlign="bottom"
                iconType="plainline"
                wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
              />
              {METRICS.map((m) => (
                <Line
                  key={m.key}
                  type="monotone"
                  dataKey={m.key}
                  name={m.label}
                  stroke={m.color}
                  strokeWidth={2}
                  strokeDasharray={m.dash}
                  dot={false}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </>
      )}
    </Paper>
  );
}
