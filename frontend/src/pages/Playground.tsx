import { useState, useEffect, useRef, useCallback } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import IconButton from "@mui/material/IconButton";
import InputBase from "@mui/material/InputBase";
import Tooltip from "@mui/material/Tooltip";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import Slider from "@mui/material/Slider";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import TextField from "@mui/material/TextField";
import RadioGroup from "@mui/material/RadioGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import Autocomplete from "@mui/material/Autocomplete";
import Chip from "@mui/material/Chip";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AssessmentIcon from "@mui/icons-material/Assessment";
import SettingsIcon from "@mui/icons-material/Settings";
import ScriptEditor, { DEFAULT_SCRIPT } from "../components/ScriptEditor";
import RunButton from "../components/RunButton";
import SaveButton, { type SaveButtonHandle } from "../components/SaveButton";
import EnvironmentSelector, { type Environment } from "../components/EnvironmentSelector";
import LogsPanel from "../components/LogsPanel";
import TestReport from "../components/TestReport";
import { useRunCheck } from "../hooks/useRunCheck";
import { useSaveCheck } from "../hooks/useSaveCheck";
import { getCheck, listSetupScripts, type AlertPolicy, type SetupScriptSummary } from "../services/api";

interface SnackState {
  open: boolean;
  message: string;
  severity: "success" | "error";
}

function getHashIdFromUrl(): string | null {
  const match = window.location.pathname.match(/^\/checks\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : null;
}

const INTERVAL_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440];

const INTERVAL_MARKS = INTERVAL_STEPS.map((v, i) => ({
  value: i,
  label: v < 60 ? `${v}m` : `${v / 60}h`,
}));

