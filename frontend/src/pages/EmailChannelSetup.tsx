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
import { createAlertChannel, getAlertChannel, updateAlertChannel, bulkUpdateAlertChannel } from "../services/api";
import type { NotificationEvents } from "../services/api";
import ChannelSubscriptions from "../components/ChannelSubscriptions";
import NotificationEventsSection, { DEFAULT_NOTIFICATION_EVENTS } from "../components/NotificationEventsSection";

export default function EmailChannelSetup() {
  const navigate = useNavigate();
  const { hashId } = useParams<{ hashId: string }>();
  const isEdit = Boolean(hashId);

  const [email, setEmail] = useState("");
  const [notificationEvents, setNotificationEvents] = useState<NotificationEvents>({ ...DEFAULT_NOTIFICATION_EVENTS });
  const [selectedCheckIds, setSelectedCheckIds] = useState<string[]>([]);
  const [snack, setSnack] = useState<{
    open: boolean;
    message: string;
    severity: "success" | "error";
  }>({ open: false, message: "", severity: "success" });

  const { data: channel, isLoading } = useQuery({
    queryKey: ["alert-channel", hashId],
    queryFn: () => getAlertChannel(hashId!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (channel) {
      setEmail(channel.config.email || channel.name);
      if (channel.config.notificationEvents) {
        setNotificationEvents(channel.config.notificationEvents);
      }
    }
  }, [channel]);

  const createMutation = useMutation({
    mutationFn: () =>
      createAlertChannel({
        type: "email",
        name: email,
        config: { email, notificationEvents },
      }),
    onSuccess: async (data) => {
      if (selectedCheckIds.length > 0) {
        await bulkUpdateAlertChannel(selectedCheckIds, data.hashId, "add");
      }
      navigate("/app/alerts");
    },
    onError: () => {
      setSnack({
        open: true,
        message: "Failed to create email channel",
        severity: "error",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateAlertChannel(hashId!, {
        name: email,
        config: { email, notificationEvents },
        enabled: channel?.enabled ?? true,
      }),
    onSuccess: () => {
      navigate("/app/alerts");
    },
    onError: () => {
      setSnack({
        open: true,
        message: "Failed to update email channel",
        severity: "error",
      });
    },
  });

  const handleSave = () => {
    if (!email.trim()) return;
    if (isEdit) {
      updateMutation.mutate();
    } else {
      createMutation.mutate();
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      {isLoading && <LinearProgress sx={{ mb: 2 }} />}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 3 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            {isEdit ? "Edit Email Channel" : "Email Channel"}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {isEdit
              ? "Update the email address for this alert channel."
              : "Enter the email address that will receive alert notifications."}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 2 }}>
          <Button variant="outlined" onClick={() => navigate("/app/alerts")}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="success"
            onClick={handleSave}
            disabled={!email.trim() || isPending}
          >
            Save
          </Button>
        </Box>
      </Box>

      <Paper sx={{ bgcolor: "#0d1117", p: 3 }}>
        <TextField
          label="Email address"
          type="email"
          size="small"
          fullWidth
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          sx={{ "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
        />
      </Paper>

      <Paper sx={{ bgcolor: "#0d1117", p: 3, mt: 2 }}>
        <NotificationEventsSection value={notificationEvents} onChange={setNotificationEvents} />
      </Paper>

      <ChannelSubscriptions
        channelHashId={isEdit ? hashId : undefined}
        localSelectedIds={selectedCheckIds}
        onLocalSelectionChange={setSelectedCheckIds}
      />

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
