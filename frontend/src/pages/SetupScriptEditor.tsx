import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import InputBase from "@mui/material/InputBase";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import LinearProgress from "@mui/material/LinearProgress";
import SaveIcon from "@mui/icons-material/Save";
import { useMutation } from "@tanstack/react-query";
import ScriptEditor from "../components/ScriptEditor";
import { getSetupScript, saveSetupScript, type SaveSetupScriptResponse } from "../services/api";

const DEFAULT_SETUP_SCRIPT = `import { test } from '@playwright/test';

test('setup: login', async ({ page }) => {
  await page.goto('https://example.com/login');

  // Fill in credentials
  await page.fill('#username', 'admin');
  await page.fill('#password', 'password');
  await page.click('button[type="submit"]');

  // Wait for navigation after login
  await page.waitForURL('**/dashboard');

  // Save authentication state (must use this exact path)
  await page.context().storageState({ path: '/app/tests/auth.json' });
});
`;

interface SnackState {
  open: boolean;
  message: string;
  severity: "success" | "error";
}

export default function SetupScriptEditor() {
  const { hashId: urlHashId } = useParams<{ hashId: string }>();
  const navigate = useNavigate();
  const [script, setScript] = useState(DEFAULT_SETUP_SCRIPT);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [hashId, setHashId] = useState<string | null>(urlHashId ?? null);
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState<SnackState>({ open: false, message: "", severity: "success" });
  const [justSaved, setJustSaved] = useState(false);
  const justSavedTimer = useRef<ReturnType<typeof setTimeout>>();

  // Load existing setup script when editing
  useEffect(() => {
    if (!urlHashId) return;

    setLoading(true);
    getSetupScript(urlHashId)
      .then((s) => {
        setScript(s.script);
        setName(s.name);
        setDescription(s.description ?? "");
        setHashId(s.hashId);
      })
      .catch(() => {
        setSnack({ open: true, message: "Setup script not found", severity: "error" });
        navigate("/setup-scripts");
      })
      .finally(() => setLoading(false));
  }, [urlHashId, navigate]);

  const saveMutation = useMutation({
    mutationFn: saveSetupScript,
    onSuccess: (data: SaveSetupScriptResponse) => {
      setSnack({ open: true, message: "Setup script saved", severity: "success" });
      setJustSaved(true);
      clearTimeout(justSavedTimer.current);
      justSavedTimer.current = setTimeout(() => setJustSaved(false), 2000);

      if (!hashId) {
        setHashId(data.hashId);
        navigate(`/setup-scripts/${data.hashId}/edit`, { replace: true });
      }
    },
    onError: () => {
      setSnack({ open: true, message: "Failed to save setup script", severity: "error" });
    },
  });

  const handleSave = useCallback(() => {
    if (!name.trim()) {
      setSnack({ open: true, message: "Name is required", severity: "error" });
      return;
    }
    saveMutation.mutate({
      name: name.trim(),
      script,
      description: description.trim() || null,
      hashId: hashId ?? undefined,
    });
  }, [saveMutation, name, script, description, hashId]);

  // Cmd+S / Ctrl+S keyboard shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleSave]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => clearTimeout(justSavedTimer.current);
  }, []);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {loading && <LinearProgress color="success" />}

      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", p: 2, gap: 2 }}>
        {/* Name + Description */}
        <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
          <InputBase
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Setup Script Name"
            disabled={loading}
            sx={{
              width: "25%",
              px: 1.5,
              py: 0.5,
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
          <TextField
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            size="small"
            disabled={loading}
            sx={{
              flex: 1,
              "& .MuiInputBase-root": { bgcolor: "#0d1117", fontSize: 13 },
            }}
          />
        </Box>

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
          <ScriptEditor value={script} onChange={setScript} disabled={loading} />
        </Paper>

        {/* Controls */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Button
            variant="contained"
            color="success"
            size="small"
            startIcon={<SaveIcon />}
            onClick={handleSave}
            disabled={loading || saveMutation.isPending}
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            {justSaved ? "Saved" : saveMutation.isPending ? "Saving..." : "Save"}
          </Button>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {hashId ? "Editing setup script" : "New setup script"}
          </Typography>
        </Box>
      </Box>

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
