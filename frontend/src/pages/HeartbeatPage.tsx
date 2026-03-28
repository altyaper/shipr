import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import LinearProgress from "@mui/material/LinearProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from "recharts";
import {
  getHeartbeat,
  getHeartbeatPings,
  getHeartbeatStateChanges,
  deleteHeartbeat,
  type HeartbeatStatus,
  type HeartbeatPing,
  type HeartbeatStateChange,
} from "../services/api";
import { timeAgo } from "../utils/dateUtils";

const STATUS_COLORS: Record<HeartbeatStatus, string> = {
  new: "#848d97",
  up: "#3fb950",
  late: "#d29922",
  down: "#f85149",
};

const STATUS_LABELS: Record<HeartbeatStatus, string> = {
  new: "New",
  up: "Up",
  late: "Late",
  down: "Down",
};

const STATE_DISPLAY: Record<string, { label: string; color: string }> = {
  new: { label: "NEW", color: "#848d97" },
  up: { label: "OK", color: "#3fb950" },
  late: { label: "LATE", color: "#d29922" },
  down: { label: "FAILING", color: "#f85149" },
};

function getStateDisplay(status: string | null) {
  if (!status) return { label: "UNKNOWN", color: "#848d97" };
  return STATE_DISPLAY[status] ?? { label: status.toUpperCase(), color: "#848d97" };
}

function formatPeriod(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  if (seconds < 3600) {
    const m = Math.round(seconds / 60);
    return `${m} minute${m !== 1 ? "s" : ""}`;
  }
  if (seconds < 86400) {
    const h = Math.round(seconds / 3600);
    return `${h} hour${h !== 1 ? "s" : ""}`;
  }
  const d = Math.round(seconds / 86400);
  return `${d} day${d !== 1 ? "s" : ""}`;
}

interface PingBucket {
  label: string;
  count: number;
  startMs: number;
  endMs: number;
}

function bucketizePings(pings: HeartbeatPing[], startMs: number, endMs: number, bucketCount: number): PingBucket[] {
  const range = endMs - startMs;
  const bucketSize = range / bucketCount;
  const buckets: PingBucket[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const bStart = startMs + i * bucketSize;
    const bEnd = bStart + bucketSize;
    const date = new Date(bStart);
    const label = date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    buckets.push({ label, count: 0, startMs: bStart, endMs: bEnd });
  }

  for (const ping of pings) {
    const t = new Date(ping.pingedAt).getTime();
    const idx = Math.min(Math.floor((t - startMs) / bucketSize), bucketCount - 1);
    if (idx >= 0 && idx < bucketCount) buckets[idx].count++;
  }

  return buckets;
}

