import { useState, useEffect, useRef, useCallback } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import AssessmentIcon from "@mui/icons-material/Assessment";
import HomeIcon from "@mui/icons-material/Home";
import ScriptEditor, { DEFAULT_SCRIPT } from "../components/ScriptEditor";
import RunButton from "../components/RunButton";
import SaveButton, { type SaveButtonHandle } from "../components/SaveButton";
import EnvironmentSelector, { type Environment } from "../components/EnvironmentSelector";
import LogsPanel from "../components/LogsPanel";
import TestReport from "../components/TestReport";
import { useRunCheck } from "../hooks/useRunCheck";
import { useSaveCheck } from "../hooks/useSaveCheck";
import { getCheck } from "../services/api";

interface SnackState {
  open: boolean;
  message: string;
  severity: "success" | "error";
}

function getHashIdFromUrl(): string | null {
  const match = window.location.pathname.match(/^\/checks\/([A-Za-z0-9_-]+)$/);
  return match ? match[1] : null;
}

export default function Playground() {
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [environment, setEnvironment] = useState<Environment>("production");
  const [loading, setLoading] = useState(false);
  const { submit, logs, jobStatus, report, isSubmitting, isPolling } = useRunCheck();
  const [snack, setSnack] = useState<SnackState>({ open: false, message: "", severity: "success" });
  const [savedName, setSavedName] = useState<string | null>(null);
  const [hashId, setHashId] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const saveButtonRef = useRef<SaveButtonHandle>(null);
  const justSavedTimer = useRef<ReturnType<typeof setTimeout>>();

  // Auto-open test report when results arrive
  useEffect(() => {
    if (report) {
      setSidebarOpen(true);
    }
  }, [report]);

  // Load check from URL on mount
  useEffect(() => {
    const urlHashId = getHashIdFromUrl();
    if (!urlHashId) return;

    setLoading(true);
    getCheck(urlHashId)
      .then((check) => {
        setScript(check.script);
        setEnvironment(check.environment as Environment);
        setSavedName(check.name);
        setHashId(check.hashId);
      })
      .catch(() => {
        setSnack({ open: true, message: "Check not found", severity: "error" });
        window.history.replaceState(null, "", "/");
      })
      .finally(() => setLoading(false));
  }, []);

  const saveMutation = useSaveCheck(
    (data) => {
      setSnack({ open: true, message: `Check saved (${data.hashId})`, severity: "success" });
      setJustSaved(true);
      clearTimeout(justSavedTimer.current);
      justSavedTimer.current = setTimeout(() => setJustSaved(false), 2000);

      // Push hashId into URL on first save
      if (!hashId) {
        setHashId(data.hashId);
        window.history.pushState(null, "", `/checks/${data.hashId}`);
      }
    },
    () => setSnack({ open: true, message: "Failed to save check", severity: "error" }),
  );

  const busy = isSubmitting || isPolling;

  const handleRun = () => {
    if (!busy) {
      submit(script, environment, hashId ?? undefined);
    }
  };

  const handleSave = useCallback((name: string) => {
    setSavedName(name);
    saveMutation.mutate({ name, script, environment });
  }, [saveMutation, script, environment]);

  // Cmd+S / Ctrl+S keyboard shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        saveButtonRef.current?.trigger();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => clearTimeout(justSavedTimer.current);
  }, []);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh", bgcolor: "background.default" }}>
      {/* Header */}
      <AppBar position="static" elevation={0} sx={{ bgcolor: "#161b22", borderBottom: 1, borderColor: "divider" }}>
        <Toolbar variant="dense">
          <MonitorHeartIcon sx={{ mr: 1.5, color: "success.main" }} />
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 16, letterSpacing: 0.5 }}>
            Shipr
          </Typography>
          <Typography variant="caption" sx={{ ml: 1, color: "text.disabled" }}>
            Synthetic Monitoring
          </Typography>
        </Toolbar>
      </AppBar>

      {(busy || loading) && <LinearProgress color="success" />}

      {/* Main content */}
      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", p: 2, gap: 2 }}>
        {/* Icon + Test Report + Editor row */}
        <Box sx={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 0 }}>
          {/* Toggle icon rail */}
          <Box
            sx={{
              display: "flex",
              alignItems: "flex-start",
              pt: 1,
              pr: 1,
              flexShrink: 0,
            }}
          >
            <Tooltip title={sidebarOpen ? "Close Test Report" : "Test Report"} placement="right">
              <IconButton
                onClick={() => setSidebarOpen((v) => !v)}
                size="small"
                sx={{
                  color: sidebarOpen ? "success.main" : "text.secondary",
                  bgcolor: sidebarOpen ? "rgba(63, 185, 80, 0.12)" : "transparent",
                  "&:hover": { bgcolor: "rgba(63, 185, 80, 0.08)" },
                  borderRadius: 1,
                }}
              >
                <AssessmentIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>

          {/* Test Report panel (when open) */}
          {sidebarOpen && (
            <Paper
              elevation={0}
              sx={{
                width: 380,
                flexShrink: 0,
                display: "flex",
                flexDirection: "column",
                bgcolor: "#0d1117",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                overflow: "hidden",
                mr: 2,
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
                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13 }}>
                  Test Report
                </Typography>
              </Box>
              <Box sx={{ flex: 1, overflow: "auto" }}>
                <TestReport report={report} />
              </Box>
            </Paper>
          )}

          {/* Editor */}
          <Paper
            elevation={0}
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              bgcolor: "#0d1117",
              overflow: "hidden",
              minWidth: 0,
            }}
          >
            <ScriptEditor value={script} onChange={setScript} disabled={busy || loading} />
          </Paper>
        </Box>

        {/* Controls */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <RunButton onClick={handleRun} loading={busy} disabled={busy || loading} />
          <SaveButton
            ref={saveButtonRef}
            onSave={handleSave}
            loading={saveMutation.isPending}
            disabled={busy || loading}
            savedName={savedName}
            justSaved={justSaved}
          />
          <EnvironmentSelector value={environment} onChange={setEnvironment} disabled={busy || loading} />
        </Box>

        {/* Logs */}
        <Paper
          elevation={0}
          sx={{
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

      {/* Feedback snackbar */}
      <Snackbar
        open={snack.open}
        autoHideDuration={4000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnack((s) => ({ ...s, open: false }))}
          severity={snack.severity}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {snack.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
