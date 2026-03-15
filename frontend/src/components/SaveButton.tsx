import { useState, useCallback, useImperativeHandle, forwardRef } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import CircularProgress from "@mui/material/CircularProgress";
import SaveIcon from "@mui/icons-material/Save";
import CheckIcon from "@mui/icons-material/Check";

export interface SaveButtonHandle {
  trigger: () => void;
}

interface SaveButtonProps {
  onSave: (name: string) => void;
  loading: boolean;
  disabled?: boolean;
  savedName: string | null;
  justSaved: boolean;
}

const SaveButton = forwardRef<SaveButtonHandle, SaveButtonProps>(
  function SaveButton({ onSave, loading, disabled, savedName, justSaved }, ref) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState("");

    const trigger = useCallback(() => {
      if (loading || disabled) return;
      if (savedName) {
        onSave(savedName);
      } else {
        setName("");
        setOpen(true);
      }
    }, [loading, disabled, savedName, onSave]);

    useImperativeHandle(ref, () => ({ trigger }), [trigger]);

    const handleClose = () => {
      if (!loading) setOpen(false);
    };

    const handleConfirm = () => {
      const trimmed = name.trim();
      if (trimmed) {
        onSave(trimmed);
        setOpen(false);
      }
    };

    let label = "Save Check";
    let icon = <SaveIcon />;
    if (loading) {
      label = "Saving...";
      icon = <CircularProgress size={18} color="inherit" />;
    } else if (justSaved) {
      label = "Saved!";
      icon = <CheckIcon />;
    }

    return (
      <>
        <Button
          variant="outlined"
          color={justSaved ? "success" : "success"}
          startIcon={icon}
          onClick={trigger}
          disabled={disabled || loading}
          sx={{
            fontWeight: 600,
            textTransform: "none",
            px: 3,
            transition: "all 0.2s ease",
            ...(justSaved && {
              borderColor: "success.main",
              bgcolor: "rgba(63, 185, 80, 0.12)",
            }),
          }}
        >
          {label}
        </Button>

        <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
          <DialogTitle>Save Check</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              label="Check Name"
              fullWidth
              variant="outlined"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleConfirm();
              }}
              sx={{ mt: 1 }}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClose}>Cancel</Button>
            <Button onClick={handleConfirm} variant="contained" color="success" disabled={!name.trim()}>
              Save
            </Button>
          </DialogActions>
        </Dialog>
      </>
    );
  },
);

export default SaveButton;
