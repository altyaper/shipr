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
import { getCheckRunsRange, type CheckRunPoint } from "../services/api";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

interface PercentileBucket {
  label: string;
  timeRange: string;
  p50: number | null;
  p95: number | null;
  p99: number | null;
  sampleCount: number;
}

function computePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = Math.ceil(p * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

function determineBucketSize(runCount: number): { bucketMs: number; bucketCount: number } {
  if (runCount >= 144) {
    // ~2/hr avg → hourly buckets
    return { bucketMs: 60 * 60 * 1000, bucketCount: 72 };
  }
  if (runCount >= 12) {
    // ~4/day avg → 6-hour buckets
    return { bucketMs: 6 * 60 * 60 * 1000, bucketCount: 12 };
  }
  // low frequency → 12-hour buckets
  return { bucketMs: 12 * 60 * 60 * 1000, bucketCount: 6 };
}

function formatBucketLabel(date: Date, bucketMs: number): string {
  const day = date.toLocaleDateString(undefined, { weekday: "short" });
  if (bucketMs <= 60 * 60 * 1000) {
    // hourly
    const hour = date.toLocaleTimeString(undefined, { hour: "numeric", hour12: true });
    return `${day} ${hour}`;
  }
  if (bucketMs <= 6 * 60 * 60 * 1000) {
    // 6-hour
    const hour = date.toLocaleTimeString(undefined, { hour: "numeric", hour12: true });
    return `${day} ${hour}`;
  }
  // 12-hour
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

function computeAdaptiveBuckets(runs: CheckRunPoint[]): PercentileBucket[] {
  const now = Date.now();
  const windowStart = now - THREE_DAYS_MS;
  const { bucketMs, bucketCount } = determineBucketSize(runs.length);

  const buckets: PercentileBucket[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const s = windowStart + i * bucketMs;
    const e = windowStart + (i + 1) * bucketMs;

    const durations = runs
      .filter((r) => {
        const t = new Date(r.createdAt).getTime();
        return t >= s && t < e && r.durationMs != null;
      })
      .map((r) => r.durationMs!)
      .sort((a, b) => a - b);

    buckets.push({
      label: formatBucketLabel(new Date(s), bucketMs),
      timeRange: formatBucketRange(s, e),
      p50: durations.length > 0 ? computePercentile(durations, 0.5) : null,
      p95: durations.length > 0 ? computePercentile(durations, 0.95) : null,
      p99: durations.length > 0 ? computePercentile(durations, 0.99) : null,
      sampleCount: durations.length,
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

function DurationTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload as PercentileBucket;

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
          <Typography sx={{ color: "#3fb950", fontSize: 11 }}>
            P50: {data.p50 != null ? formatDurationValue(data.p50) : "—"}
          </Typography>
          <Typography sx={{ color: "#d29922", fontSize: 11 }}>
            P95: {data.p95 != null ? formatDurationValue(data.p95) : "—"}
          </Typography>
          <Typography sx={{ color: "#f85149", fontSize: 11 }}>
            P99: {data.p99 != null ? formatDurationValue(data.p99) : "—"}
          </Typography>
          <Typography sx={{ color: "text.disabled", fontSize: 11, mt: 0.5 }}>
            {data.sampleCount} run{data.sampleCount !== 1 ? "s" : ""}
          </Typography>
        </>
      )}
    </Box>
  );
}

interface CheckDurationChartProps {
  checkHashId: string;
}

export default function CheckDurationChart({ checkHashId }: CheckDurationChartProps) {
  const start = useMemo(() => new Date(Date.now() - THREE_DAYS_MS).toISOString(), []);
  const end = useMemo(() => new Date().toISOString(), []);

  const { data: runs, isLoading } = useQuery({
    queryKey: ["checkDurationPercentiles", checkHashId, start, end],
    queryFn: () => getCheckRunsRange(checkHashId, start, end),
    enabled: !!checkHashId,
  });

  const buckets = useMemo(() => {
    if (!runs || runs.length === 0) return [];
    return computeAdaptiveBuckets(runs);
  }, [runs]);

  const maxMs = useMemo(() => {
    let max = 0;
    for (const b of buckets) {
      if (b.p99 != null && b.p99 > max) max = b.p99;
      if (b.p95 != null && b.p95 > max) max = b.p95;
      if (b.p50 != null && b.p50 > max) max = b.p50;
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
            Check duration
          </Typography>
          <MuiTooltip
            title="Shows how long the full browser session takes, including all pages visited and any waits. The P50 is the typical duration, P95 covers slow runs, and P99 captures worst-case outliers."
            arrow
            placement="right"
          >
            <InfoOutlinedIcon sx={{ fontSize: 15, color: "text.disabled", cursor: "help" }} />
          </MuiTooltip>
        </Box>
        <Typography variant="caption" sx={{ color: "text.disabled" }}>
          P50, P95, P99 over the last 3 days
        </Typography>
      </Box>

      {isLoading && <LinearProgress color="success" sx={{ mb: 1 }} />}

      {!isLoading && (!runs || runs.length === 0) && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No check runs in the last 3 days.
        </Typography>
      )}

      {!isLoading && buckets.length > 0 && (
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
              content={<DurationTooltip />}
              cursor={{ stroke: "#30363d", strokeDasharray: "3 3" }}
            />
            <Legend
              verticalAlign="bottom"
              iconType="plainline"
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
            />
            <Line
              type="monotone"
              dataKey="p50"
              name="P50"
              stroke="#3fb950"
              strokeWidth={2}
              dot={false}
              connectNulls={false}
            />
            <Line
              type="monotone"
              dataKey="p95"
              name="P95"
              stroke="#d29922"
              strokeWidth={2}
              strokeDasharray="6 3"
              dot={false}
              connectNulls={false}
            />
            <Line
              type="monotone"
              dataKey="p99"
              name="P99"
              stroke="#f85149"
              strokeWidth={2}
              strokeDasharray="2 3"
              dot={false}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </Paper>
  );
}
