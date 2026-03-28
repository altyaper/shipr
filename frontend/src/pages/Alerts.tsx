import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import EmailIcon from "@mui/icons-material/Email";
import HttpIcon from "@mui/icons-material/Http";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import SendIcon from "@mui/icons-material/Send";
import CircularProgress from "@mui/material/CircularProgress";
import {
  getAlertsConfig,
  saveAlertsConfig,
  testEmail,
  testWebhook,
  listAlertChannels,
  deleteAlertChannel,
  type AlertsConfig,
  type AlertChannel,
} from "../services/api";

const DEFAULT_CONFIG: Omit<AlertsConfig, "channels"> = {
  escalation: { consecutiveFailures: 1 },
  reminders: { maxReminders: 3, intervalMinutes: 15 },
};

interface SnackState {
  open: boolean;
  message: string;
  severity: "success" | "error";
}

export default function Alerts() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [consecutiveFailures, setConsecutiveFailures] = useState(
    DEFAULT_CONFIG.escalation.consecutiveFailures,
  );
  const [maxReminders, setMaxReminders] = useState(
    DEFAULT_CONFIG.reminders.maxReminders,
  );
  const [intervalMinutes, setIntervalMinutes] = useState(
    DEFAULT_CONFIG.reminders.intervalMinutes,
  );
  const [testingChannelId, setTestingChannelId] = useState<string | null>(null);
  const [snack, setSnack] = useState<SnackState>({
    open: false,
    message: "",
    severity: "success",
  });

  const { data: configData } = useQuery({
    queryKey: ["alerts", "config"],
    queryFn: getAlertsConfig,
    retry: false,
  });

  const { data: channels = [], isLoading: channelsLoading } = useQuery({
    queryKey: ["alert-channels"],
    queryFn: listAlertChannels,
  });

  useEffect(() => {
    if (configData) {
      setConsecutiveFailures(configData.escalation.consecutiveFailures);
      setMaxReminders(configData.reminders.maxReminders);
      setIntervalMinutes(configData.reminders.intervalMinutes);
    }
  }, [configData]);

  const saveMutation = useMutation({
    mutationFn: saveAlertsConfig,
    onSuccess: () => {
      setSnack({
        open: true,
        message: "Alert configuration saved",
        severity: "success",
      });
    },
    onError: () => {
      setSnack({
        open: true,
        message: "Failed to save alert configuration",
        severity: "error",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAlertChannel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alert-channels"] });
      setSnack({
        open: true,
        message: "Channel deleted",
        severity: "success",
      });
    },
    onError: () => {
      setSnack({
        open: true,
        message: "Failed to delete channel",
        severity: "error",
      });
    },
  });

  const handleSave = () => {
    saveMutation.mutate({
      escalation: { consecutiveFailures },
      reminders: { maxReminders, intervalMinutes },
      channels: [],
    });
  };

  const handleDeleteChannel = (ch: AlertChannel) => {
    if (!confirm(`Delete channel "${ch.name}"?`)) return;
    deleteMutation.mutate(ch.hashId);
  };

  const handleTestEmail = async (channelId: string, email: string) => {
    setTestingChannelId(channelId);
    try {
      await testEmail(email);
      setSnack({ open: true, message: `Test email sent to ${email}`, severity: "success" });
    } catch {
      setSnack({ open: true, message: "Failed to send test email — check server credentials", severity: "error" });
    } finally {
      setTestingChannelId(null);
    }
  };

  const handleTestWebhook = async (ch: AlertChannel) => {
    setTestingChannelId(ch.hashId);
    try {
      const result = await testWebhook({
        method: ch.config.method || "POST",
        url: ch.config.url || "",
        name: ch.name,
        body: ch.config.body,
        headers: ch.config.headers,
      });
      if (result.ok) {
        setSnack({ open: true, message: `Test webhook sent — status ${result.status}`, severity: "success" });
      } else {
        setSnack({ open: true, message: result.error || "Webhook test failed", severity: "error" });
      }
    } catch {
      setSnack({ open: true, message: "Failed to send test webhook", severity: "error" });
    } finally {
      setTestingChannelId(null);
    }
  };

  const getChannelDestination = (ch: AlertChannel): string => {
    if (ch.type === "email") return ch.config.email || ch.name;
    if (ch.type === "webhook") {
      const url = ch.config.url || "";
      return `${ch.name} — ${url}`;
    }
    return ch.name;
  };

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      {channelsLoading && <LinearProgress sx={{ mb: 2 }} />}

      {/* Header */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 3,
        }}
      >
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Alerts
        </Typography>
        <Button
          variant="contained"
          color="success"
          onClick={handleSave}
          disabled={saveMutation.isPending}
        >
          Save
        </Button>
      </Box>

      {/* Escalation */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
          Escalation
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Configure how many consecutive failures trigger an alert.
        </Typography>
        <TextField
          label="Consecutive failures"
          type="number"
          size="small"
          value={consecutiveFailures}
          onChange={(e) =>
            setConsecutiveFailures(Math.max(1, Number(e.target.value)))
          }
          inputProps={{ min: 1 }}
          sx={{
            width: 220,
            "& .MuiInputBase-root": { bgcolor: "#161b22" },
          }}
        />
      </Paper>

      {/* Reminders */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
          Reminders
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Set how many reminder notifications to send and how often.
        </Typography>
        <Box sx={{ display: "flex", gap: 2 }}>
          <TextField
            label="Max reminders"
            type="number"
            size="small"
            value={maxReminders}
            onChange={(e) =>
              setMaxReminders(Math.max(0, Number(e.target.value)))
            }
            inputProps={{ min: 0 }}
            sx={{
              width: 220,
              "& .MuiInputBase-root": { bgcolor: "#161b22" },
            }}
          />
          <TextField
            label="Interval (minutes)"
            type="number"
            size="small"
            value={intervalMinutes}
            onChange={(e) =>
              setIntervalMinutes(Math.max(1, Number(e.target.value)))
            }
            inputProps={{ min: 1 }}
            sx={{
              width: 220,
              "& .MuiInputBase-root": { bgcolor: "#161b22" },
            }}
          />
        </Box>
      </Paper>

      {/* Alert Channels */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 2,
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Alert Channels
          </Typography>
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={() => navigate("/app/alerts/channels/new")}
          >
            Add Channel
          </Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell width={40} />
                <TableCell>Type</TableCell>
                <TableCell>Destination</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {channels.length === 0 && !channelsLoading && (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <Typography variant="body2" sx={{ color: "text.secondary", py: 2 }}>
                      No channels configured. Click "Add Channel" to get started.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {channels.map((ch) => (
                <TableRow
                  key={ch.hashId}
                  hover
                  sx={{ cursor: "pointer" }}
                  onClick={() =>
                    navigate(`/app/alerts/channels/${ch.hashId}/edit/${ch.type}`)
                  }
                >
                  <TableCell>
                    {ch.type === "email" ? (
                      <EmailIcon fontSize="small" sx={{ color: "text.secondary" }} />
                    ) : (
                      <HttpIcon fontSize="small" sx={{ color: "text.secondary" }} />
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={ch.type === "email" ? "Email" : "Webhook"}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{ fontFamily: "monospace" }}
                    >
                      {getChannelDestination(ch)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    {import.meta.env.DEV && ch.type === "email" && (
                      <Tooltip title="Send test email">
                        <span>
                          <IconButton
                            size="small"
                            onClick={() =>
                              handleTestEmail(ch.hashId, ch.config.email || ch.name)
                            }
                            disabled={testingChannelId === ch.hashId}
                          >
                            {testingChannelId === ch.hashId ? (
                              <CircularProgress size={18} />
                            ) : (
                              <SendIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                    )}
                    {ch.type === "webhook" && (
                      <Tooltip title="Send test post">
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => handleTestWebhook(ch)}
                            disabled={testingChannelId === ch.hashId}
                          >
                            {testingChannelId === ch.hashId ? (
                              <CircularProgress size={18} />
                            ) : (
                              <SendIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                    )}
                    <Tooltip title="Remove channel">
                      <span>
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteChannel(ch)}
                          disabled={deleteMutation.isPending}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Snackbar */}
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
