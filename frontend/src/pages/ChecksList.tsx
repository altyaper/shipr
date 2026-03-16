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
import { listChecks, type CheckSummary } from "../services/api";
import RunHistoryChart from "../components/RunHistoryChart";

type StatusFilter = "all" | "completed" | "failed";

const STATUS_COLOR: Record<string, "success" | "error" | "default"> = {
  completed: "success",
  failed: "error",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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

function getLastRunTime(check: CheckSummary): string | null {
  if (check.recentRuns.length === 0) return null;
  return check.recentRuns[check.recentRuns.length - 1].createdAt;
}

export default function ChecksList() {
  const { data: checks, isLoading } = useQuery({
    queryKey: ["checks"],
    queryFn: listChecks,
  });

  const [filter, setFilter] = useState<StatusFilter>("all");

  const counts = useMemo(() => {
    if (!checks) return { total: 0, passing: 0, failing: 0 };
    let passing = 0;
    let failing = 0;
    for (const c of checks) {
      if (c.previousRunStatus === "completed") passing++;
      else if (c.previousRunStatus === "failed") failing++;
    }
    return { total: checks.length, passing, failing };
  }, [checks]);

  const filteredChecks = useMemo(() => {
    if (!checks) return [];
    if (filter === "completed") return checks.filter((c) => c.previousRunStatus === "completed");
    if (filter === "failed") return checks.filter((c) => c.previousRunStatus === "failed");
    return checks;
  }, [checks, filter]);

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
              sx={{ textTransform: "none", fontWeight: 600, color: "text.primary" }}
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

      <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
          Checks
        </Typography>

        {checks && checks.length > 0 && (
          <Box sx={{ display: "flex", gap: 1.5, mb: 2 }}>
            <Chip
              icon={<FormatListBulletedIcon />}
              label={`All ${counts.total}`}
              variant={filter === "all" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "all" ? "all" : "all")}
              sx={{
                fontWeight: 600,
                ...(filter === "all" && { bgcolor: "action.selected" }),
              }}
            />
            <Chip
              icon={<CheckCircleOutlineIcon />}
              label={`Passing ${counts.passing}`}
              color="success"
              variant={filter === "completed" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "completed" ? "all" : "completed")}
              sx={{ fontWeight: 600 }}
            />
            <Chip
              icon={<ErrorOutlineIcon />}
              label={`Failing ${counts.failing}`}
              color="error"
              variant={filter === "failed" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "failed" ? "all" : "failed")}
              sx={{ fontWeight: 600 }}
            />
          </Box>
        )}

        {checks && checks.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.disabled" }}>
            No checks saved yet. Create one from the playground.
          </Typography>
        )}

        {filteredChecks.length > 0 && (
          <TableContainer component={Paper} elevation={0} sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Environment</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>History</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Last Run</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Updated</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredChecks.map((check) => (
                  <TableRow
                    key={check.hashId}
                    hover
                    onClick={() => { window.location.href = `/checks/${check.hashId}`; }}
                    sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}
                  >
                    <TableCell>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        {check.previousRunStatus === "completed" && (
                          <CheckCircleIcon sx={{ fontSize: 18, color: "success.main", flexShrink: 0 }} />
                        )}
                        {check.previousRunStatus === "failed" && (
                          <CancelIcon sx={{ fontSize: 18, color: "error.main", flexShrink: 0 }} />
                        )}
                        {!check.previousRunStatus && (
                          <Box sx={{ width: 18, height: 18, flexShrink: 0 }} />
                        )}
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {check.name}
                          </Typography>
                          {(() => {
                            const lastRun = getLastRunTime(check);
                            return lastRun ? (
                              <Typography variant="caption" sx={{ color: "text.disabled", lineHeight: 1 }}>
                                Ran {timeAgo(lastRun)}
                              </Typography>
                            ) : (
                              <Typography variant="caption" sx={{ color: "text.disabled", lineHeight: 1 }}>
                                Never run
                              </Typography>
                            );
                          })()}
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: "text.secondary", textTransform: "capitalize" }}>
                        {check.environment}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <RunHistoryChart runs={check.recentRuns} />
                    </TableCell>
                    <TableCell>
                      {check.previousRunStatus ? (
                        <Chip
                          label={check.previousRunStatus}
                          color={STATUS_COLOR[check.previousRunStatus] ?? "default"}
                          size="small"
                          variant="outlined"
                          sx={{ textTransform: "capitalize" }}
                        />
                      ) : (
                        <Typography variant="caption" sx={{ color: "text.disabled" }}>
                          Never
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {formatDate(check.updatedAt)}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {checks && checks.length > 0 && filteredChecks.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.disabled", mt: 1 }}>
            No checks match the selected filter.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
