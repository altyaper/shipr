import { useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import MuiTooltip from "@mui/material/Tooltip";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ResponsiveContainer,
  type TooltipProps,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { getCheckRunsRange, type CheckRunPoint } from "../services/api";

export type { CheckRunPoint };

export type RunPeriod = "1h" | "3h" | "24h" | "7d" | "30d";
export type Mode = RunPeriod | "custom" | "today";

export const PERIOD_MS: Record<RunPeriod, number> = {
  "1h": 60 * 60 * 1000,
  "3h": 3 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

export const BUCKET_COUNTS: Record<RunPeriod, number> = {
  "1h": 12,
  "3h": 18,
  "24h": 24,
  "7d": 28,
  "30d": 30,
};

export interface BucketData {
  label: string;
  startMs: number;
  endMs: number;
  healthy: number;
  degraded: number;
  failed: number;
  other: number;
  total: number;
}

// --------------- helpers ---------------

function formatTickLabel(date: Date, useDateFormat: boolean): string {
  if (useDateFormat) {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// --------------- bucketize ---------------

export function bucketizeRange(
  runs: CheckRunPoint[],
  windowStart: number,
  windowEnd: number,
  bucketCount: number,
  useDateFormat: boolean,
): BucketData[] {
  const totalMs = windowEnd - windowStart;
  const bucketMs = totalMs / bucketCount;

  const buckets: BucketData[] = [];
  for (let i = 0; i < bucketCount; i++) {
    const s = windowStart + i * bucketMs;
    const e = windowStart + (i + 1) * bucketMs;
    buckets.push({
      label: formatTickLabel(new Date(s), useDateFormat),
      startMs: s,
      endMs: e,
      healthy: 0,
      degraded: 0,
      failed: 0,
      other: 0,
      total: 0,
    });
  }

  for (const run of runs) {
    const t = new Date(run.createdAt).getTime();
    const idx = Math.floor((t - windowStart) / bucketMs);
    if (idx < 0 || idx >= bucketCount) continue;
    buckets[idx].total++;
    if (run.status === "healthy" || run.status === "completed") buckets[idx].healthy++;
    else if (run.status === "degraded") buckets[idx].degraded++;
    else if (run.status === "failed") buckets[idx].failed++;
    else buckets[idx].other++;
  }

  return buckets;
}

function computeBucketParams(startMs: number, endMs: number): { count: number; dateFormat: boolean } {
  const durationMs = endMs - startMs;
  let count: number;
  if (durationMs <= 60 * 60 * 1000) count = 12;
  else if (durationMs <= 3 * 60 * 60 * 1000) count = 18;
  else if (durationMs <= 6 * 60 * 60 * 1000) count = 12;
  else if (durationMs <= 24 * 60 * 60 * 1000) count = 24;
  else if (durationMs <= 7 * 86_400_000) count = 28;
  else count = 30;
  return { count, dateFormat: durationMs > 24 * 60 * 60 * 1000 };
}

// --------------- chart helpers ---------------

function niceMax(value: number): number {
  if (value <= 0) return 4;
  if (value <= 4) return 4;
  if (value <= 10) return 10;
  if (value <= 20) return 20;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function niceTicks(maxVal: number): number[] {
  const top = niceMax(maxVal);
  const mid = top / 2;
  return [0, mid, top];
}

function ChartTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload as BucketData;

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
        {data.label}
      </Typography>
      {data.total === 0 ? (
        <Typography sx={{ color: "text.disabled", fontSize: 11 }}>No runs</Typography>
      ) : (
        <>
          <Typography sx={{ fontSize: 11 }}>{data.total} run{data.total > 1 ? "s" : ""}</Typography>
          {data.healthy > 0 && (
            <Typography sx={{ color: "#3fb950", fontSize: 11 }}>{data.healthy} healthy</Typography>
          )}
          {data.degraded > 0 && (
            <Typography sx={{ color: "#d29922", fontSize: 11 }}>{data.degraded} degraded</Typography>
          )}
          {data.failed > 0 && (
            <Typography sx={{ color: "#f85149", fontSize: 11 }}>{data.failed} failed</Typography>
          )}
          {data.other > 0 && (
            <Typography sx={{ color: "#848d97", fontSize: 11 }}>{data.other} other</Typography>
          )}
        </>
      )}
    </Box>
  );
}

// --------------- main component ---------------

interface CheckRunsChartProps {
  checkHashId: string;
  startIso: string;
  endIso: string;
  selectedBucketIndex?: number | null;
  onBucketClick?: (bucket: BucketData, index: number) => void;
  onRunsLoaded?: (runs: CheckRunPoint[]) => void;
}

export default function CheckRunsChart({
  checkHashId,
  startIso,
  endIso,
  selectedBucketIndex,
  onBucketClick,
  onRunsLoaded,
}: CheckRunsChartProps) {
  const { data: runs, isLoading } = useQuery({
    queryKey: ["checkRuns", checkHashId, startIso, endIso],
    queryFn: () => getCheckRunsRange(checkHashId, startIso, endIso),
    enabled: !!checkHashId && !!startIso && !!endIso,
  });

  const buckets = useMemo(() => {
    if (!runs) return [];
    const startMs = new Date(startIso).getTime();
    const endMs = new Date(endIso).getTime();
    const { count, dateFormat } = computeBucketParams(startMs, endMs);
    const b = bucketizeRange(runs, startMs, endMs, count, dateFormat);
    onRunsLoaded?.(runs);
    return b;
  }, [runs, startIso, endIso, onRunsLoaded]);

  const yTicks = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      if (b.total > m) m = b.total;
    }
    return niceTicks(m);
  }, [buckets]);

  const yMax = yTicks[yTicks.length - 1] || 4;
  const xTickInterval = Math.max(0, Math.floor(buckets.length / 6) - 1);

  const handleBarClick = (_data: BucketData, index: number) => {
    if (_data.total > 0) {
      onBucketClick?.(_data, index);
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5 }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 2 }}>
        <Typography variant="body1" sx={{ fontWeight: 600 }}>
          Run History
        </Typography>
        <MuiTooltip
          title="Shows the status of each check run over time. Green bars are healthy runs, amber indicates degraded performance, and red marks failures."
          arrow
          placement="right"
        >
          <InfoOutlinedIcon sx={{ fontSize: 15, color: "text.disabled", cursor: "help" }} />
        </MuiTooltip>
      </Box>

      {isLoading && <LinearProgress color="success" sx={{ mb: 1 }} />}

      {!isLoading && runs && runs.length === 0 && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No runs in this period.
        </Typography>
      )}

      {!isLoading && buckets.length > 0 && (
        <ResponsiveContainer width="100%" height={180}>
          <BarChart
            data={buckets}
            barCategoryGap="20%"
            onClick={(state) => {
              if (state?.activeTooltipIndex != null) {
                const idx = state.activeTooltipIndex;
                handleBarClick(buckets[idx], idx);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <XAxis
              dataKey="label"
              tick={{ fill: "#848d97", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#30363d" }}
              interval={xTickInterval}
            />
            <YAxis
              domain={[0, yMax]}
              ticks={yTicks}
              tick={{ fill: "#848d97", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#30363d" }}
              width={36}
              allowDecimals={false}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
            />
            <Bar dataKey="healthy" stackId="runs" fill="#3fb950" radius={[0, 0, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
            <Bar dataKey="degraded" stackId="runs" fill="#d29922" radius={[0, 0, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
            <Bar dataKey="failed" stackId="runs" fill="#f85149" radius={[2, 2, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
            <Bar dataKey="other" stackId="runs" fill="#848d97" radius={[2, 2, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Paper>
  );
}
