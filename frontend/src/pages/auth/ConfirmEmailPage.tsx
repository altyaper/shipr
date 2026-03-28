import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { authConfirmEmail } from "../../services/api";
import { useAuth } from "../../hooks/useAuth";

export default function ConfirmEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { invalidate } = useAuth();
  const token = searchParams.get("token") || "";
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(true);

  useEffect(() => {
    if (!token) {
      setError("Invalid confirmation link.");
      setConfirming(false);
      return;
    }

    authConfirmEmail(token)
      .then((result) => {
        invalidate();
        setTimeout(() => navigate(result.redirect || "/app"), 1000);
      })
      .catch((err) => {
        setError(err.response?.data?.error || "Failed to confirm email");
      })
      .finally(() => {
        setConfirming(false);
      });
  }, [token, navigate, invalidate]);

  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh" px={2}>
      <Paper sx={{ p: 4, maxWidth: 400, width: "100%", textAlign: "center" }}>
        {confirming ? (
          <>
            <CircularProgress sx={{ mb: 2 }} />
            <Typography>Confirming your email...</Typography>
          </>
        ) : error ? (
          <Alert severity="error">{error}</Alert>
        ) : (
          <Alert severity="success">Email confirmed! Redirecting...</Alert>
        )}
      </Paper>
    </Box>
  );
}
