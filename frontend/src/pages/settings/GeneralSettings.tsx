import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Alert from "@mui/material/Alert";
import { useAuth } from "../../hooks/useAuth";
import { authDeleteAccount } from "../../services/api";

export default function GeneralSettings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setError("");
    setDeleting(true);
    try {
      await authDeleteAccount();
      await logout();
      navigate("/");
    } catch {
      setError("Failed to delete account. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Box sx={{ maxWidth: 600 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>
        General
      </Typography>

      {/* Account Information */}
      <Paper sx={{ bgcolor: "#0d1117", p: 3, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
          Account Information
        </Typography>
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            Email
          </Typography>
          <Typography variant="body1">{user?.email}</Typography>
        </Box>
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            Account ID
          </Typography>
          <Typography variant="body1" sx={{ fontFamily: "monospace", fontSize: 13 }}>
            {user?.hashId}
          </Typography>
        </Box>
      </Paper>

      {/* Danger Zone */}
      <Paper sx={{ bgcolor: "#0d1117", border: 1, borderColor: "error.dark", p: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1, color: "error.main" }}>
          Danger Zone
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Permanently remove your account and all of its data. This action is not reversible.
        </Typography>
        <Button
          variant="outlined"
          color="error"
          onClick={() => setDeleteOpen(true)}
        >
          Delete account
        </Button>
      </Paper>

      {/* Delete confirmation dialog */}
      <Dialog
        open={deleteOpen}
        onClose={() => { setDeleteOpen(false); setConfirmation(""); setError(""); }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Delete account</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Typography variant="body2" sx={{ mb: 2 }}>
            This will permanently delete your account and all associated data. This action cannot be undone.
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Type <strong>DELETE</strong> to confirm.
          </Typography>
          <TextField
            fullWidth
            size="small"
            autoFocus
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            placeholder="DELETE"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setDeleteOpen(false); setConfirmation(""); setError(""); }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={confirmation !== "DELETE" || deleting}
            onClick={handleDelete}
          >
            {deleting ? "Deleting..." : "Delete account"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
