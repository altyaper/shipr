import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";

export default function LandingPage() {
  return (
    <Box
      display="flex"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
      minHeight="100vh"
      px={2}
    >
      <Typography variant="h3" fontWeight={700} mb={1}>
        Shipr
      </Typography>
      <Typography variant="h6" color="text.secondary" mb={4} textAlign="center" maxWidth={500}>
        Monitor your web applications with Playwright checks, heartbeats, and real-time alerts.
      </Typography>
      <Stack direction="row" spacing={2}>
        <Button component={RouterLink} to="/auth/signup" variant="contained" size="large">
          Get Started
        </Button>
        <Button component={RouterLink} to="/auth/login" variant="outlined" size="large">
          Log In
        </Button>
      </Stack>
    </Box>
  );
}
