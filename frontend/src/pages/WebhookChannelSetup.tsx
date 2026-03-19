import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import { createAlertChannel } from "../services/api";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

export default function WebhookChannelSetup() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [method, setMethod] = useState("POST");
  const [url, setUrl] = useState("");
  const [snack, setSnack] = useState<{
    open: boolean;
    message: string;
    severity: "success" | "error";
  }>({ open: false, message: "", severity: "success" });

  const mutation = useMutation({
    mutationFn: () =>
      createAlertChannel({
        type: "webhook",
        name,
        config: { method, url },
      }),
    onSuccess: () => {
      navigate("/alerts");
    },
    onError: () => {
      setSnack({
        open: true,
        message: "Failed to create webhook channel",
        severity: "error",
      });
    },
  });

  const handleSave = () => {
    if (!name.trim() || !url.trim()) return;
    mutation.mutate();
  };

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Webhook Channel
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 3 }}>
        Configure an HTTP webhook to receive alert notifications.
      </Typography>

      <Paper sx={{ bgcolor: "#0d1117", p: 3, maxWidth: 480 }}>
        <TextField
          label="Name"
          size="small"
          fullWidth
          value={name}
          onChange={(e) => setName(e.target.value)}
          sx={{ mb: 2, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
        />
        <FormControl size="small" fullWidth sx={{ mb: 2 }}>
          <InputLabel>Method</InputLabel>
          <Select
            value={method}
            label="Method"
            onChange={(e) => setMethod(e.target.value)}
            sx={{ bgcolor: "#161b22" }}
          >
            {HTTP_METHODS.map((m) => (
              <MenuItem key={m} value={m}>
                {m}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          label="URL"
          size="small"
          fullWidth
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/webhook"
          sx={{ mb: 3, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
        />
        <Box sx={{ display: "flex", gap: 2 }}>
          <Button
            variant="contained"
            color="success"
            onClick={handleSave}
            disabled={!name.trim() || !url.trim() || mutation.isPending}
          >
            Save
          </Button>
          <Button variant="outlined" onClick={() => navigate("/alerts")}>
            Cancel
          </Button>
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
