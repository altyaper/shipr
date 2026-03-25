import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import type { JobStatus } from "../services/api";
import { stripAnsi } from "../utils/stripAnsi";

interface LogsPanelProps {
  logs: string;
  status: JobStatus | null;
}

const STATUS_CONFIG: Record<string, { label: string; color: "default" | "info" | "warning" | "success" | "error" }> = {
  queued: { label: "Queued", color: "default" },
  running: { label: "Running", color: "info" },
  healthy: { label: "Healthy", color: "success" },
  degraded: { label: "Degraded", color: "warning" },
  completed: { label: "Completed", color: "success" },
  failed: { label: "Failed", color: "error" },
};

export default function LogsPanel({ logs, status }: LogsPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const config = status ? STATUS_CONFIG[status] : null;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        ...(expanded ? { flex: 1, minHeight: 0 } : {}),
      }}
    >
      <Box
        onClick={() => setExpanded((v) => !v)}
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 2,
          py: 0.5,
          borderBottom: expanded ? 1 : 0,
          borderColor: "divider",
          cursor: "pointer",
          userSelect: "none",
          "&:hover": { bgcolor: "rgba(255,255,255,0.03)" },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <IconButton size="small" sx={{ color: "text.secondary", p: 0.25 }}>
            {expanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
          </IconButton>
          <Typography variant="subtitle2" sx={{ color: "text.secondary", fontSize: 13 }}>
            Execution Logs
          </Typography>
        </Box>
        {config && (
          <Chip
            label={config.label}
            color={config.color}
            size="small"
            variant="outlined"
          />
        )}
      </Box>
      {expanded && (
        <Box
          sx={{
            flex: 1,
            overflow: "auto",
            p: 2,
            fontFamily: '"Fira Code", "Cascadia Code", "Consolas", monospace',
            fontSize: 13,
            lineHeight: 1.7,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            color: status === "failed" ? "error.light" : "grey.300",
            bgcolor: "#0d1117",
          }}
        >
          {logs ? stripAnsi(logs) : (
            <Typography
              variant="body2"
              sx={{ color: "text.disabled", fontFamily: "inherit" }}
            >
              Click "Schedule now" to execute your Playwright script...
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
