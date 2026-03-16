import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useQuery } from "@tanstack/react-query";
import { getEvent } from "../services/api";

function formatDuration(ms: number | null): string {
  if (ms == null) return "\u2014";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString();
}

export default function EventDetail() {
  const hashId = window.location.pathname.split("/events/")[1];

  const { data: event, isLoading, error } = useQuery({
    queryKey: ["event", hashId],
    queryFn: () => getEvent(hashId),
    enabled: !!hashId,
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh", bgcolor: "background.default" }}>
      <AppBar position="static" elevation={0} sx={{ bgcolor: "#161b22", borderBottom: 1, borderColor: "divider" }}>
        <Toolbar variant="dense">
          <MonitorHeartIcon sx={{ mr: 1.5, color: "success.main" }} />
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 16, letterSpacing: 0.5 }}>
            Shipr
          </Typography>
          <Box sx={{ display: "flex", gap: 1, ml: 3, flex: 1 }}>
            <Button
              size="small"
              href="/"
              sx={{ textTransform: "none", fontWeight: 600, color: "text.secondary", "&:hover": { color: "text.primary" } }}
            >
              Checks
            </Button>
            <Button
              size="small"
              href="/events"
              sx={{ textTransform: "none", fontWeight: 600, color: "text.secondary", "&:hover": { color: "text.primary" } }}
            >
              Events
            </Button>
          </Box>
          <Button
            variant="contained"
            color="success"
            size="small"
            startIcon={<AddIcon />}
            href="/playground"
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            New Check
          </Button>
        </Toolbar>
      </AppBar>

      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "auto", p: 3, maxWidth: 900, mx: "auto", width: "100%" }}>
        <Button
          size="small"
          href="/events"
          startIcon={<ArrowBackIcon />}
          sx={{ textTransform: "none", color: "text.secondary", mb: 2, "&:hover": { color: "text.primary" } }}
        >
          Back to Events
        </Button>

        {error && (
          <Typography variant="body2" sx={{ color: "error.main" }}>
            Failed to load event.
          </Typography>
        )}

        {event && (
          <>
            <Paper
              elevation={0}
              sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 3, mb: 3 }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  Event Detail
                </Typography>
                <Chip
                  label={event.status}
                  color={event.status === "completed" ? "success" : event.status === "failed" ? "error" : "default"}
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "capitalize" }}
                />
              </Box>

              <Box sx={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 1.5, rowGap: 1 }}>
                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Check
                </Typography>
                <Typography
                  variant="body2"
                  component="a"
                  href={`/checks/${event.checkHashId}`}
                  sx={{ color: "success.main", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
                >
                  {event.checkName}
                </Typography>

                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Environment
                </Typography>
                <Typography variant="body2" sx={{ textTransform: "capitalize" }}>
                  {event.checkEnvironment}
                </Typography>

                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Duration
                </Typography>
                <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
                  {formatDuration(event.durationMs)}
                </Typography>

                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Timestamp
                </Typography>
                <Typography variant="body2">
                  {formatTimestamp(event.createdAt)}
                </Typography>
              </Box>
            </Paper>

            {event.logs && (
              <Paper
                elevation={0}
                sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 3 }}
              >
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 2, fontSize: 16 }}>
                  Logs
                </Typography>
                <Box
                  sx={{
                    bgcolor: "#010409",
                    borderRadius: 1,
                    border: 1,
                    borderColor: "divider",
                    p: 2,
                    maxHeight: 500,
                    overflow: "auto",
                  }}
                >
                  <Typography
                    variant="body2"
                    component="pre"
                    sx={{
                      fontFamily: "monospace",
                      fontSize: 12,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-all",
                      color: "text.secondary",
                      m: 0,
                    }}
                  >
                    {event.logs}
                  </Typography>
                </Box>
              </Paper>
            )}
          </>
        )}
      </Box>
    </Box>
  );
}
