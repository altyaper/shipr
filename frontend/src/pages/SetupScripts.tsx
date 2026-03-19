import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Button from "@mui/material/Button";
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
import { listSetupScripts, deleteSetupScript, type SetupScriptSummary } from "../services/api";

interface SnackState {
  open: boolean;
  message: string;
  severity: "success" | "error";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function SetupScripts() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [snack, setSnack] = useState<SnackState>({ open: false, message: "", severity: "success" });
  const [deleteTarget, setDeleteTarget] = useState<SetupScriptSummary | null>(null);

  const { data: scripts, isLoading } = useQuery({
    queryKey: ["setup-scripts"],
    queryFn: listSetupScripts,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSetupScript,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["setup-scripts"] });
      setSnack({ open: true, message: "Setup script deleted", severity: "success" });
      setDeleteTarget(null);
    },
    onError: () => {
      setSnack({ open: true, message: "Failed to delete setup script", severity: "error" });
      setDeleteTarget(null);
    },
  });

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      {isLoading && <LinearProgress color="success" sx={{ mb: 2 }} />}

      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Setup Scripts
        </Typography>
        <Button
          variant="contained"
          color="success"
          size="small"
          startIcon={<AddIcon />}
          onClick={() => navigate("/setup-scripts/new")}
          sx={{ textTransform: "none", fontWeight: 600 }}
        >
          New Setup Script
        </Button>
      </Box>

      <Typography variant="body2" sx={{ color: "text.secondary", mb: 3 }}>
        Reusable authentication and session setup scripts that run before your checks.
        Setup scripts should save browser state using{" "}
        <code>page.context().storageState({"{"} path: &quot;auth.json&quot; {"}"})</code>.
      </Typography>

      {/* Table */}
      <Paper sx={{ bgcolor: "#0d1117" }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Updated</TableCell>
                <TableCell align="right" width={100}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {scripts?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4, color: "text.secondary" }}>
                    No setup scripts yet. Create one to get started.
                  </TableCell>
                </TableRow>
              )}
              {scripts?.map((s) => (
                <TableRow
                  key={s.hashId}
                  hover
                  sx={{ cursor: "pointer", "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}
                  onClick={() => navigate(`/setup-scripts/${s.hashId}/edit`)}
                >
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {s.name}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: "text.secondary", maxWidth: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {s.description || "—"}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: "text.secondary", fontSize: 13 }}>
                      {formatDate(s.createdAt)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: "text.secondary", fontSize: 13 }}>
                      {formatDate(s.updatedAt)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => navigate(`/setup-scripts/${s.hashId}/edit`)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={() => setDeleteTarget(s)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Delete confirmation dialog */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Delete Setup Script</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete &quot;{deleteTarget?.name}&quot;? Checks using this
            setup script will continue to run without a setup step.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            color="error"
            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.hashId)}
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
