import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import { useQuery } from "@tanstack/react-query";
import { listEvents, type CheckEvent } from "../services/api";

type StatusFilter = "all" | "completed" | "failed";

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function formatDuration(ms: number | null): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function EventRow({ event }: { event: CheckEvent }) {
  return (
    <>
      <TableRow
        hover
        sx={{ cursor: "pointer", "& td": { borderBottom: event.status === "failed" && event.logs ? 0 : undefined } }}
        onClick={() => {
          window.location.href = `/events/${event.hashId}`;
        }}
      >
        <TableCell>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {event.status === "completed" && (
              <CheckCircleIcon sx={{ fontSize: 18, color: "success.main", flexShrink: 0 }} />
            )}
            {event.status === "failed" && (
              <CancelIcon sx={{ fontSize: 18, color: "error.main", flexShrink: 0 }} />
            )}
            {event.status !== "completed" && event.status !== "failed" && (
              <Box sx={{ width: 18, height: 18, flexShrink: 0 }} />
            )}
            <Typography
              variant="body2"
              sx={{
                fontWeight: 500,
                color: "text.primary",
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
              }}
              component="a"
              href={`/checks/${event.checkHashId}`}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            >
              {event.checkName}
            </Typography>
          </Box>
        </TableCell>
        <TableCell>
          <Typography variant="body2" sx={{ color: "text.secondary", textTransform: "capitalize" }}>
            {event.checkEnvironment}
          </Typography>
        </TableCell>
        <TableCell>
          <Chip
            label={event.status}
            color={event.status === "completed" ? "success" : event.status === "failed" ? "error" : "default"}
            size="small"
            variant="outlined"
            sx={{ textTransform: "capitalize" }}
          />
        </TableCell>
        <TableCell>
          <Typography variant="body2" sx={{ color: "text.secondary", fontFamily: "monospace", fontSize: 13 }}>
            {formatDuration(event.durationMs)}
          </Typography>
        </TableCell>
        <TableCell>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {timeAgo(event.createdAt)}
          </Typography>
        </TableCell>
      </TableRow>
      {event.status === "failed" && event.logs && (
        <TableRow>
          <TableCell colSpan={5} sx={{ pt: 0, pb: 1.5, px: 2 }}>
            <Box
              sx={{
                position: "relative",
                bgcolor: "#010409",
                borderRadius: 1,
                border: 1,
                borderColor: "divider",
                maxHeight: 120,
                overflow: "hidden",
              }}
            >
              <Typography
                variant="body2"
                component="pre"
                sx={{
                  fontFamily: "monospace",
                  fontSize: 11,
                  lineHeight: 1.5,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-all",
                  color: "text.secondary",
                  m: 0,
                  px: 1.5,
                  py: 1,
                }}
              >
                {event.logs}
              </Typography>
              <Box
                sx={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 48,
                  background: "linear-gradient(transparent, #010409)",
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "center",
                  pb: 0.5,
                }}
              >
                <Button
                  size="small"
                  href={`/events/${event.hashId}`}
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  sx={{
                    textTransform: "none",
                    color: "text.secondary",
                    fontSize: 11,
                    fontWeight: 600,
                    minHeight: 0,
                    py: 0.25,
                    px: 1.5,
                    "&:hover": { color: "text.primary", bgcolor: "action.hover" },
                  }}
                >
                  Show more
                </Button>
              </Box>
            </Box>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export default function EventsList() {
  const { data: events, isLoading } = useQuery({
    queryKey: ["events"],
    queryFn: listEvents,
  });

  const [filter, setFilter] = useState<StatusFilter>("all");

  const counts = useMemo(() => {
    if (!events) return { total: 0, completed: 0, failed: 0 };
    let completed = 0;
    let failed = 0;
    for (const e of events) {
      if (e.status === "completed") completed++;
      else if (e.status === "failed") failed++;
    }
    return { total: events.length, completed, failed };
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    if (filter === "completed") return events.filter((e) => e.status === "completed");
    if (filter === "failed") return events.filter((e) => e.status === "failed");
    return events;
  }, [events, filter]);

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
              sx={{ textTransform: "none", fontWeight: 600, color: "text.primary" }}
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

      <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
          Events
        </Typography>

        {events && events.length > 0 && (
          <Box sx={{ display: "flex", gap: 1.5, mb: 2 }}>
            <Chip
              icon={<FormatListBulletedIcon />}
              label={`All ${counts.total}`}
              variant={filter === "all" ? "filled" : "outlined"}
              onClick={() => setFilter("all")}
              sx={{
                fontWeight: 600,
                ...(filter === "all" && { bgcolor: "action.selected" }),
              }}
            />
            <Chip
              icon={<CheckCircleOutlineIcon />}
              label={`Completed ${counts.completed}`}
              color="success"
              variant={filter === "completed" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "completed" ? "all" : "completed")}
              sx={{ fontWeight: 600 }}
            />
            <Chip
              icon={<ErrorOutlineIcon />}
              label={`Failed ${counts.failed}`}
              color="error"
              variant={filter === "failed" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "failed" ? "all" : "failed")}
              sx={{ fontWeight: 600 }}
            />
          </Box>
        )}

        {events && events.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.disabled" }}>
            No events yet. Run a check to see results here.
          </Typography>
        )}

        {filteredEvents.length > 0 && (
          <TableContainer component={Paper} elevation={0} sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Check Name</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Environment</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Duration</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Time</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredEvents.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {events && events.length > 0 && filteredEvents.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.disabled", mt: 1 }}>
            No events match the selected filter.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
