import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  type TooltipProps,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { getCheckRuns, type RunPeriod, type CheckRunPoint } from "../services/api";

const PERIODS: { value: RunPeriod; label: string }[] = [
  { value: "1h", label: "1hr" },
  { value: "3h", label: "3hr" },
  { value: "24h", label: "24hr" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
];

const PERIOD_MS: Record<RunPeriod, number> = {
  "1h": 60 * 60 * 1000,
  "3h": 3 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

const BUCKET_COUNTS: Record<RunPeriod, number> = {
  "1h": 12,
  "3h": 18,
  "24h": 24,
  "7d": 28,
  "30d": 30,
};

interface BucketData {
  label: string;
  completed: number;
  failed: number;
  other: number;
  total: number;
}

function formatTickLabel(date: Date, period: RunPeriod): string {
  if (period === "30d" || period === "7d") {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function bucketize(runs: CheckRunPoint[], period: RunPeriod): BucketData[] {
  const now = Date.now();
  const windowMs = PERIOD_MS[period];
  const bucketCount = BUCKET_COUNTS[period];
  const bucketMs = windowMs / bucketCount;
  const windowStart = now - windowMs;

  const buckets: BucketData[] = [];
  for (let i = 0; i < bucketCount; i++) {
    const start = new Date(windowStart + i * bucketMs);
    buckets.push({
      label: formatTickLabel(start, period),
      completed: 0,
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
    if (run.status === "completed") buckets[idx].completed++;
    else if (run.status === "failed") buckets[idx].failed++;
    else buckets[idx].other++;
  }

  return buckets;
}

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

function CustomTooltip({ active, payload }: TooltipProps<number, string>) {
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
          {data.completed > 0 && (
            <Typography sx={{ color: "#3fb950", fontSize: 11 }}>{data.completed} completed</Typography>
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

interface CheckRunsChartProps {
  checkHashId: string;
}

export default function CheckRunsChart({ checkHashId }: CheckRunsChartProps) {
  const [period, setPeriod] = useState<RunPeriod>("24h");

  const { data: runs, isLoading } = useQuery({
    queryKey: ["checkRuns", checkHashId, period],
    queryFn: () => getCheckRuns(checkHashId, period),
    enabled: !!checkHashId,
  });

  const buckets = useMemo(() => {
    if (!runs) return [];
    return bucketize(runs, period);
  }, [runs, period]);

  const yTicks = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      if (b.total > m) m = b.total;
    }
    return niceTicks(m);
  }, [buckets]);

  const yMax = yTicks[yTicks.length - 1] || 4;

  // Show ~6 evenly spaced x-axis labels
  const xTickInterval = Math.max(0, Math.floor(buckets.length / 6) - 1);

  return (
    <Paper
      elevation={0}
      sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5 }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
        <Typography variant="body1" sx={{ fontWeight: 600 }}>
          Run History
        </Typography>
        <ToggleButtonGroup
          value={period}
          exclusive
          onChange={(_e, v) => { if (v) setPeriod(v); }}
          size="small"
        >
          {PERIODS.map((p) => (
            <ToggleButton
              key={p.value}
              value={p.value}
              sx={{
                textTransform: "none",
                px: 1.5,
                py: 0.25,
                fontSize: 12,
                fontWeight: 600,
                color: "text.secondary",
                borderColor: "divider",
                "&.Mui-selected": {
                  bgcolor: "action.selected",
                  color: "text.primary",
                },
              }}
            >
              {p.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {isLoading && <LinearProgress color="success" sx={{ mb: 1 }} />}

      {!isLoading && runs && runs.length === 0 && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No runs in this period.
        </Typography>
      )}

      {!isLoading && buckets.length > 0 && (
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={buckets} barCategoryGap="20%">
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
              content={<CustomTooltip />}
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
            />
            <Bar dataKey="completed" stackId="runs" fill="#3fb950" radius={[0, 0, 0, 0]} />
            <Bar dataKey="failed" stackId="runs" fill="#f85149" radius={[2, 2, 0, 0]} />
            <Bar dataKey="other" stackId="runs" fill="#848d97" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Paper>
  );
}
