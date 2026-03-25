import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import FormGroup from "@mui/material/FormGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import Checkbox from "@mui/material/Checkbox";
import CancelIcon from "@mui/icons-material/Cancel";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import type { NotificationEvents } from "../services/api";

export const DEFAULT_NOTIFICATION_EVENTS: NotificationEvents = {
  recovery: true,
  degradation: false,
  failure: true,
};

interface NotificationEventsSectionProps {
  value: NotificationEvents;
  onChange: (value: NotificationEvents) => void;
}

export default function NotificationEventsSection({ value, onChange }: NotificationEventsSectionProps) {
  const handleChange = (key: keyof NotificationEvents) => {
    onChange({ ...value, [key]: !value[key] });
  };

  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
        Notification events
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
        Send alert notifications when...
      </Typography>
      <FormGroup>
        <FormControlLabel
          control={
            <Checkbox
              checked={value.failure}
              onChange={() => handleChange("failure")}
              size="small"
            />
          }
          label={
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <CancelIcon sx={{ fontSize: 18, color: "#e53e3e" }} />
              <span>A check fails</span>
            </Box>
          }
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={value.degradation}
              onChange={() => handleChange("degradation")}
              size="small"
            />
          }
          label={
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <WarningAmberIcon sx={{ fontSize: 18, color: "#d29922" }} />
              <span>A check degrades</span>
            </Box>
          }
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={value.recovery}
              onChange={() => handleChange("recovery")}
              size="small"
            />
          }
          label={
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <CheckCircleIcon sx={{ fontSize: 18, color: "#38a169" }} />
              <span>A check recovers</span>
            </Box>
          }
        />
      </FormGroup>
    </Box>
  );
}
