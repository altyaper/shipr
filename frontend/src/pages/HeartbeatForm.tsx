import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import {
  createHeartbeat,
  getHeartbeat,
  updateHeartbeat,
  listAlertChannels,
  type AlertChannel,
} from "../services/api";

type TimeUnit = "seconds" | "minutes" | "hours" | "days";

const UNIT_MULTIPLIERS: Record<TimeUnit, number> = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 86400,
};

function decomposeSeconds(totalSeconds: number): { value: number; unit: TimeUnit } {
  if (totalSeconds % 86400 === 0 && totalSeconds >= 86400) return { value: totalSeconds / 86400, unit: "days" };
  if (totalSeconds % 3600 === 0 && totalSeconds >= 3600) return { value: totalSeconds / 3600, unit: "hours" };
  if (totalSeconds % 60 === 0 && totalSeconds >= 60) return { value: totalSeconds / 60, unit: "minutes" };
  return { value: totalSeconds, unit: "seconds" };
}

export default function HeartbeatForm() {
  const navigate = useNavigate();
  const { hashId } = useParams<{ hashId: string }>();
  const isEdit = Boolean(hashId);
  const [newHashId] = useState(() => crypto.randomUUID());
  const effectiveHashId = hashId ?? newHashId;

  const [name, setName] = useState("");
  const [periodValue, setPeriodValue] = useState(5);
  const [periodUnit, setPeriodUnit] = useState<TimeUnit>("minutes");
  const [graceValue, setGraceValue] = useState(5);
  const [graceUnit, setGraceUnit] = useState<TimeUnit>("minutes");
  const [alertPolicy, setAlertPolicy] = useState<"global" | "custom">("global");
  const [consecutiveFailures, setConsecutiveFailures] = useState(1);
  const [failingForMinutes, setFailingForMinutes] = useState(0);
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [snack, setSnack] = useState<{ open: boolean; message: string; severity: "success" | "error" }>({
    open: false,
    message: "",
    severity: "success",
  });

  const { data: heartbeat, isLoading } = useQuery({
    queryKey: ["heartbeat", hashId],
    queryFn: () => getHeartbeat(hashId!),
    enabled: isEdit,
  });

  const { data: channels } = useQuery({
    queryKey: ["alert-channels"],
    queryFn: listAlertChannels,
  });

  useEffect(() => {
    if (heartbeat) {
      setName(heartbeat.name);
      const p = decomposeSeconds(heartbeat.periodSeconds);
      setPeriodValue(p.value);
      setPeriodUnit(p.unit);
      const g = decomposeSeconds(heartbeat.graceSeconds);
      setGraceValue(g.value);
      setGraceUnit(g.unit);
      setAlertPolicy(heartbeat.alertPolicy);
      if (heartbeat.alertConfig) {
        setConsecutiveFailures(heartbeat.alertConfig.consecutiveFailures ?? 1);
        setFailingForMinutes(heartbeat.alertConfig.failingForMinutes ?? 0);
      }
      setSelectedChannelIds(heartbeat.alertChannelIds);
    }
  }, [heartbeat]);

  const periodSeconds = periodValue * UNIT_MULTIPLIERS[periodUnit];
  const graceSeconds = graceValue * UNIT_MULTIPLIERS[graceUnit];

  const pingUrl = `${window.location.origin}/ping/${effectiveHashId}`;

  const createMutation = useMutation({
    mutationFn: () =>
      createHeartbeat({
        hashId: newHashId,
        name,
        periodSeconds,
        graceSeconds,
        alertPolicy,
        alertConfig: alertPolicy === "custom" ? { consecutiveFailures, failingForMinutes } : undefined,
        alertChannelIds: selectedChannelIds,
      }),
    onSuccess: () => navigate("/app/heartbeats"),
    onError: () => setSnack({ open: true, message: "Failed to create heartbeat", severity: "error" }),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateHeartbeat(hashId!, {
        name,
        periodSeconds,
        graceSeconds,
        alertPolicy,
        alertConfig: alertPolicy === "custom" ? { consecutiveFailures, failingForMinutes } : undefined,
        alertChannelIds: selectedChannelIds,
      }),
    onSuccess: () => navigate(`/app/heartbeats/${hashId}`),
    onError: () => setSnack({ open: true, message: "Failed to update heartbeat", severity: "error" }),
  });

  const handleSave = () => {
    if (!name.trim() || periodSeconds <= 0 || graceSeconds < 0) return;
    if (isEdit) updateMutation.mutate();
    else createMutation.mutate();
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleCopy = () => {
    if (pingUrl) {
      navigator.clipboard.writeText(pingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleChannelToggle = (channelHashId: string) => {
    setSelectedChannelIds((prev) =>
      prev.includes(channelHashId)
        ? prev.filter((id) => id !== channelHashId)
        : [...prev, channelHashId],
    );
  };

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      {isLoading && <LinearProgress sx={{ mb: 2 }} />}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 3 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            {isEdit ? "Edit Heartbeat" : "New Heartbeat"}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {isEdit
              ? "Update this heartbeat's settings."
              : "Configure a new heartbeat monitor. After creation, use the ping URL to send heartbeat signals."}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 2 }}>
          <Button variant="outlined" onClick={() => navigate(isEdit ? `/app/heartbeats/${hashId}` : "/app/heartbeats")} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="success"
            onClick={handleSave}
            disabled={!name.trim() || periodSeconds <= 0 || isPending}
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            {isPending ? "Saving\u2026" : "Save"}
          </Button>
        </Box>
      </Box>

      {/* Name */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 2 }}>
        <TextField
          label="Name"
          size="small"
          fullWidth
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Nightly DB backup"
          sx={{ "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
        />
      </Paper>

      {/* Ping URL */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 2 }}>
        <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 1 }}>
          Ping URL
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box
            sx={{
              flex: 1,
              bgcolor: "#161b22",
              border: 1,
              borderColor: "divider",
              borderRadius: 1,
              px: 1.5,
              py: 1,
              fontFamily: "monospace",
              fontSize: 13,
              color: "text.primary",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {pingUrl}
          </Box>
          <Tooltip title={copied ? "Copied!" : "Copy"}>
            <IconButton size="small" onClick={handleCopy} sx={{ color: "text.secondary" }}>
              <ContentCopyIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Paper>

      {/* Period & Grace */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 2 }}>
        <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 2 }}>
          Schedule
        </Typography>

        <Box sx={{ display: "flex", gap: 2, mb: 2 }}>
          <TextField
            label="Expected Period"
            type="number"
            size="small"
            value={periodValue}
            onChange={(e) => setPeriodValue(Math.max(1, parseInt(e.target.value) || 1))}
            sx={{ width: 160, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
          />
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Unit</InputLabel>
            <Select
              value={periodUnit}
              label="Unit"
              onChange={(e) => setPeriodUnit(e.target.value as TimeUnit)}
              sx={{ bgcolor: "#161b22" }}
            >
              <MenuItem value="seconds">Seconds</MenuItem>
              <MenuItem value="minutes">Minutes</MenuItem>
              <MenuItem value="hours">Hours</MenuItem>
              <MenuItem value="days">Days</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <Box sx={{ display: "flex", gap: 2 }}>
          <TextField
            label="Grace Period"
            type="number"
            size="small"
            value={graceValue}
            onChange={(e) => setGraceValue(Math.max(0, parseInt(e.target.value) || 0))}
            sx={{ width: 160, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
          />
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Unit</InputLabel>
            <Select
              value={graceUnit}
              label="Unit"
              onChange={(e) => setGraceUnit(e.target.value as TimeUnit)}
              sx={{ bgcolor: "#161b22" }}
            >
              <MenuItem value="seconds">Seconds</MenuItem>
              <MenuItem value="minutes">Minutes</MenuItem>
              <MenuItem value="hours">Hours</MenuItem>
              <MenuItem value="days">Days</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Paper>

      {/* Alert settings */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 2 }}>
        <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 2 }}>
          Alert Settings
        </Typography>

        <ToggleButtonGroup
          value={alertPolicy}
          exclusive
          onChange={(_e, v) => { if (v) setAlertPolicy(v); }}
          size="small"
          sx={{ mb: 2 }}
        >
          <ToggleButton
            value="global"
            sx={{ textTransform: "none", px: 2, fontSize: 13, fontWeight: 600 }}
          >
            Global
          </ToggleButton>
          <ToggleButton
            value="custom"
            sx={{ textTransform: "none", px: 2, fontSize: 13, fontWeight: 600 }}
          >
            Custom
          </ToggleButton>
        </ToggleButtonGroup>

        {alertPolicy === "custom" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 1 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>
                Alert when heartbeat fails
              </Typography>
              <TextField
                type="number"
                size="small"
                value={consecutiveFailures}
                onChange={(e) => setConsecutiveFailures(Math.max(1, parseInt(e.target.value) || 1))}
                sx={{ width: 80, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
              />
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                time(s)
              </Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>
                Alert when failing for more than
              </Typography>
              <TextField
                type="number"
                size="small"
                value={failingForMinutes}
                onChange={(e) => setFailingForMinutes(Math.max(0, parseInt(e.target.value) || 0))}
                sx={{ width: 80, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
              />
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                minute(s)
              </Typography>
            </Box>
          </Box>
        )}
      </Paper>

      {/* Channel selection */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3 }}>
        <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 2 }}>
          Alert Channels
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Select which channels to notify. If none are selected, all enabled channels will be used.
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {channels?.map((ch: AlertChannel) => (
            <Chip
              key={ch.hashId}
              label={ch.name}
              onClick={() => handleChannelToggle(ch.hashId)}
              color={selectedChannelIds.includes(ch.hashId) ? "success" : "default"}
              variant={selectedChannelIds.includes(ch.hashId) ? "filled" : "outlined"}
              sx={{ fontWeight: 600 }}
            />
          ))}
          {(!channels || channels.length === 0) && (
            <Typography variant="body2" sx={{ color: "text.disabled" }}>
              No alert channels configured. Go to Alerts to create one.
            </Typography>
          )}
        </Box>
      </Paper>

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
