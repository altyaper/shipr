import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import Alert from "@mui/material/Alert";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import IconButton from "@mui/material/IconButton";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import { authSignup, authResendConfirmation } from "../../services/api";

type Step = "email" | "password" | "check-email";

export default function SignupPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setError("");
    setStep("password");
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setError("");
    setLoading(true);

    try {
      await authSignup(email, password);
      setStep("check-email");
    } catch (err: any) {
      setError(err.response?.data?.error || "Signup failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResendMessage("");
    try {
      await authResendConfirmation(email);
      setResendMessage("Confirmation email resent.");
    } catch {
      setResendMessage("Failed to resend. Please try again.");
    }
  }

  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh" px={2}>
      <Paper sx={{ p: 4, maxWidth: 400, width: "100%" }}>
        <Typography variant="h5" fontWeight={600} mb={3}>
          {step === "check-email" ? "Check your email" : "Create your account"}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {step === "email" && (
          <form onSubmit={handleEmailSubmit}>
            <TextField
              label="Email"
              type="email"
              fullWidth
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              sx={{ mb: 3 }}
            />
            <Button type="submit" variant="contained" fullWidth size="large">
              Continue
            </Button>
            <Typography variant="body2" mt={2} textAlign="center">
              Already have an account?{" "}
              <Link component={RouterLink} to="/auth/login">
                Log in
              </Link>
            </Typography>
          </form>
        )}

        {step === "password" && (
          <form onSubmit={handlePasswordSubmit}>
            <Box display="flex" alignItems="center" mb={2}>
              <IconButton size="small" onClick={() => setStep("email")} sx={{ mr: 1 }}>
                <ArrowBackIcon fontSize="small" />
              </IconButton>
              <Typography variant="body2" color="text.secondary">
                {email}
              </Typography>
            </Box>
            <TextField
              label="Password"
              type="password"
              fullWidth
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              helperText="Must be at least 8 characters"
              sx={{ mb: 3 }}
            />
            <Button type="submit" variant="contained" fullWidth size="large" disabled={loading}>
              {loading ? "Creating account..." : "Create Account"}
            </Button>
          </form>
        )}

        {step === "check-email" && (
          <Box textAlign="center">
            <MailOutlineIcon sx={{ fontSize: 48, color: "primary.main", mb: 2 }} />
            <Typography variant="body1" mb={2}>
              We sent a confirmation link to <strong>{email}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              Click the link in the email to confirm your account and get started.
            </Typography>
            {resendMessage && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {resendMessage}
              </Alert>
            )}
            <Button variant="text" onClick={handleResend}>
              Resend confirmation email
            </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
