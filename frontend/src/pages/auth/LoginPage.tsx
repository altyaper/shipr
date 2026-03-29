import { useState } from "react";
import { useNavigate, Link as RouterLink } from "react-router-dom";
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
import { authLogin, authResendConfirmation } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";

type Step = "email" | "password" | "unconfirmed";

export default function LoginPage() {
  const navigate = useNavigate();
  const { invalidate } = useAuth();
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
    setError("");
    setLoading(true);

    try {
      await authLogin(email, password);
      invalidate();
      navigate("/app");
    } catch (err: any) {
      const data = err.response?.data;
      if (data?.code === "EMAIL_NOT_CONFIRMED") {
        setEmail(data.email || email);
        setStep("unconfirmed");
      } else {
        setError(data?.error || "Login failed");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResendMessage("");
    try {
      await authResendConfirmation(email);
      setResendMessage("Confirmation email sent! Check your inbox.");
    } catch {
      setResendMessage("Failed to resend. Please try again.");
    }
  }

  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh" px={2}>
      <Paper sx={{ p: 4, maxWidth: 400, width: "100%" }}>
        <Typography variant="h5" fontWeight={600} mb={3}>
          {step === "unconfirmed" ? "Email not confirmed" : "Log in to Shipr"}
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
              Don't have an account?{" "}
              <Link component={RouterLink} to="/auth/signup">
                Sign up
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
              sx={{ mb: 1 }}
            />
            <Box textAlign="right" mb={2}>
              <Link component={RouterLink} to="/auth/forgot-password" variant="body2">
                Forgot password?
              </Link>
            </Box>
            <Button type="submit" variant="contained" fullWidth size="large" disabled={loading}>
              {loading ? "Logging in..." : "Log In"}
            </Button>
          </form>
        )}

        {step === "unconfirmed" && (
          <Box textAlign="center">
            <MailOutlineIcon sx={{ fontSize: 48, color: "warning.main", mb: 2 }} />
            <Typography variant="body1" mb={1}>
              You need to confirm your email before logging in.
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              We can send a new confirmation link to <strong>{email}</strong>.
            </Typography>
            {resendMessage && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {resendMessage}
              </Alert>
            )}
            <Button variant="contained" fullWidth onClick={handleResend} sx={{ mb: 1 }}>
              Resend confirmation email
            </Button>
            <Button
              variant="text"
              fullWidth
              onClick={() => { setStep("email"); setError(""); setResendMessage(""); }}
            >
              Back to login
            </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