function intervalLabel(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${minutes / 60} hr`;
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
  const [scheduleInterval, setScheduleInterval] = useState<number | null>(null);
  const [settingsAnchor, setSettingsAnchor] = useState<HTMLElement | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alertPolicy, setAlertPolicy] = useState<AlertPolicy>("global");
  const [consecutiveFailures, setConsecutiveFailures] = useState(1);
  const [maxReminders, setMaxReminders] = useState(3);
  const [reminderInterval, setReminderInterval] = useState(15);
  const [tags, setTags] = useState<string[]>([]);
  const [setupScriptHashId, setSetupScriptHashId] = useState<string | null>(null);
  const [setupScripts, setSetupScripts] = useState<SetupScriptSummary[]>([]);
  const saveButtonRef = useRef<SaveButtonHandle>(null);
  const justSavedTimer = useRef<ReturnType<typeof setTimeout>>();

  // Load available setup scripts
  useEffect(() => {
    listSetupScripts()
      .then(setSetupScripts)
      .catch(() => {});
  }, []);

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
        setScheduleInterval(check.scheduleInterval);
        setAlertPolicy(check.alertPolicy ?? "global");
        setSetupScriptHashId(check.setupScriptHashId ?? null);
        setTags(check.tags ?? []);
        if (check.alertConfig) {
          setConsecutiveFailures(check.alertConfig.consecutiveFailures);
          setMaxReminders(check.alertConfig.maxReminders);
          setReminderInterval(check.alertConfig.reminderIntervalMinutes);
        }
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
        window.history.pushState(null, "", `/checks/${data.hashId}/edit`);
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
    saveMutation.mutate({
      name,
      script,
      environment,
      scheduleInterval,
      alertPolicy,
      alertConfig: alertPolicy === "custom"
        ? { consecutiveFailures, maxReminders, reminderIntervalMinutes: reminderInterval }
        : null,
      setupScriptHashId,
      tags,
      hashId: hashId ?? undefined,
    });
  }, [saveMutation, script, environment, scheduleInterval, alertPolicy, consecutiveFailures, maxReminders, reminderInterval, setupScriptHashId, tags, hashId]);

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
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {/* Settings popover */}
      <Popover
        open={Boolean(settingsAnchor)}
        anchorEl={settingsAnchor}
        onClose={() => setSettingsAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", p: 2, width: 360 } } }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 14 }}>
            Settings
          </Typography>
          <Button
            variant="contained"
            color="success"
            size="small"
            sx={{ textTransform: "none", fontWeight: 600, fontSize: 12 }}
            onClick={() => {
              saveButtonRef.current?.trigger();
              setSettingsAnchor(null);
            }}
          >
            Apply & Close
          </Button>
        </Box>

        {/* Frequency */}
        <Accordion
          defaultExpanded
          disableGutters
          sx={{
            bgcolor: "transparent",
            backgroundImage: "none",
            boxShadow: "none",
            "&::before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon sx={{ color: "text.secondary", fontSize: 18 }} />}
            sx={{ minHeight: 36, px: 0, "& .MuiAccordionSummary-content": { my: 0.5 } }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13 }}>
              Frequency
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0, pt: 0, pb: 1 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 2 }}>
              {scheduleInterval != null
                ? `Runs every ${intervalLabel(scheduleInterval)}`
                : "No schedule set"}
            </Typography>
            <Slider
              value={scheduleInterval != null ? INTERVAL_STEPS.indexOf(scheduleInterval) : 0}
              min={0}
              max={INTERVAL_STEPS.length - 1}
              step={1}
              marks={INTERVAL_MARKS}
              valueLabelDisplay="off"
              onChange={(_, v) => setScheduleInterval(INTERVAL_STEPS[v as number])}
              sx={{
                color: "success.main",
                "& .MuiSlider-markLabel": { fontSize: 10, color: "text.secondary" },
                "& .MuiSlider-mark": { bgcolor: "divider" },
              }}
            />
          </AccordionDetails>
        </Accordion>

        {/* Alerts */}
        <Accordion
          disableGutters
          sx={{
            bgcolor: "transparent",
            backgroundImage: "none",
            boxShadow: "none",
            "&::before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon sx={{ color: "text.secondary", fontSize: 18 }} />}
            sx={{ minHeight: 36, px: 0, "& .MuiAccordionSummary-content": { my: 0.5 } }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13 }}>
              Alerts
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0, pt: 0, pb: 1 }}>
            <RadioGroup
              value={alertPolicy}
              onChange={(e) => setAlertPolicy(e.target.value as AlertPolicy)}
            >
              <FormControlLabel
                value="global"
                control={<Radio size="small" sx={{ color: "text.secondary", "&.Mui-checked": { color: "success.main" } }} />}
                label={
                  <Typography variant="body2" sx={{ fontSize: 13 }}>
                    Use global defaults
                  </Typography>
                }
              />
              <FormControlLabel
                value="custom"
                control={<Radio size="small" sx={{ color: "text.secondary", "&.Mui-checked": { color: "success.main" } }} />}
                label={
                  <Typography variant="body2" sx={{ fontSize: 13 }}>
                    Custom for this check
                  </Typography>
                }
              />
            </RadioGroup>
            {alertPolicy === "custom" && (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 1.5, pl: 3.5 }}>
                <TextField
                  label="Consecutive failures"
                  type="number"
                  size="small"
                  value={consecutiveFailures}
                  onChange={(e) => setConsecutiveFailures(Math.max(1, Number(e.target.value)))}
                  inputProps={{ min: 1 }}
                  fullWidth
                  sx={{ "& .MuiInputBase-root": { bgcolor: "#0d1117", fontSize: 13 } }}
                />
                <TextField
                  label="Max reminders"
                  type="number"
                  size="small"
                  value={maxReminders}
                  onChange={(e) => setMaxReminders(Math.max(0, Number(e.target.value)))}
                  inputProps={{ min: 0 }}
                  fullWidth
                  sx={{ "& .MuiInputBase-root": { bgcolor: "#0d1117", fontSize: 13 } }}
                />
                <TextField
                  label="Reminder interval (minutes)"
                  type="number"
                  size="small"
                  value={reminderInterval}
                  onChange={(e) => setReminderInterval(Math.max(1, Number(e.target.value)))}
                  inputProps={{ min: 1 }}
                  fullWidth
                  sx={{ "& .MuiInputBase-root": { bgcolor: "#0d1117", fontSize: 13 } }}
                />
              </Box>
            )}
          </AccordionDetails>
        </Accordion>

        {/* Setup Script */}
        <Accordion
          disableGutters
          sx={{
            bgcolor: "transparent",
            backgroundImage: "none",
            boxShadow: "none",
            "&::before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon sx={{ color: "text.secondary", fontSize: 18 }} />}
            sx={{ minHeight: 36, px: 0, "& .MuiAccordionSummary-content": { my: 0.5 } }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13 }}>
              Setup Script
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0, pt: 0, pb: 1 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1 }}>
              Run an auth/session setup before this check.
            </Typography>
            <Autocomplete
              options={setupScripts}
              getOptionLabel={(option) => option.name}
              value={setupScripts.find((s) => s.hashId === setupScriptHashId) ?? null}
              onChange={(_, newValue) => setSetupScriptHashId(newValue?.hashId ?? null)}
              isOptionEqualToValue={(option, value) => option.hashId === value.hashId}
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder="None"
                  size="small"
                  sx={{ "& .MuiInputBase-root": { bgcolor: "#0d1117", fontSize: 13 } }}
                />
              )}
              renderOption={(props, option) => (
                <li {...props} key={option.hashId}>
                  <Box>
                    <Typography variant="body2" sx={{ fontSize: 13 }}>{option.name}</Typography>
                    {option.description && (
                      <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
                        {option.description}
                      </Typography>
                    )}
                  </Box>
                </li>
              )}
            />
          </AccordionDetails>
        </Accordion>

        {/* Tags */}
        <Accordion
          disableGutters
          sx={{
            bgcolor: "transparent",
            backgroundImage: "none",
            boxShadow: "none",
            "&::before": { display: "none" },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon sx={{ color: "text.secondary", fontSize: 18 }} />}
            sx={{ minHeight: 36, px: 0, "& .MuiAccordionSummary-content": { my: 0.5 } }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: 13 }}>
              Tags
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0, pt: 0, pb: 1 }}>
            <Autocomplete
              multiple
              freeSolo
              options={[]}
              value={tags}
              onChange={(_, newValue) => setTags(newValue)}
              renderTags={(value, getTagProps) =>
                value.map((option, index) => {
                  const { key, ...rest } = getTagProps({ index });
                  return (
                    <Chip
                      key={key}
                      label={option}
                      size="small"
                      {...rest}
                      sx={{
                        bgcolor: "rgba(63, 185, 80, 0.12)",
                        color: "success.main",
                        "& .MuiChip-deleteIcon": { color: "success.main" },
                      }}
                    />
                  );
                })
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder={tags.length === 0 ? "Type and press Enter" : ""}
                  size="small"
                  sx={{ "& .MuiInputBase-root": { bgcolor: "#0d1117", fontSize: 13 } }}
                />
              )}
            />
          </AccordionDetails>
        </Accordion>
      </Popover>

      {(busy || loading) && <LinearProgress color="success" />}

      {/* Main content */}
      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", p: 2, gap: 2 }}>
        {/* Icon + Test Report + Editor row */}
        <Box sx={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 0 }}>
          {/* Toggle icon rail */}
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              pt: 1,
              pr: 1,
              gap: 0.5,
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
            <Tooltip title="Settings" placement="right">
              <IconButton
                size="small"
                sx={{
                  color: settingsAnchor ? "success.main" : "text.secondary",
                  "&:hover": { color: "text.primary" },
                  borderRadius: 1,
                }}
                onClick={(e) => setSettingsAnchor(settingsAnchor ? null : e.currentTarget)}
              >
                <SettingsIcon fontSize="small" />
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
          <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
            <InputBase
              value={savedName ?? ""}
              onChange={(e) => setSavedName(e.target.value)}
              placeholder="Untitled Check"
              disabled={busy || loading}
              sx={{
                width: "25%",
                px: 1.5,
                py: 0.5,
                mb: 1,
                fontSize: 14,
                fontWeight: 500,
                color: "text.primary",
                bgcolor: "#0d1117",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                "&:hover": { borderColor: "text.secondary" },
                "&.Mui-focused": { borderColor: "success.main" },
              }}
            />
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
