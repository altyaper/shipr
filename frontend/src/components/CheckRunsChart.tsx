import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import Tooltip from "@mui/material/Tooltip";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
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
  "1h": 12,   // 5-min buckets
  "3h": 18,   // 10-min buckets
  "24h": 24,  // 1-hour buckets
  "7d": 28,   // 6-hour buckets
  "30d": 30,  // 1-day buckets
};

interface Bucket {
  start: Date;
  end: Date;
  completed: number;
  failed: number;
  other: number;
  total: number;
}

function bucketize(runs: CheckRunPoint[], period: RunPeriod): Bucket[] {
  const now = Date.now();
  const windowMs = PERIOD_MS[period];
  const bucketCount = BUCKET_COUNTS[period];
  const bucketMs = windowMs / bucketCount;
  const windowStart = now - windowMs;

  const buckets: Bucket[] = [];
  for (let i = 0; i < bucketCount; i++) {
    const start = new Date(windowStart + i * bucketMs);
    const end = new Date(windowStart + (i + 1) * bucketMs);
    buckets.push({ start, end, completed: 0, failed: 0, other: 0, total: 0 });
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

function formatBucketLabel(bucket: Bucket, period: RunPeriod): string {
  const opts: Intl.DateTimeFormatOptions =
    period === "30d"
      ? { month: "short", day: "numeric" }
      : period === "7d"
        ? { weekday: "short", hour: "2-digit", minute: "2-digit" }
        : { hour: "2-digit", minute: "2-digit" };
  return bucket.start.toLocaleString(undefined, opts);
}

function formatBucketTooltip(bucket: Bucket, period: RunPeriod): string {
  const time = formatBucketLabel(bucket, period);
  if (bucket.total === 0) return `${time}\nNo runs`;
  const lines = [time, `${bucket.total} run${bucket.total > 1 ? "s" : ""}`];
  if (bucket.completed > 0) lines.push(`${bucket.completed} completed`);
  if (bucket.failed > 0) lines.push(`${bucket.failed} failed`);
  if (bucket.other > 0) lines.push(`${bucket.other} other`);
  return lines.join("\n");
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

  const maxTotal = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      if (b.total > m) m = b.total;
    }
    return m;
  }, [buckets]);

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
        <Box sx={{ display: "flex", alignItems: "flex-end", gap: "2px", height: 120 }}>
          {buckets.map((bucket, i) => {
            const barHeight = maxTotal > 0 && bucket.total > 0
              ? Math.max(4, (bucket.total / maxTotal) * 100)
              : 0;
            const completedPct = bucket.total > 0 ? (bucket.completed / bucket.total) * 100 : 0;
            const failedPct = bucket.total > 0 ? (bucket.failed / bucket.total) * 100 : 0;

            return (
              <Tooltip
                key={i}
                title={
                  <Box sx={{ whiteSpace: "pre-line", fontSize: 11 }}>
                    {formatBucketTooltip(bucket, period)}
                  </Box>
                }
                arrow
              >
                <Box
                  sx={{
                    flex: 1,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    cursor: "default",
                  }}
                >
                  {bucket.total > 0 ? (
                    <Box
                      sx={{
                        height: `${barHeight}%`,
                        borderRadius: "2px",
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        minHeight: 4,
                        transition: "height 0.2s",
                      }}
                    >
                      {failedPct > 0 && (
                        <Box
                          sx={{
                            flex: `0 0 ${failedPct}%`,
                            bgcolor: "#f85149",
                            minHeight: 1,
                          }}
                        />
                      )}
                      {completedPct > 0 && (
                        <Box
                          sx={{
                            flex: `0 0 ${completedPct}%`,
                            bgcolor: "#3fb950",
                            minHeight: 1,
                          }}
                        />
                      )}
                      {bucket.other > 0 && (
                        <Box
                          sx={{
                            flex: `0 0 ${((bucket.other / bucket.total) * 100)}%`,
                            bgcolor: "#848d97",
                            minHeight: 1,
                          }}
                        />
                      )}
                    </Box>
                  ) : (
                    <Box
                      sx={{
                        height: 2,
                        borderRadius: "1px",
                        bgcolor: "#21262d",
                      }}
                    />
                  )}
                </Box>
              </Tooltip>
            );
          })}
        </Box>
      )}
    </Paper>
  );
}
