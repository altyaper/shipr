import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import EmailIcon from "@mui/icons-material/Email";
import HttpIcon from "@mui/icons-material/Http";

export default function NewAlertChannel() {
  const navigate = useNavigate();

  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Add Alert Channel
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 4 }}>
        Choose an alert channel to receive notifications when your checks fail or recover.
      </Typography>

      <Typography variant="subtitle2" sx={{ color: "text.secondary", fontWeight: 700, mb: 2 }}>
        Messaging
      </Typography>
      <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
        <Paper
          onClick={() => navigate("/app/alerts/channels/new/email")}
          sx={{
            bgcolor: "#0d1117",
            p: 3,
            width: 280,
            cursor: "pointer",
            "&:hover": { bgcolor: "#161b22", borderColor: "primary.main" },
            border: "1px solid",
            borderColor: "divider",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <EmailIcon sx={{ fontSize: 40, color: "primary.main" }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Email
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", textAlign: "center" }}
          >
            Get alerts when a check fails and recovers in your inbox.
          </Typography>
        </Paper>

        <Paper
          onClick={() => navigate("/app/alerts/channels/new/webhook")}
          sx={{
            bgcolor: "#0d1117",
            p: 3,
            width: 280,
            cursor: "pointer",
            "&:hover": { bgcolor: "#161b22", borderColor: "primary.main" },
            border: "1px solid",
            borderColor: "divider",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <HttpIcon sx={{ fontSize: 40, color: "primary.main" }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Webhook
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "text.secondary", textAlign: "center" }}
          >
            Send HTTP requests when a check fails or recovers.
          </Typography>
        </Paper>
      </Box>
    </Box>
  );
}
