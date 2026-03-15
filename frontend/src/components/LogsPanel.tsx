import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import type { JobStatus } from "../services/api";
import { stripAnsi } from "../utils/stripAnsi";

interface LogsPanelProps {
  logs: string;
  status: JobStatus | null;
}

const STATUS_CONFIG: Record<string, { label: string; color: "default" | "info" | "warning" | "success" | "error" }> = {
  queued: { label: "Queued", color: "default" },
  running: { label: "Running", color: "info" },
  completed: { label: "Completed", color: "success" },
  failed: { label: "Failed", color: "error" },
};

export default function LogsPanel({ logs, status }: LogsPanelProps) {
  const config = status ? STATUS_CONFIG[status] : null;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Typography variant="subtitle2" sx={{ color: "text.secondary" }}>
          Execution Logs
        </Typography>
        {config && (
          <Chip
            label={config.label}
            color={config.color}
            size="small"
            variant="outlined"
          />
        )}
      </Box>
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
            Click "Run Check" to execute your Playwright script...
          </Typography>
        )}
      </Box>
    </Box>
  );
}
