import { useState } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import ScriptEditor, { DEFAULT_SCRIPT } from "../components/ScriptEditor";
import RunButton from "../components/RunButton";
import EnvironmentSelector, { type Environment } from "../components/EnvironmentSelector";
import LogsPanel from "../components/LogsPanel";
import { useRunCheck } from "../hooks/useRunCheck";

export default function Playground() {
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [environment, setEnvironment] = useState<Environment>("production");
  const { submit, logs, jobStatus, isSubmitting, isPolling } = useRunCheck();

  const busy = isSubmitting || isPolling;

  const handleRun = () => {
    if (!busy) {
      submit(script, environment);
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh", bgcolor: "background.default" }}>
      {/* Header */}
      <AppBar position="static" elevation={0} sx={{ bgcolor: "#161b22", borderBottom: 1, borderColor: "divider" }}>
        <Toolbar variant="dense">
          <MonitorHeartIcon sx={{ mr: 1.5, color: "success.main" }} />
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 16, letterSpacing: 0.5 }}>
            Bloombergly
          </Typography>
          <Typography variant="caption" sx={{ ml: 1, color: "text.disabled" }}>
            Synthetic Monitoring
          </Typography>
        </Toolbar>
      </AppBar>

      {busy && <LinearProgress color="success" />}

      {/* Main content */}
      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", p: 2, gap: 2 }}>
        {/* Editor */}
        <Paper
          elevation={0}
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            bgcolor: "#0d1117",
            overflow: "hidden",
            minHeight: 0,
          }}
        >
          <ScriptEditor value={script} onChange={setScript} disabled={busy} />
        </Paper>

        {/* Controls */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <RunButton onClick={handleRun} loading={busy} disabled={busy} />
          <EnvironmentSelector value={environment} onChange={setEnvironment} disabled={busy} />
        </Box>

        {/* Logs */}
        <Paper
          elevation={0}
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            bgcolor: "#0d1117",
            overflow: "hidden",
            minHeight: 0,
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
          }}
        >
          <LogsPanel logs={logs} status={jobStatus} />
        </Paper>
      </Box>
    </Box>
  );
}
