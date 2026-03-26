import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Popover from "@mui/material/Popover";
import type { CheckRunPoint } from "../services/api";

function computePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = Math.ceil(p * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatNumber(n: number): string {
  return n.toLocaleString();
}

function formatPercent(pct: number): string {
  if (pct === 100) return "100%";
  if (pct === 0) return "0%";
  return `${pct.toFixed(1)}%`;
}

interface CheckMetricsSummaryProps {
  runs: CheckRunPoint[];
}

export default function CheckMetricsSummary({ runs }: CheckMetricsSummaryProps) {
  const [availAnchor, setAvailAnchor] = useState<HTMLElement | null>(null);
  const [retryAnchor, setRetryAnchor] = useState<HTMLElement | null>(null);

  const metrics = useMemo(() => {
    if (runs.length === 0) return null;

    const successful = runs.filter(
      (r) => r.status === "healthy" || r.status === "degraded" || r.status === "completed"
    ).length;
    const failed = runs.length - successful;
    const availability = (successful / runs.length) * 100;

    const durations = runs
      .filter((r) => r.durationMs != null)
      .map((r) => r.durationMs!)
      .sort((a, b) => a - b);

    const p50 = durations.length > 0 ? computePercentile(durations, 0.5) : null;
    const p95 = durations.length > 0 ? computePercentile(durations, 0.95) : null;

    const runsWithRetries = runs.filter((r) => (r.retryCount ?? 0) > 0).length;
    const totalRetries = runs.reduce((sum, r) => sum + (r.retryCount ?? 0), 0);
    const retryRatio = (runsWithRetries / runs.length) * 100;

    return {
      availability, successful, failed, total: runs.length,
      p50, p95,
      retryRatio, runsWithRetries, totalRetries,
    };
  }, [runs]);

  const cardSx = {
    flex: 1,
    bgcolor: "#161b22",
    border: 1,
    borderColor: "divider",
    borderRadius: 1,
    px: 2,
    py: 1.5,
  };

  const popoverPaperSx = {
    bgcolor: "#161b22",
    border: 1,
    borderColor: "divider",
    borderRadius: 1,
    px: 2,
    py: 1.5,
    mt: 0.5,
  };

  return (
    <Box sx={{ display: "flex", gap: 1.5 }}>
      {/* Availability */}
      <Paper
        elevation={0}
        sx={{ ...cardSx, cursor: metrics ? "pointer" : "default" }}
        onMouseEnter={(e) => metrics && setAvailAnchor(e.currentTarget)}
        onMouseLeave={() => setAvailAnchor(null)}
      >
        <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, fontWeight: 600 }}>
          Availability
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3 }}>
          {metrics ? formatPercent(metrics.availability) : "—"}
        </Typography>
      </Paper>

      <Popover
        open={Boolean(availAnchor)}
        anchorEl={availAnchor}
        onClose={() => setAvailAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        disableRestoreFocus
        slotProps={{
          paper: {
            sx: popoverPaperSx,
            onMouseEnter: () => {},
            onMouseLeave: () => setAvailAnchor(null),
          },
        }}
        sx={{ pointerEvents: "none" }}
      >
        <Typography sx={{ fontWeight: 600, fontSize: 12, mb: 1 }}>
          Availability Stats
        </Typography>
        {metrics && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 3 }}>
              <Typography sx={{ color: "text.secondary", fontSize: 11 }}>Total runs</Typography>
              <Typography sx={{ fontSize: 11, fontWeight: 600 }}>{formatNumber(metrics.total)}</Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 3 }}>
              <Typography sx={{ color: "#3fb950", fontSize: 11 }}>Successful</Typography>
              <Typography sx={{ color: "#3fb950", fontSize: 11, fontWeight: 600 }}>{formatNumber(metrics.successful)}</Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 3 }}>
              <Typography sx={{ color: "#f85149", fontSize: 11 }}>Failed</Typography>
              <Typography sx={{ color: "#f85149", fontSize: 11, fontWeight: 600 }}>{formatNumber(metrics.failed)}</Typography>
            </Box>
          </Box>
        )}
      </Popover>

      {/* P50 */}
      <Paper elevation={0} sx={cardSx}>
        <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, fontWeight: 600 }}>
          P50
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3 }}>
          {metrics?.p50 != null ? formatDuration(metrics.p50) : "—"}
        </Typography>
      </Paper>

      {/* P95 */}
      <Paper elevation={0} sx={cardSx}>
        <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, fontWeight: 600 }}>
          P95
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3 }}>
          {metrics?.p95 != null ? formatDuration(metrics.p95) : "—"}
        </Typography>
      </Paper>

      {/* Retry Ratio */}
      <Paper
        elevation={0}
        sx={{ ...cardSx, cursor: metrics ? "pointer" : "default" }}
        onMouseEnter={(e) => metrics && setRetryAnchor(e.currentTarget)}
        onMouseLeave={() => setRetryAnchor(null)}
      >
        <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, fontWeight: 600 }}>
          Retry Ratio
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 20, lineHeight: 1.3 }}>
          {metrics ? formatPercent(metrics.retryRatio) : "—"}
        </Typography>
      </Paper>

      <Popover
        open={Boolean(retryAnchor)}
        anchorEl={retryAnchor}
        onClose={() => setRetryAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        disableRestoreFocus
        slotProps={{
          paper: {
            sx: popoverPaperSx,
            onMouseEnter: () => {},
            onMouseLeave: () => setRetryAnchor(null),
          },
        }}
        sx={{ pointerEvents: "none" }}
      >
        <Typography sx={{ fontWeight: 600, fontSize: 12, mb: 1 }}>
          Retry Stats
        </Typography>
        {metrics && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 3 }}>
              <Typography sx={{ color: "text.secondary", fontSize: 11 }}>Total runs</Typography>
              <Typography sx={{ fontSize: 11, fontWeight: 600 }}>{formatNumber(metrics.total)}</Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 3 }}>
              <Typography sx={{ color: "#d29922", fontSize: 11 }}>Runs with retries</Typography>
              <Typography sx={{ color: "#d29922", fontSize: 11, fontWeight: 600 }}>{formatNumber(metrics.runsWithRetries)}</Typography>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 3 }}>
              <Typography sx={{ color: "text.secondary", fontSize: 11 }}>Total retries</Typography>
              <Typography sx={{ fontSize: 11, fontWeight: 600 }}>{formatNumber(metrics.totalRetries)}</Typography>
            </Box>
          </Box>
        )}
      </Popover>
    </Box>
  );
}