export default function HeartbeatPage() {
  const { hashId } = useParams<{ hashId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const now = useMemo(() => new Date(), []);
  const startDate = useMemo(() => new Date(now.getTime() - 24 * 60 * 60 * 1000), [now]);
  const stateStartDate = useMemo(() => new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), [now]);

  const { data: heartbeat, isLoading } = useQuery({
    queryKey: ["heartbeat", hashId],
    queryFn: () => getHeartbeat(hashId!),
    enabled: !!hashId,
  });

  const { data: pings } = useQuery({
    queryKey: ["heartbeatPings", hashId],
    queryFn: () => getHeartbeatPings(hashId!, startDate.toISOString(), now.toISOString()),
    enabled: !!hashId,
  });

  const { data: stateChanges } = useQuery({
    queryKey: ["heartbeatStateChanges", hashId],
    queryFn: () => getHeartbeatStateChanges(hashId!, stateStartDate.toISOString(), now.toISOString()),
    enabled: !!hashId,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteHeartbeat(hashId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["heartbeats"] });
      navigate("/app/heartbeats");
    },
  });

  const pingUrl = hashId ? `${window.location.origin}/ping/${hashId}` : "";

  const handleCopy = () => {
    navigator.clipboard.writeText(pingUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const buckets = useMemo(() => {
    if (!pings) return [];
    return bucketizePings(pings, startDate.getTime(), now.getTime(), 48);
  }, [pings, startDate, now]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "hidden", display: "flex" }}>
        {/* Main content */}
        <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
          {heartbeat && (
            <Box>
              {/* Header */}
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  {heartbeat.name}
                </Typography>
                <Box sx={{ display: "flex", gap: 1.5 }}>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<EditIcon />}
                    onClick={() => navigate(`/app/heartbeats/${hashId}/edit`)}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outlined"
                    size="small"
                    color="error"
                    startIcon={<DeleteIcon />}
                    onClick={() => setDeleteOpen(true)}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Delete
                  </Button>
                </Box>
              </Box>

              {/* Ping URL */}
              <Paper sx={{ bgcolor: "#0d1117", p: 2, mb: 3, border: 1, borderColor: "divider" }}>
                <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 0.5 }}>
                  Ping URL
                </Typography>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Box
                    sx={{
                      flex: 1,
                      bgcolor: "#161b22",
                      border: 1,
                      borderColor: "divider",
                      borderRadius: 1,
                      px: 1.5,
                      py: 0.75,
                      fontFamily: "monospace",
                      fontSize: 13,
                      color: "text.primary",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {pingUrl}
                  </Box>
                  <Tooltip title={copied ? "Copied!" : "Copy"}>
                    <IconButton size="small" onClick={handleCopy} sx={{ color: "text.secondary" }}>
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Paper>

              {/* Summary stats */}
              <Box sx={{ display: "flex", gap: 3, mb: 3 }}>
                {[
                  { label: "Status", value: STATUS_LABELS[heartbeat.status], color: STATUS_COLORS[heartbeat.status] },
                  { label: "Last Ping", value: heartbeat.lastPingAt ? timeAgo(heartbeat.lastPingAt) : "Never" },
                  { label: "Period", value: formatPeriod(heartbeat.periodSeconds) },
                  { label: "Grace", value: formatPeriod(heartbeat.graceSeconds) },
                ].map((stat) => (
                  <Paper
                    key={stat.label}
                    sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2, flex: 1 }}
                  >
                    <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 10, fontWeight: 700, letterSpacing: 1, display: "block" }}>
                      {stat.label}
                    </Typography>
                    <Typography variant="body1" sx={{ fontWeight: 600, color: stat.color ?? "text.primary", mt: 0.5 }}>
                      {stat.value}
                    </Typography>
                  </Paper>
                ))}
              </Box>

              {/* Ping history chart */}
              <Paper sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2, mb: 3 }}>
                <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 1 }}>
                  Ping History (24h)
                </Typography>
                {buckets.length > 0 ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={buckets} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: "#848d97" }}
                        interval={Math.ceil(buckets.length / 8)}
                        tickLine={false}
                        axisLine={{ stroke: "#30363d" }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 10, fill: "#848d97" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: "#161b22", border: "1px solid #30363d", borderRadius: 4, fontSize: 12 }}
                        labelStyle={{ color: "#8b949e" }}
                        formatter={(value: number) => [`${value} ping${value !== 1 ? "s" : ""}`, "Count"]}
                      />
                      <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                        {buckets.map((b, i) => (
                          <Cell key={i} fill={b.count > 0 ? "#3fb950" : "#21262d"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
                    No pings recorded in the last 24 hours.
                  </Typography>
                )}
              </Paper>

              {/* State change log */}
              <Paper sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2 }}>
                <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 1 }}>
                  State Changes (7d)
                </Typography>
                {stateChanges && stateChanges.length > 0 ? (
                  <Box sx={{ display: "flex", flexDirection: "column" }}>
                    {stateChanges.map((sc: HeartbeatStateChange, i: number) => (
                      <Box key={sc.id}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, py: 1.5 }}>
                          <Box sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 28,
                            height: 28,
                            borderRadius: "50%",
                            bgcolor: `${STATUS_COLORS[sc.toStatus as HeartbeatStatus] ?? "#848d97"}22`,
                          }}>
                            {sc.toStatus === "up" ? (
                              <ArrowUpwardIcon sx={{ fontSize: 16, color: STATUS_COLORS.up }} />
                            ) : (
                              <ArrowDownwardIcon sx={{ fontSize: 16, color: STATUS_COLORS[sc.toStatus as HeartbeatStatus] ?? "#848d97" }} />
                            )}
                          </Box>
                          <Box sx={{ flex: 1 }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                              <Chip
                                label={sc.fromStatus}
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  bgcolor: `${STATUS_COLORS[sc.fromStatus as HeartbeatStatus] ?? "#848d97"}22`,
                                  color: STATUS_COLORS[sc.fromStatus as HeartbeatStatus] ?? "#848d97",
                                  borderRadius: 0.5,
                                }}
                              />
                              <Typography variant="caption" sx={{ color: "text.disabled" }}>
                                {"\u2192"}
                              </Typography>
                              <Chip
                                label={sc.toStatus}
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  bgcolor: `${STATUS_COLORS[sc.toStatus as HeartbeatStatus] ?? "#848d97"}22`,
                                  color: STATUS_COLORS[sc.toStatus as HeartbeatStatus] ?? "#848d97",
                                  borderRadius: 0.5,
                                }}
                              />
                            </Box>
                          </Box>
                          <Typography variant="caption" sx={{ color: "text.disabled", fontSize: 12 }}>
                            {timeAgo(sc.changedAt)}
                          </Typography>
                        </Box>
                        {i < stateChanges.length - 1 && <Divider sx={{ borderColor: "divider" }} />}
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
                    No state changes in the last 7 days.
                  </Typography>
                )}
              </Paper>

              {/* Delete dialog */}
              <Dialog
                open={deleteOpen}
                onClose={() => { if (!deleteMutation.isPending) setDeleteOpen(false); }}
                slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", minWidth: 360 } } }}
              >
                <DialogTitle sx={{ fontWeight: 700, fontSize: 16 }}>Delete heartbeat</DialogTitle>
                <DialogContent>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Are you sure you want to delete <strong>{heartbeat.name}</strong>? All ping history and state changes will be permanently removed.
                  </Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                  <Button
                    onClick={() => setDeleteOpen(false)}
                    disabled={deleteMutation.isPending}
                    sx={{ textTransform: "none", color: "text.secondary" }}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="contained"
                    color="error"
                    onClick={() => deleteMutation.mutate()}
                    disabled={deleteMutation.isPending}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    {deleteMutation.isPending ? "Deleting\u2026" : "Delete"}
                  </Button>
                </DialogActions>
              </Dialog>
            </Box>
          )}
        </Box>

        {/* Right sidebar — Ping events */}
        <Box
          sx={{
            width: 360,
            minWidth: 360,
            borderLeft: 1,
            borderColor: "divider",
            bgcolor: "#0d1117",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: "divider" }}>
            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
              All pings
            </Typography>
            <Typography variant="caption" sx={{ color: "text.disabled" }}>
              {pings?.length ?? 0} ping{(pings?.length ?? 0) !== 1 ? "s" : ""} (24h)
            </Typography>
          </Box>

          <Box sx={{ flex: 1, overflow: "auto", px: 1, py: 1 }}>
            {pings && pings.length === 0 && (
              <Typography variant="body2" sx={{ color: "text.disabled", textAlign: "center", py: 4 }}>
                No pings in the last 24 hours.
              </Typography>
            )}
            {pings?.map((ping: HeartbeatPing) => {
              const toState = getStateDisplay(ping.toStatus);
              const isTransition = ping.fromStatus !== ping.toStatus;
              return (
                <Paper
                  key={ping.hashId}
                  elevation={0}
                  onClick={() => navigate(`/app/heartbeats/${hashId}/pings/${ping.hashId}`)}
                  sx={{
                    bgcolor: "#161b22",
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1,
                    px: 1.5,
                    py: 1,
                    mb: 0.75,
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    cursor: "pointer",
                    "&:hover": { borderColor: "text.disabled" },
                  }}
                >
                  <Box sx={{ color: toState.color, display: "flex", alignItems: "center" }}>
                    {isTransition ? (
                      <ArrowUpwardIcon sx={{ fontSize: 16 }} />
                    ) : (
                      <CheckCircleOutlineIcon sx={{ fontSize: 16 }} />
                    )}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Chip
                      label={toState.label}
                      size="small"
                      sx={{
                        height: 18,
                        fontSize: 11,
                        fontWeight: 600,
                        bgcolor: `${toState.color}22`,
                        color: toState.color,
                        borderRadius: 0.5,
                      }}
                    />
                    <Typography variant="caption" sx={{ display: "block", color: "text.disabled", mt: 0.25, fontSize: 11 }}>
                      {timeAgo(ping.pingedAt)}
                    </Typography>
                  </Box>
                  <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, whiteSpace: "nowrap" }}>
                    {ping.method}
                  </Typography>
                </Paper>
              );
            })}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
