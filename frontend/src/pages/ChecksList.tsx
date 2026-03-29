import { useState, useMemo, useCallback, useRef } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import CircularProgress from "@mui/material/CircularProgress";
import LinearProgress from "@mui/material/LinearProgress";
import InputBase from "@mui/material/InputBase";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import AddIcon from "@mui/icons-material/Add";
import PlaylistAddCheckIcon from "@mui/icons-material/PlaylistAddCheck";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { listChecks, deleteCheck, getCheck, runCheck, getJobStatus, saveCheck, type CheckSummary, type CheckRun } from "../services/api";
import RunHistoryChart from "../components/RunHistoryChart";
import { timeAgo } from "../utils/dateUtils";

type StatusFilter = "all" | "healthy" | "degraded" | "failed";

const MS_24H = 24 * 60 * 60 * 1000;
const MS_7D = 7 * 24 * 60 * 60 * 1000;

function getRunsInWindow(runs: CheckRun[], windowMs: number): CheckRun[] {
  const cutoff = Date.now() - windowMs;
  return runs.filter((r) => new Date(r.createdAt).getTime() >= cutoff);
}

function successRate(runs: CheckRun[]): number | null {
  if (runs.length === 0) return null;
  const passed = runs.filter((r) => r.status === "healthy" || r.status === "completed").length;
  return Math.round((passed / runs.length) * 100);
}

function avgDuration(runs: CheckRun[]): number | null {
  const withDuration = runs.filter((r) => r.durationMs != null);
  if (withDuration.length === 0) return null;
  const sum = withDuration.reduce((s, r) => s + r.durationMs!, 0);
  return Math.round(sum / withDuration.length);
}

function formatAvgDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatFrequency(minutes: number | null): string {
  if (minutes == null) return "\u2014";
  if (minutes < 60) return `${minutes}m`;
  const hours = minutes / 60;
  return hours % 1 === 0 ? `${hours}h` : `${hours.toFixed(1)}h`;
}

function rateColor(rate: number): string {
  if (rate >= 95) return "#3fb950";
  if (rate >= 80) return "#d29922";
  return "#f85149";
}

