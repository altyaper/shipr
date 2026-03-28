import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import Alert from "@mui/material/Alert";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import { authForgotPassword } from "../../services/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setError("");
    setLoading(true);

    try {
      await authForgotPassword(email);
      setSent(true);
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to send reset email");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh" px={2}>
      <Paper sx={{ p: 4, maxWidth: 400, width: "100%" }}>
        {!sent ? (
          <>
            <Typography variant="h5" fontWeight={600} mb={1}>
              Reset your password
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              Enter your email and we'll send you a link to reset your password.
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit}>
              <TextField
                label="Email"
                type="email"
                fullWidth
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                sx={{ mb: 3 }}
              />
              <Button type="submit" variant="contained" fullWidth size="large" disabled={loading}>
                {loading ? "Sending..." : "Send Reset Link"}
              </Button>
            </form>
            <Typography variant="body2" mt={2} textAlign="center">
              <Link component={RouterLink} to="/auth/login">
                Back to login
              </Link>
            </Typography>
          </>
        ) : (
          <Box textAlign="center">
            <MailOutlineIcon sx={{ fontSize: 48, color: "primary.main", mb: 2 }} />
            <Typography variant="h6" mb={1}>
              Check your email
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              If an account exists with <strong>{email}</strong>, we've sent a password reset link.
            </Typography>
            <Link component={RouterLink} to="/auth/login" variant="body2">
              Back to login
            </Link>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
