import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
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
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import SendIcon from "@mui/icons-material/Send";
import CircularProgress from "@mui/material/CircularProgress";
import {
  getAlertsConfig,
  saveAlertsConfig,
  testEmail,
  type AlertsConfig,
} from "../services/api";

const DEFAULT_CONFIG: AlertsConfig = {
  escalation: { consecutiveFailures: 1 },
  reminders: { maxReminders: 3, intervalMinutes: 15 },
  channels: [
    {
      id: "default-email",
      type: "email",
      destination: "jorgechavzns@gmail.com",
      enabled: true,
    },
  ],
};

interface SnackState {
  open: boolean;
  message: string;
  severity: "success" | "error";
}

export default function Alerts() {
  const [consecutiveFailures, setConsecutiveFailures] = useState(
    DEFAULT_CONFIG.escalation.consecutiveFailures,
  );
  const [maxReminders, setMaxReminders] = useState(
    DEFAULT_CONFIG.reminders.maxReminders,
  );
  const [intervalMinutes, setIntervalMinutes] = useState(
    DEFAULT_CONFIG.reminders.intervalMinutes,
  );
  const [channels, setChannels] = useState(DEFAULT_CONFIG.channels);
  const [testingChannelId, setTestingChannelId] = useState<string | null>(null);
  const [snack, setSnack] = useState<SnackState>({
    open: false,
    message: "",
    severity: "success",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["alerts", "config"],
    queryFn: getAlertsConfig,
    retry: false,
  });

  useEffect(() => {
    const config = data ?? DEFAULT_CONFIG;
    setConsecutiveFailures(config.escalation.consecutiveFailures);
    setMaxReminders(config.reminders.maxReminders);
    setIntervalMinutes(config.reminders.intervalMinutes);
    setChannels(config.channels);
  }, [data]);

  const mutation = useMutation({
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

  const handleSave = () => {
    mutation.mutate({
      escalation: { consecutiveFailures },
      reminders: { maxReminders, intervalMinutes },
      channels,
    });
  };

  const handleTestEmail = async (channelId: string, destination: string) => {
    setTestingChannelId(channelId);
    try {
      await testEmail(destination);
      setSnack({ open: true, message: `Test email sent to ${destination}`, severity: "success" });
    } catch {
      setSnack({ open: true, message: "Failed to send test email — check server credentials", severity: "error" });
    } finally {
      setTestingChannelId(null);
    }
  };

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      {isLoading && <LinearProgress sx={{ mb: 2 }} />}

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
          disabled={mutation.isPending}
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
          <Button size="small" startIcon={<AddIcon />} disabled>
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
              {channels.map((ch) => (
                <TableRow key={ch.id}>
                  <TableCell>
                    <EmailIcon fontSize="small" sx={{ color: "text.secondary" }} />
                  </TableCell>
                  <TableCell>
                    <Chip label="Email" size="small" />
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{ fontFamily: "monospace" }}
                    >
                      {ch.destination}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    {import.meta.env.DEV && (
                      <Tooltip title="Send test email">
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => handleTestEmail(ch.id, ch.destination)}
                            disabled={testingChannelId === ch.id}
                          >
                            {testingChannelId === ch.id ? (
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
                        <IconButton size="small" disabled>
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