export default function ChecksList() {
  const queryClient = useQueryClient();
  const { data: checks, isLoading } = useQuery({
    queryKey: ["checks"],
    queryFn: listChecks,
  });

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [nameFilter, setNameFilter] = useState("");
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuCheckId, setMenuCheckId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CheckSummary | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (hashId: string) => deleteCheck(hashId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checks"] });
      setDeleteTarget(null);
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (hashId: string) => {
      const check = await getCheck(hashId);
      await saveCheck({
        name: `${check.name} (copy)`,
        script: check.script,
        environment: check.environment,
        scheduleInterval: check.scheduleInterval,
        alertPolicy: check.alertPolicy,
        alertConfig: check.alertConfig,
        tags: check.tags,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checks"] });
    },
  });

  const [runningChecks, setRunningChecks] = useState<Set<string>>(new Set());
  const runningRef = useRef(runningChecks);
  runningRef.current = runningChecks;

  const scheduleCheck = useCallback(async (hashId: string) => {
    if (runningRef.current.has(hashId)) return;
    setRunningChecks((prev) => new Set(prev).add(hashId));
    try {
      const check = await getCheck(hashId);
      const { jobId } = await runCheck({
        script: check.script,
        environment: check.environment,
        checkHashId: hashId,
      });
      // Poll for completion
      const poll = async () => {
        for (;;) {
          const result = await getJobStatus(jobId);
          if (result.status === "healthy" || result.status === "degraded" || result.status === "failed") break;
          await new Promise((r) => setTimeout(r, 2000));
        }
      };
      await poll();
    } finally {
      setRunningChecks((prev) => {
        const next = new Set(prev);
        next.delete(hashId);
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["checks"] });
    }
  }, [queryClient]);

  const counts = useMemo(() => {
    if (!checks) return { total: 0, passing: 0, degraded: 0, failing: 0 };
    let passing = 0;
    let degraded = 0;
    let failing = 0;
    for (const c of checks) {
      if (c.previousRunStatus === "healthy" || c.previousRunStatus === "completed") passing++;
      else if (c.previousRunStatus === "degraded") degraded++;
      else if (c.previousRunStatus === "failed") failing++;
    }
    return { total: checks.length, passing, degraded, failing };
  }, [checks]);

  const availableTags = useMemo(() => {
    if (!checks) return [];
    const tagSet = new Set<string>();
    for (const c of checks) {
      for (const t of c.tags) tagSet.add(t);
    }
    return Array.from(tagSet).sort();
  }, [checks]);

  const filteredChecks = useMemo(() => {
    if (!checks) return [];
    const nameLower = nameFilter.toLowerCase();
    return checks.filter((c) => {
      if (filter === "healthy" && c.previousRunStatus !== "healthy" && c.previousRunStatus !== "completed") return false;
      if (filter === "degraded" && c.previousRunStatus !== "degraded") return false;
      if (filter === "failed" && c.previousRunStatus !== "failed") return false;
      if (nameLower && !c.name.toLowerCase().includes(nameLower)) return false;
      if (tagFilter.length > 0 && !tagFilter.every((t) => c.tags.includes(t))) return false;
      return true;
    });
  }, [checks, filter, nameFilter, tagFilter]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>
          Checks
        </Typography>

        {checks && checks.length > 0 && (
          <Box sx={{ display: "flex", gap: 1.5, mb: 2, alignItems: "center" }}>
            <InputBase
              placeholder="Filter by name…"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              sx={{
                width: 200,
                bgcolor: "#010409",
                borderRadius: 1,
                px: 1.5,
                py: 0.25,
                fontSize: 13,
                color: "text.primary",
                border: 1,
                borderColor: "divider",
              }}
            />
            {availableTags.length > 0 && (
              <Autocomplete
                multiple
                size="small"
                options={availableTags}
                value={tagFilter}
                onChange={(_e, v) => setTagFilter(v)}
                renderTags={(value, getTagProps) =>
                  value.map((tag, index) => (
                    <Chip
                      {...getTagProps({ index })}
                      key={tag}
                      label={tag}
                      size="small"
                      sx={{ height: 20, fontSize: 11, bgcolor: "#1a3a2a", color: "#3fb950" }}
                    />
                  ))
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder={tagFilter.length === 0 ? "Filter by tags…" : ""}
                    variant="outlined"
                    sx={{
                      minWidth: 180,
                      "& .MuiOutlinedInput-root": {
                        fontSize: 13,
                        bgcolor: "#010409",
                        "& fieldset": { borderColor: "divider" },
                      },
                    }}
                  />
                )}
              />
            )}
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
              label={`Passing ${counts.passing}`}
              color="success"
              variant={filter === "healthy" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "healthy" ? "all" : "healthy")}
              sx={{ fontWeight: 600 }}
            />
            <Chip
              icon={<WarningAmberIcon />}
              label={`Degraded ${counts.degraded}`}
              color="warning"
              variant={filter === "degraded" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "degraded" ? "all" : "degraded")}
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
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", py: 10 }}>
            <PlaylistAddCheckIcon sx={{ fontSize: 48, color: "text.disabled", mb: 2 }} />
            <Typography variant="h6" sx={{ fontWeight: 600, color: "text.secondary", mb: 1 }}>
              No checks yet
            </Typography>
            <Typography variant="body2" sx={{ color: "text.disabled", mb: 3, textAlign: "center", maxWidth: 400 }}>
              Checks run Playwright scripts on a schedule to monitor your web applications. Create one to start tracking uptime and performance.
            </Typography>
            <Button
              variant="contained"
              color="success"
              startIcon={<AddIcon />}
              onClick={() => { window.location.href = "/app/playground"; }}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              New Check
            </Button>
          </Box>
        )}

        {filteredChecks.length > 0 && (
          <TableContainer component={Paper} elevation={0} sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>History</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>24h</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>7d</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Avg</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Tags</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Frequency</TableCell>
                  <TableCell sx={{ width: 48 }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredChecks.map((check) => (
                  <TableRow
                    key={check.hashId}
                    hover
                    onClick={() => { window.location.href = `/app/checks/${check.hashId}`; }}
                    sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}
                  >
                    <TableCell>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        {runningChecks.has(check.hashId) ? (
                          <CircularProgress size={18} thickness={5} sx={{ color: "warning.main", flexShrink: 0 }} />
                        ) : check.previousRunStatus === "healthy" || check.previousRunStatus === "completed" ? (
                          <CheckCircleIcon sx={{ fontSize: 18, color: "success.main", flexShrink: 0 }} />
                        ) : check.previousRunStatus === "degraded" ? (
                          <WarningAmberIcon sx={{ fontSize: 18, color: "#d29922", flexShrink: 0 }} />
                        ) : check.previousRunStatus === "failed" ? (
                          <CancelIcon sx={{ fontSize: 18, color: "error.main", flexShrink: 0 }} />
                        ) : (
                          <Box sx={{ width: 18, height: 18, flexShrink: 0 }} />
                        )}
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {check.name}
                          </Typography>
                          {(() => {
                            const lastRun = check.recentRuns.length > 0 ? check.recentRuns[check.recentRuns.length - 1].createdAt : null;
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
                      <RunHistoryChart runs={check.recentRuns} />
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const rate = successRate(getRunsInWindow(check.recentRuns, MS_24H));
                        return rate != null ? (
                          <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: "monospace", fontSize: 13, color: rateColor(rate) }}>
                            {rate}%
                          </Typography>
                        ) : (
                          <Typography variant="caption" sx={{ color: "text.disabled" }}>{"\u2014"}</Typography>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const rate = successRate(getRunsInWindow(check.recentRuns, MS_7D));
                        return rate != null ? (
                          <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: "monospace", fontSize: 13, color: rateColor(rate) }}>
                            {rate}%
                          </Typography>
                        ) : (
                          <Typography variant="caption" sx={{ color: "text.disabled" }}>{"\u2014"}</Typography>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const avg = avgDuration(getRunsInWindow(check.recentRuns, MS_24H));
                        return avg != null ? (
                          <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 13, color: "text.secondary" }}>
                            {formatAvgDuration(avg)}
                          </Typography>
                        ) : (
                          <Typography variant="caption" sx={{ color: "text.disabled" }}>{"\u2014"}</Typography>
                        );
                      })()}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                        {check.tags.map((tag) => (
                          <Chip
                            key={tag}
                            label={tag}
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTagFilter((prev) =>
                                prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
                              );
                            }}
                            sx={{
                              height: 20,
                              fontSize: 11,
                              bgcolor: tagFilter.includes(tag) ? "success.main" : "#1a3a2a",
                              color: tagFilter.includes(tag) ? "#fff" : "#3fb950",
                              cursor: "pointer",
                              "&:hover": { bgcolor: tagFilter.includes(tag) ? "success.dark" : "#224433" },
                            }}
                          />
                        ))}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 13, color: "text.secondary" }}>
                        {formatFrequency(check.scheduleInterval)}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ px: 0.5 }}>
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuAnchor(e.currentTarget);
                          setMenuCheckId(check.hashId);
                        }}
                        sx={{ color: "text.secondary", "&:hover": { color: "text.primary" } }}
                      >
                        <MoreVertIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => { setMenuAnchor(null); setMenuCheckId(null); }}
          slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", minWidth: 180 } } }}
        >
          <MenuItem
            disabled={Boolean(menuCheckId && runningChecks.has(menuCheckId))}
            onClick={() => {
              const id = menuCheckId;
              setMenuAnchor(null);
              setMenuCheckId(null);
              if (id) scheduleCheck(id);
            }}
          >
            <ListItemIcon><PlayArrowIcon fontSize="small" sx={{ color: "success.main" }} /></ListItemIcon>
            <ListItemText>Schedule now</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => {
            const id = menuCheckId;
            setMenuAnchor(null);
            setMenuCheckId(null);
            if (id) window.location.href = `/app/checks/${id}/edit`;
          }}>
            <ListItemIcon><EditIcon fontSize="small" sx={{ color: "text.secondary" }} /></ListItemIcon>
            <ListItemText>Edit check</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => {
            const id = menuCheckId;
            setMenuAnchor(null);
            setMenuCheckId(null);
            if (id) duplicateMutation.mutate(id);
          }}>
            <ListItemIcon><ContentCopyIcon fontSize="small" sx={{ color: "text.secondary" }} /></ListItemIcon>
            <ListItemText>Duplicate</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => {
            const target = checks?.find((c) => c.hashId === menuCheckId) ?? null;
            setMenuAnchor(null);
            setMenuCheckId(null);
            setDeleteTarget(target);
          }}>
            <ListItemIcon><DeleteIcon fontSize="small" sx={{ color: "error.main" }} /></ListItemIcon>
            <ListItemText sx={{ color: "error.main" }}>Delete check</ListItemText>
          </MenuItem>
        </Menu>

        <Dialog
          open={Boolean(deleteTarget)}
          onClose={() => { if (!deleteMutation.isPending) setDeleteTarget(null); }}
          slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", minWidth: 360 } } }}
        >
          <DialogTitle sx={{ fontWeight: 700, fontSize: 16 }}>Delete check</DialogTitle>
          <DialogContent>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? All associated runs and events will be permanently removed.
            </Typography>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
              sx={{ textTransform: "none", color: "text.secondary" }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              color="error"
              onClick={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.hashId); }}
              disabled={deleteMutation.isPending}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogActions>
        </Dialog>

        {checks && checks.length > 0 && filteredChecks.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.disabled", mt: 1 }}>
            No checks match the selected filter.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
