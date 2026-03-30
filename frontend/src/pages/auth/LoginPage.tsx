import { useState } from "react";
import { useNavigate, Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import Alert from "@mui/material/Alert";
import Divider from "@mui/material/Divider";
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
            <Divider sx={{ my: 2 }}>or</Divider>
            <Button
              variant="outlined"
              fullWidth
              size="large"
              href="/api/auth/google"
              startIcon={
                <svg width="18" height="18" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                  <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.0 24.0 0 0 0 0 21.56l7.98-6.19z"/>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
              }
              sx={{ textTransform: "none" }}
            >
              Continue with Google
            </Button>
            <Button
              variant="outlined"
              fullWidth
              size="large"
              href="/api/auth/github"
              startIcon={
                <svg width="18" height="18" viewBox="0 0 98 96" xmlns="http://www.w3.org/2000/svg">
                  <path fillRule="evenodd" clipRule="evenodd" d="M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z" fill="#24292f"/>
                </svg>
              }
              sx={{ textTransform: "none", mt: 1 }}
            >
              Continue with GitHub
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
