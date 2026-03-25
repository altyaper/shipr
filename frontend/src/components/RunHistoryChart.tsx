import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { CheckRun } from "../services/api";

interface RunHistoryChartProps {
  runs: CheckRun[];
}

function formatDuration(ms: number | null): string {
  if (ms == null) return "N/A";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STATUS_COLORS: Record<string, string> = {
  healthy: "#3fb950",
  completed: "#3fb950",
  degraded: "#d29922",
  failed: "#f85149",
};

export default function RunHistoryChart({ runs }: RunHistoryChartProps) {
  if (runs.length === 0) {
    return (
      <Typography variant="caption" sx={{ color: "text.disabled" }}>
        No runs yet
      </Typography>
    );
  }

  return (
    <Box
      sx={{ display: "flex", alignItems: "flex-end", gap: "2px", height: 16 }}
      onClick={(e) => e.stopPropagation()}
    >
      {runs.map((run) => (
        <Tooltip
          key={run.id}
          title={
            <Box sx={{ fontSize: 12 }}>
              <div>Status: {run.status}</div>
              <div>Duration: {formatDuration(run.durationMs)}</div>
              <div>{formatTimestamp(run.createdAt)}</div>
            </Box>
          }
          arrow
        >
          <Box
            sx={{
              width: 3,
              height: "100%",
              bgcolor: STATUS_COLORS[run.status] ?? "#848d97",
              borderRadius: "1px",
              cursor: "default",
              "&:hover": { opacity: 0.7 },
            }}
          />
        </Tooltip>
      ))}
    </Box>
  );
}
