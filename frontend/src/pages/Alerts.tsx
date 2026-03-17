import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export default function Alerts() {
  return (
    <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
        Alerts
      </Typography>
      <Typography variant="body2" sx={{ color: "text.disabled" }}>
        No alert channels configured yet.
      </Typography>
    </Box>
  );
}
