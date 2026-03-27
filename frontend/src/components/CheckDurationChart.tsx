import { useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import MuiTooltip from "@mui/material/Tooltip";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  type TooltipProps,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { getCheckRunsRange, type CheckRunPoint } from "../services/api";


interface DataPoint {
  ts: number;
  durationMs: number;
  status: string;
  label: string;
}

const STATUS_COLORS: Record<string, string> = {
  healthy: "#3fb950",
  completed: "#3fb950",
  degraded: "#d29922",
  failed: "#f85149",
};

function formatDurationValue(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

function formatYTick(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

function formatTimeLabel(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatXTick(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  if (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  ) {
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true });
  }
  return d.toLocaleDateString(undefined, { weekday: "short", hour: "numeric", hour12: true });
}

function DurationTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload as DataPoint;
  const color = STATUS_COLORS[data.status] ?? "#848d97";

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
        {formatTimeLabel(data.ts)}
      </Typography>
      <Typography sx={{ fontSize: 11, color }}>
        Duration: {formatDurationValue(data.durationMs)}
      </Typography>
      <Typography sx={{ fontSize: 11, color, textTransform: "capitalize" }}>
        Status: {data.status}
      </Typography>
    </Box>
  );
}

interface CheckDurationChartProps {
  checkHashId: string;
  startIso: string;
  endIso: string;
}

export default function CheckDurationChart({ checkHashId, startIso, endIso }: CheckDurationChartProps) {

  const { data: runs, isLoading } = useQuery({
    queryKey: ["checkDurationTimeSeries", checkHashId, startIso, endIso],
    queryFn: () => getCheckRunsRange(checkHashId, startIso, endIso),
    enabled: !!checkHashId && !!startIso && !!endIso,
  });

  const points: DataPoint[] = useMemo(() => {
    if (!runs) return [];
    return runs
      .filter((r) => r.durationMs != null)
      .map((r) => ({
        ts: new Date(r.createdAt).getTime(),
        durationMs: r.durationMs!,
        status: r.status,
        label: formatTimeLabel(new Date(r.createdAt).getTime()),
      }))
      .sort((a, b) => a.ts - b.ts);
  }, [runs]);

  const xDomain = useMemo(() => {
    if (points.length === 0) return [0, 1];
    return [points[0].ts, points[points.length - 1].ts];
  }, [points]);

  const xTicks = useMemo(() => {
    if (points.length === 0) return [];
    const [minTs, maxTs] = xDomain;
    const count = 6;
    const step = (maxTs - minTs) / count;
    const ticks: number[] = [];
    for (let i = 0; i <= count; i++) {
      ticks.push(Math.round(minTs + i * step));
    }
    return ticks;
  }, [xDomain, points]);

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
            title="Each point is one check run plotted at its actual execution time. Shows how long the full browser session takes, including all pages visited and any waits."
            arrow
            placement="right"
          >
            <InfoOutlinedIcon sx={{ fontSize: 15, color: "text.disabled", cursor: "help" }} />
          </MuiTooltip>
        </Box>
        <Typography variant="caption" sx={{ color: "text.disabled" }}>
          Individual run durations over the selected period
        </Typography>
      </Box>

      {isLoading && <LinearProgress color="success" sx={{ mb: 1 }} />}

      {!isLoading && points.length === 0 && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No check runs in this period.
        </Typography>
      )}

      {!isLoading && points.length > 0 && (
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={points}>
            <XAxis
              dataKey="ts"
              type="number"
              domain={xDomain}
              ticks={xTicks}
              tickFormatter={formatXTick}
              tick={{ fill: "#848d97", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#30363d" }}
            />
            <YAxis
              tick={{ fill: "#848d97", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#30363d" }}
              width={48}
              tickFormatter={formatYTick}
            />
            <Tooltip
              content={<DurationTooltip />}
              cursor={{ stroke: "#30363d", strokeDasharray: "3 3" }}
            />
            <Line
              type="monotone"
              dataKey="durationMs"
              stroke="#58a6ff"
              strokeWidth={2}
              dot={{ r: 3, fill: "#58a6ff", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "#58a6ff", strokeWidth: 0 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </Paper>
  );
}
