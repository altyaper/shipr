import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import StopIcon from "@mui/icons-material/Stop";

interface RunButtonProps {
  onClick: () => void;
  loading: boolean;
  disabled?: boolean;
}

export default function RunButton({ onClick, loading, disabled }: RunButtonProps) {
  return (
    <Button
      variant="contained"
      color={loading ? "error" : "success"}
      startIcon={
        loading ? (
          <CircularProgress size={18} color="inherit" />
        ) : (
          <PlayArrowIcon />
        )
      }
      onClick={onClick}
      disabled={disabled}
      sx={{ fontWeight: 600, textTransform: "none", px: 3 }}
    >
      {loading ? "Scheduling..." : "Schedule now"}
    </Button>
  );
}
