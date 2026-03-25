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
import { createAlertChannel, getAlertChannel, updateAlertChannel } from "../services/api";
import ChannelSubscriptions from "../components/ChannelSubscriptions";

export default function EmailChannelSetup() {
  const navigate = useNavigate();
  const { hashId } = useParams<{ hashId: string }>();
  const isEdit = Boolean(hashId);

  const [email, setEmail] = useState("");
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
    }
  }, [channel]);

  const createMutation = useMutation({
    mutationFn: () =>
      createAlertChannel({
        type: "email",
        name: email,
        config: { email },
      }),
    onSuccess: () => {
      navigate("/alerts");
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
        config: { email },
        enabled: channel?.enabled ?? true,
      }),
    onSuccess: () => {
      navigate("/alerts");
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
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        {isEdit ? "Edit Email Channel" : "Email Channel"}
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 3 }}>
        {isEdit
          ? "Update the email address for this alert channel."
          : "Enter the email address that will receive alert notifications."}
      </Typography>

      <Paper sx={{ bgcolor: "#0d1117", p: 3 }}>
        <TextField
          label="Email address"
          type="email"
          size="small"
          fullWidth
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          sx={{ mb: 3, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
        />
        <Box sx={{ display: "flex", gap: 2 }}>
          <Button
            variant="contained"
            color="success"
            onClick={handleSave}
            disabled={!email.trim() || isPending}
          >
            Save
          </Button>
          <Button variant="outlined" onClick={() => navigate("/alerts")}>
            Cancel
          </Button>
        </Box>
      </Paper>

      {isEdit && hashId && <ChannelSubscriptions channelHashId={hashId} />}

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
