import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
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
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogActions from "@mui/material/DialogActions";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import {
  listEnvVariables,
  createEnvVariable,
  updateEnvVariable,
  deleteEnvVariable,
  type EnvVariable,
} from "../services/api";

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

interface SnackState {
  open: boolean;
  message: string;
  severity: "success" | "error";
}

interface EditState {
  hashId: string;
  key: string;
  value: string;
}

export default function EnvironmentVariables() {
  const queryClient = useQueryClient();

  // Add form state
  const [newEnvKey, setNewEnvKey] = useState("");
  const [newEnvValue, setNewEnvValue] = useState("");
  const [newSecretKey, setNewSecretKey] = useState("");
  const [newSecretValue, setNewSecretValue] = useState("");

  // Inline edit state
  const [editing, setEditing] = useState<EditState | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<EnvVariable | null>(null);

  const [snack, setSnack] = useState<SnackState>({
    open: false,
    message: "",
    severity: "success",
  });

  const { data: allVars = [], isLoading } = useQuery({
    queryKey: ["env-variables"],
    queryFn: listEnvVariables,
  });

  const envVars = allVars.filter((v) => !v.isSecret);
  const secrets = allVars.filter((v) => v.isSecret);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["env-variables"] });

  const createMutation = useMutation({
    mutationFn: createEnvVariable,
    onSuccess: (_data, variables) => {
      invalidate();
      setSnack({
        open: true,
        message: `${variables.isSecret ? "Secret" : "Variable"} "${variables.key}" created`,
        severity: "success",
      });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.error || "Failed to create environment variable";
      setSnack({ open: true, message: msg, severity: "error" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ hashId, payload }: { hashId: string; payload: { key: string; value?: string } }) =>
      updateEnvVariable(hashId, payload),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      setSnack({ open: true, message: "Updated successfully", severity: "success" });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.error || "Failed to update";
      setSnack({ open: true, message: msg, severity: "error" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteEnvVariable,
    onSuccess: () => {
      invalidate();
      setSnack({ open: true, message: "Deleted successfully", severity: "success" });
    },
    onError: () => {
      setSnack({ open: true, message: "Failed to delete", severity: "error" });
    },
  });

  const handleAddEnvVar = () => {
    const key = newEnvKey.trim();
    const value = newEnvValue.trim();
    if (!key || !KEY_PATTERN.test(key)) return;
    if (!value) return;
    createMutation.mutate({ key, value, isSecret: false });
    setNewEnvKey("");
    setNewEnvValue("");
  };

  const handleAddSecret = () => {
    const key = newSecretKey.trim();
    const value = newSecretValue.trim();
    if (!key || !KEY_PATTERN.test(key)) return;
    if (!value) return;
    createMutation.mutate({ key, value, isSecret: true });
    setNewSecretKey("");
    setNewSecretValue("");
  };

  const handleDeleteClick = (v: EnvVariable) => {
    setDeleteTarget(v);
  };

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.hashId);
    setDeleteTarget(null);
  };

  const handleStartEdit = (v: EnvVariable) => {
    setEditing({ hashId: v.hashId, key: v.key, value: "" });
  };

  const handleSaveEdit = (isSecret: boolean) => {
    if (!editing) return;
    const key = editing.key.trim();
    if (!key || !KEY_PATTERN.test(key)) return;

    const payload: { key: string; value?: string } = { key };
    if (isSecret) {
      if (editing.value) payload.value = editing.value;
    } else {
      if (!editing.value) return;
      payload.value = editing.value;
    }
    updateMutation.mutate({ hashId: editing.hashId, payload });
  };

  const inputSx = { "& .MuiInputBase-root": { bgcolor: "#161b22" } };

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      {isLoading && <LinearProgress sx={{ mb: 2 }} />}

      {/* Header */}
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>
        Environment Variables
      </Typography>

      {/* ── Environment Variables section ── */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
          Environment Variables
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Non-sensitive configuration data available to all checks.
        </Typography>

        {/* Add form */}
        <Box sx={{ display: "flex", gap: 2, mb: 2 }}>
          <TextField
            label="Key"
            size="small"
            value={newEnvKey}
            onChange={(e) => setNewEnvKey(e.target.value.toUpperCase())}
            placeholder="MY_VARIABLE"
            error={!!newEnvKey && !KEY_PATTERN.test(newEnvKey)}
            helperText={
              newEnvKey && !KEY_PATTERN.test(newEnvKey)
                ? "Letters, digits, and underscores only"
                : undefined
            }
            sx={{ flex: 1, ...inputSx }}
          />
          <TextField
            label="Value"
            size="small"
            value={newEnvValue}
            onChange={(e) => setNewEnvValue(e.target.value)}
            placeholder="my-value"
            sx={{ flex: 1, ...inputSx }}
          />
          <Button
            variant="contained"
            color="success"
            startIcon={<AddIcon />}
            onClick={handleAddEnvVar}
            disabled={
              createMutation.isPending ||
              !newEnvKey.trim() ||
              !KEY_PATTERN.test(newEnvKey) ||
              !newEnvValue.trim()
            }
            sx={{ textTransform: "none", whiteSpace: "nowrap" }}
          >
            Add
          </Button>
        </Box>

        {/* Table */}
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Key</TableCell>
                <TableCell>Value</TableCell>
                <TableCell align="right" width={100}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {envVars.length === 0 && !isLoading && (
                <TableRow>
                  <TableCell colSpan={3} align="center">
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary", py: 2 }}
                    >
                      No environment variables configured.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {envVars.map((v) => {
                const isEditing = editing?.hashId === v.hashId;
                return (
                  <TableRow key={v.hashId} hover>
                    <TableCell>
                      {isEditing ? (
                        <TextField
                          size="small"
                          value={editing.key}
                          onChange={(e) =>
                            setEditing({ ...editing, key: e.target.value.toUpperCase() })
                          }
                          error={!KEY_PATTERN.test(editing.key)}
                          sx={inputSx}
                        />
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{ fontFamily: "monospace" }}
                        >
                          {v.key}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {isEditing ? (
                        <TextField
                          size="small"
                          value={editing.value}
                          onChange={(e) =>
                            setEditing({ ...editing, value: e.target.value })
                          }
                          placeholder={v.value ?? ""}
                          sx={inputSx}
                        />
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{ fontFamily: "monospace" }}
                        >
                          {v.value}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {isEditing ? (
                        <>
                          <Tooltip title="Save">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleSaveEdit(false)}
                                disabled={updateMutation.isPending}
                              >
                                <CheckIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="Cancel">
                            <IconButton
                              size="small"
                              onClick={() => setEditing(null)}
                            >
                              <CloseIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      ) : (
                        <>
                          <Tooltip title="Edit">
                            <IconButton
                              size="small"
                              onClick={() =>
                                handleStartEdit(v)
                              }
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleDeleteClick(v)}
                                disabled={deleteMutation.isPending}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* ── Secrets section ── */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
          Secrets
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Encrypted sensitive data. Values are never revealed after creation.
        </Typography>

        {/* Add form */}
        <Box sx={{ display: "flex", gap: 2, mb: 2 }}>
          <TextField
            label="Key"
            size="small"
            value={newSecretKey}
            onChange={(e) => setNewSecretKey(e.target.value.toUpperCase())}
            placeholder="MY_SECRET"
            error={!!newSecretKey && !KEY_PATTERN.test(newSecretKey)}
            helperText={
              newSecretKey && !KEY_PATTERN.test(newSecretKey)
                ? "Letters, digits, and underscores only"
                : undefined
            }
            sx={{ flex: 1, ...inputSx }}
          />
          <TextField
            label="Value"
            size="small"
            type="password"
            value={newSecretValue}
            onChange={(e) => setNewSecretValue(e.target.value)}
            placeholder="Enter secret value"
            sx={{ flex: 1, ...inputSx }}
          />
          <Button
            variant="contained"
            color="success"
            startIcon={<AddIcon />}
            onClick={handleAddSecret}
            disabled={
              createMutation.isPending ||
              !newSecretKey.trim() ||
              !KEY_PATTERN.test(newSecretKey) ||
              !newSecretValue.trim()
            }
            sx={{ textTransform: "none", whiteSpace: "nowrap" }}
          >
            Add
          </Button>
        </Box>

        {/* Table */}
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Key</TableCell>
                <TableCell>Value</TableCell>
                <TableCell align="right" width={100}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {secrets.length === 0 && !isLoading && (
                <TableRow>
                  <TableCell colSpan={3} align="center">
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary", py: 2 }}
                    >
                      No secrets configured.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {secrets.map((v) => {
                const isEditing = editing?.hashId === v.hashId;
                return (
                  <TableRow key={v.hashId} hover>
                    <TableCell>
                      {isEditing ? (
                        <TextField
                          size="small"
                          value={editing.key}
                          onChange={(e) =>
                            setEditing({ ...editing, key: e.target.value.toUpperCase() })
                          }
                          error={!KEY_PATTERN.test(editing.key)}
                          sx={inputSx}
                        />
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{ fontFamily: "monospace" }}
                        >
                          {v.key}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {isEditing ? (
                        <TextField
                          size="small"
                          type="password"
                          value={editing.value}
                          onChange={(e) =>
                            setEditing({ ...editing, value: e.target.value })
                          }
                          placeholder="Enter new value to override"
                          sx={inputSx}
                        />
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{ color: "text.disabled", letterSpacing: 2 }}
                        >
                          ••••••••
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {isEditing ? (
                        <>
                          <Tooltip title="Save">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleSaveEdit(true)}
                                disabled={updateMutation.isPending}
                              >
                                <CheckIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="Cancel">
                            <IconButton
                              size="small"
                              onClick={() => setEditing(null)}
                            >
                              <CloseIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </>
                      ) : (
                        <>
                          <Tooltip title="Edit">
                            <IconButton
                              size="small"
                              onClick={() => handleStartEdit(v)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleDeleteClick(v)}
                                disabled={deleteMutation.isPending}
                              >
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Delete confirmation dialog */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        slotProps={{ paper: { sx: { bgcolor: "#161b22", backgroundImage: "none" } } }}
      >
        <DialogTitle>Delete {deleteTarget?.isSecret ? "secret" : "variable"}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete{" "}
            <strong>{deleteTarget?.key}</strong>? This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteConfirm}
            disabled={deleteMutation.isPending}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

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
