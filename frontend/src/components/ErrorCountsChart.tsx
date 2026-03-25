import { useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import {
  BarChart,
  Bar,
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
import { getErrorCounts, type ErrorCountsPoint } from "../services/api";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

const ERROR_CATEGORIES = [
  { key: "consoleErrors", label: "Console", color: "#f85149" },
  { key: "networkErrors", label: "Network", color: "#d29922" },
  { key: "scriptErrors", label: "Script", color: "#58a6ff" },
  { key: "documentErrors", label: "Document", color: "#bc8cff" },
] as const;

type ErrorKey = (typeof ERROR_CATEGORIES)[number]["key"];

interface ErrorBucket {
  label: string;
  timeRange: string;
  consoleErrors: number;
  networkErrors: number;
  scriptErrors: number;
  documentErrors: number;
  sampleCount: number;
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

function computeErrorBuckets(points: ErrorCountsPoint[]): ErrorBucket[] {
  const now = Date.now();
  const windowStart = now - THREE_DAYS_MS;
  const { bucketMs, bucketCount } = determineBucketSize(points.length);

  const buckets: ErrorBucket[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const s = windowStart + i * bucketMs;
    const e = windowStart + (i + 1) * bucketMs;

    const inBucket = points.filter((p) => {
      const t = new Date(p.createdAt).getTime();
      return t >= s && t < e;
    });

    const bucket: ErrorBucket = {
      label: formatBucketLabel(new Date(s), bucketMs),
      timeRange: formatBucketRange(s, e),
      consoleErrors: 0,
      networkErrors: 0,
      scriptErrors: 0,
      documentErrors: 0,
      sampleCount: inBucket.length,
    };

    for (const p of inBucket) {
      bucket.consoleErrors += p.consoleErrors;
      bucket.networkErrors += p.networkErrors;
      bucket.scriptErrors += p.scriptErrors;
      bucket.documentErrors += p.documentErrors;
    }

    buckets.push(bucket);
  }

  return buckets;
}

function ErrorTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload as ErrorBucket;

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
          {ERROR_CATEGORIES.map((c) => (
            <Typography key={c.key} sx={{ color: c.color, fontSize: 11 }}>
              {c.label}: {data[c.key]}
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

interface ErrorCountsChartProps {
  checkHashId: string;
}

export default function ErrorCountsChart({ checkHashId }: ErrorCountsChartProps) {
  const start = useMemo(() => new Date(Date.now() - THREE_DAYS_MS).toISOString(), []);
  const end = useMemo(() => new Date().toISOString(), []);

  const { data: points, isLoading } = useQuery({
    queryKey: ["errorCounts", checkHashId, start, end],
    queryFn: () => getErrorCounts(checkHashId, start, end),
    enabled: !!checkHashId,
  });

  const buckets = useMemo(() => {
    if (!points || points.length === 0) return [];
    return computeErrorBuckets(points);
  }, [points]);

  const maxCount = useMemo(() => {
    let max = 0;
    for (const b of buckets) {
      for (const c of ERROR_CATEGORIES) {
        if (b[c.key] > max) max = b[c.key];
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
            Errors
          </Typography>
          <MuiTooltip
            title="Shows the various error types that occur during a full browser session. A rise in errors may point to issues in JavaScript code or failed network requests when loading assets and data."
            arrow
            placement="right"
          >
            <InfoOutlinedIcon sx={{ fontSize: 15, color: "text.disabled", cursor: "help" }} />
          </MuiTooltip>
        </Box>
        <Typography variant="caption" sx={{ color: "text.disabled" }}>
          Console, network, script and document errors over the last 3 days
        </Typography>
      </Box>

      {isLoading && <LinearProgress color="success" sx={{ mb: 1 }} />}

      {!isLoading && (!points || points.length === 0) && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No error data in the last 3 days.
        </Typography>
      )}

      {!isLoading && buckets.length > 0 && (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={buckets}>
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
              width={32}
              domain={[0, Math.max(maxCount, 1)]}
              allowDecimals={false}
            />
            <Tooltip
              content={<ErrorTooltip />}
              cursor={{ fill: "#30363d", opacity: 0.3 }}
            />
            <Legend
              verticalAlign="bottom"
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
            />
            {ERROR_CATEGORIES.map((c) => (
              <Bar
                key={c.key}
                dataKey={c.key}
                name={c.label}
                fill={c.color}
                radius={[2, 2, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </Paper>
  );
}
