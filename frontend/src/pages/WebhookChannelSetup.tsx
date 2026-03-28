import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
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
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import IconButton from "@mui/material/IconButton";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import LinearProgress from "@mui/material/LinearProgress";
import { createAlertChannel, getAlertChannel, updateAlertChannel, testWebhook, bulkUpdateAlertChannel } from "../services/api";
import type { NotificationEvents } from "../services/api";
import ChannelSubscriptions from "../components/ChannelSubscriptions";
import WebhookBodyEditor from "../components/WebhookBodyEditor";
import NotificationEventsSection, { DEFAULT_NOTIFICATION_EVENTS } from "../components/NotificationEventsSection";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

const DEFAULT_BODY = `{
  "alert": "{{ALERT_TITLE}}",
  "check": "{{CHECK_NAME}}",
  "status": "{{CHECK_STATUS}}",
  "environment": "{{CHECK_ENVIRONMENT}}",
  "failures": "{{CONSECUTIVE_FAILURES}}",
  "timestamp": "{{TIMESTAMP}}"
}`;

export default function WebhookChannelSetup() {
  const navigate = useNavigate();
  const { hashId } = useParams<{ hashId: string }>();
  const isEdit = Boolean(hashId);

  const [name, setName] = useState("");
  const [method, setMethod] = useState("POST");
  const [url, setUrl] = useState("");
  const [body, setBody] = useState(DEFAULT_BODY);
  const [headers, setHeaders] = useState<{ key: string; value: string }[]>([]);
  const [notificationEvents, setNotificationEvents] = useState<NotificationEvents>({ ...DEFAULT_NOTIFICATION_EVENTS });
  const [selectedCheckIds, setSelectedCheckIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState(0);
  const [validationError, setValidationError] = useState(false);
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
      setName(channel.name);
      setMethod(channel.config.method || "POST");
      setUrl(channel.config.url || "");
      setBody(channel.config.body || DEFAULT_BODY);
      setHeaders(channel.config.headers || []);
      if (channel.config.notificationEvents) {
        setNotificationEvents(channel.config.notificationEvents);
      }
    }
  }, [channel]);

  const createMutation = useMutation({
    mutationFn: () =>
      createAlertChannel({
        type: "webhook",
        name,
        config: { method, url, body, headers, notificationEvents },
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
        message: "Failed to create webhook channel",
        severity: "error",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateAlertChannel(hashId!, {
        name,
        config: { method, url, body, headers, notificationEvents },
        enabled: channel?.enabled ?? true,
      }),
    onSuccess: () => {
      navigate("/app/alerts");
    },
    onError: () => {
      setSnack({
        open: true,
        message: "Failed to update webhook channel",
        severity: "error",
      });
    },
  });

  const testMutation = useMutation({
    mutationFn: () => testWebhook({ method, url, name, body, headers }),
    onSuccess: (data) => {
      setSnack({
        open: true,
        message: data.ok
          ? `Test successful (HTTP ${data.status})`
          : `Test failed (HTTP ${data.status})`,
        severity: data.ok ? "success" : "error",
      });
    },
    onError: () => {
      setSnack({
        open: true,
        message: "Test request failed",
        severity: "error",
      });
    },
  });

  const handleTest = () => {
    if (!name.trim() || !url.trim()) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    testMutation.mutate();
  };

  const handleSave = () => {
    if (!name.trim() || !url.trim()) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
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
            {isEdit ? "Edit Webhook Channel" : "Webhook Channel"}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {isEdit
              ? "Update the webhook configuration for this alert channel."
              : "Configure an HTTP webhook to receive alert notifications."}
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
            disabled={!name.trim() || !url.trim() || isPending}
          >
            Save
          </Button>
        </Box>
      </Box>

      <Paper sx={{ bgcolor: "#0d1117", p: 3 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
          <Typography variant="subtitle2" sx={{ color: "text.secondary" }}>
            Channel configuration
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={handleTest}
            disabled={testMutation.isPending}
          >
            Test alert channel
          </Button>
        </Box>
        {validationError && (
          <Typography variant="body2" sx={{ color: "error.main", mb: 2 }}>
            Some required fields are empty or have errors.
          </Typography>
        )}
        <TextField
          label="Name"
          size="small"
          fullWidth
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={validationError && !name.trim()}
          helperText={validationError && !name.trim() ? "Name is required" : undefined}
          sx={{ mb: 2, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
        />
        <Box sx={{ display: "flex", gap: 2, mb: 2 }}>
          <FormControl size="small" required sx={{ minWidth: 120 }}>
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
            required
            autoComplete="off"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/webhook"
            error={validationError && !url.trim()}
            helperText={validationError && !url.trim() ? "URL is required" : undefined}
            sx={{ "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
          />
        </Box>

        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          sx={{
            borderBottom: 1,
            borderColor: "divider",
            minHeight: 40,
            "& .MuiTab-root": {
              textTransform: "none",
              fontWeight: 600,
              fontSize: 13,
              minHeight: 40,
              color: "text.secondary",
              "&.Mui-selected": { color: "text.primary" },
            },
            "& .MuiTabs-indicator": { bgcolor: "success.main" },
          }}
        >
          <Tab label="Body" />
          <Tab label="Headers" />
          <Tab label="Query Params" />
        </Tabs>

        {activeTab === 0 && (
          <Box sx={{ mt: 2, border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
            <WebhookBodyEditor value={body} onChange={setBody} />
          </Box>
        )}

        {activeTab === 1 && (
          <Box sx={{ mt: 2 }}>
            {headers.map((header, index) => (
              <Box key={index} sx={{ display: "flex", gap: 1, alignItems: "center", mb: 1 }}>
                <TextField
                  size="small"
                  placeholder="X-My-Header"
                  value={header.key}
                  onChange={(e) => {
                    const next = [...headers];
                    next[index] = { ...next[index], key: e.target.value };
                    setHeaders(next);
                  }}
                  sx={{ flex: 1, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
                />
                <TextField
                  size="small"
                  placeholder="Value"
                  value={header.value}
                  onChange={(e) => {
                    const next = [...headers];
                    next[index] = { ...next[index], value: e.target.value };
                    setHeaders(next);
                  }}
                  sx={{ flex: 1, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
                />
                <IconButton
                  size="small"
                  onClick={() => setHeaders(headers.filter((_, i) => i !== index))}
                  sx={{ color: "text.secondary", "&:hover": { color: "error.main" } }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={() => setHeaders([...headers, { key: "", value: "" }])}
              sx={{ textTransform: "none", mt: headers.length ? 0.5 : 0 }}
            >
              Add header
            </Button>
          </Box>
        )}

        {activeTab === 2 && (
          <Box sx={{ mt: 2, p: 3, textAlign: "center" }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Query parameters configuration coming soon.
            </Typography>
          </Box>
        )}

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
