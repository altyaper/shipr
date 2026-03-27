import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import {
  getCheck,
  archiveTestErrorGroup,
  deleteTestErrorGroup,
  type CheckRunPoint,
  type TestErrorGroupRecord,
} from "../services/api";
import { useRunCheck } from "../hooks/useRunCheck";
import CheckRunsChart, { type BucketData } from "../components/CheckRunsChart";
import CheckMetricsSummary from "../components/CheckMetricsSummary";
import CheckDurationChart from "../components/CheckDurationChart";
import LoadingMetricsChart from "../components/LoadingMetricsChart";
import ErrorGroupsSection from "../components/ErrorGroupsSection";
import ErrorCountsChart from "../components/ErrorCountsChart";
import { formatDuration, timeAgo } from "../utils/dateUtils";
import { stripAnsi } from "../utils/stripAnsi";

const STATUS_CONFIG: Record<string, { color: string; icon: React.ReactNode }> = {
  healthy: { color: "#3fb950", icon: <CheckCircleOutlineIcon sx={{ fontSize: 16 }} /> },
  completed: { color: "#3fb950", icon: <CheckCircleOutlineIcon sx={{ fontSize: 16 }} /> },
  degraded: { color: "#d29922", icon: <ErrorOutlineIcon sx={{ fontSize: 16, color: "#d29922" }} /> },
  failed: { color: "#f85149", icon: <ErrorOutlineIcon sx={{ fontSize: 16 }} /> },
};

const DEFAULT_STATUS = { color: "#848d97", icon: <HourglassEmptyIcon sx={{ fontSize: 16 }} /> };

function getStatusConfig(status: string) {
  return STATUS_CONFIG[status] ?? DEFAULT_STATUS;
}

export default function CheckPage() {
  const { hashId } = useParams<{ hashId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: check, isLoading } = useQuery({
    queryKey: ["check", hashId],
    queryFn: () => getCheck(hashId!),
    enabled: !!hashId,
  });

  const [allRuns, setAllRuns] = useState<CheckRunPoint[]>([]);
  const [selectedBucket, setSelectedBucket] = useState<BucketData | null>(null);
  const [selectedBucketIndex, setSelectedBucketIndex] = useState<number | null>(null);

  const { submit, jobStatus, isSubmitting } = useRunCheck();
  const [runStartedAt, setRunStartedAt] = useState<string | null>(null);
  const prevJobStatus = useRef(jobStatus);

  const [selectedErrorGroup, setSelectedErrorGroup] = useState<TestErrorGroupRecord | null>(null);

  const archiveMutation = useMutation({
    mutationFn: (groupHashId: string) => archiveTestErrorGroup(hashId!, groupHashId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["testErrorGroups", hashId] });
      setSelectedErrorGroup(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (groupHashId: string) => deleteTestErrorGroup(hashId!, groupHashId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["testErrorGroups", hashId] });
      setSelectedErrorGroup(null);
    },
  });

  // When the job reaches a terminal state, refetch runs data
  useEffect(() => {
    const wasActive = prevJobStatus.current === "queued" || prevJobStatus.current === "running";
    const isTerminal = jobStatus === "healthy" || jobStatus === "degraded" || jobStatus === "failed";
    if (wasActive && isTerminal) {
      queryClient.invalidateQueries({ queryKey: ["checkRuns", hashId] });
      // Clear the in-flight run after a short delay so the real entry appears first
      setTimeout(() => setRunStartedAt(null), 1000);
    }
    prevJobStatus.current = jobStatus;
  }, [jobStatus, hashId, queryClient]);

  const handleRunsLoaded = useCallback((runs: CheckRunPoint[]) => {
    setAllRuns(runs);
    setSelectedBucket(null);
    setSelectedBucketIndex(null);
  }, []);

  const handleBucketClick = useCallback((bucket: BucketData, index: number) => {
    if (selectedBucketIndex === index) {
      setSelectedBucket(null);
      setSelectedBucketIndex(null);
    } else {
      setSelectedBucket(bucket);
      setSelectedBucketIndex(index);
    }
  }, [selectedBucketIndex]);

  const filteredRuns = useMemo(() => {
    const runs = selectedBucket
      ? allRuns.filter((r) => {
        const t = new Date(r.createdAt).getTime();
        return t >= selectedBucket.startMs && t < selectedBucket.endMs;
      })
      : allRuns;
    return [...runs].reverse();
  }, [allRuns, selectedBucket]);

  const handleRunNow = () => {
    if (!check || isSubmitting || jobStatus === "queued" || jobStatus === "running") return;
    setRunStartedAt(new Date().toISOString());
    submit(check.script, check.environment, check.hashId);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "hidden", display: "flex" }}>
        {/* Main content */}
        <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
          {check && (
            <Box sx={{ maxWidth: 900, mx: "auto", width: "100%" }}>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  {check.name}
                </Typography>
                <Box sx={{ display: "flex", gap: 1.5 }}>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<EditIcon />}
                    href={`/checks/${check.hashId}/edit`}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Edit check
                  </Button>
                  <Button
                    variant="contained"
                    color="success"
                    size="small"
                    startIcon={isSubmitting || jobStatus === "queued" || jobStatus === "running"
                      ? <CircularProgress size={16} color="inherit" />
                      : <PlayArrowIcon />}
                    onClick={handleRunNow}
                    disabled={isSubmitting || jobStatus === "queued" || jobStatus === "running"}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    {jobStatus === "running" ? "Running..." : jobStatus === "queued" ? "Queued..." : "Schedule check now"}
                  </Button>
                </Box>
              </Box>

              <Box sx={{ mt: 3 }}>
                <CheckMetricsSummary runs={allRuns} />
              </Box>

              <Box sx={{ mt: 3 }}>
                <CheckRunsChart
                  checkHashId={check.hashId}
                  selectedBucketIndex={selectedBucketIndex}
                  onBucketClick={handleBucketClick}
                  onRunsLoaded={handleRunsLoaded}
                />
              </Box>

              <Box sx={{ mt: 3 }}>
                <CheckDurationChart checkHashId={check.hashId} />
              </Box>

              <Box sx={{ mt: 3 }}>
                <LoadingMetricsChart checkHashId={check.hashId} />
              </Box>

              <Box sx={{ mt: 3 }}>
                <ErrorGroupsSection checkHashId={check.hashId} onSelectGroup={setSelectedErrorGroup} />
              </Box>

              <Box sx={{ mt: 3 }}>
                <ErrorCountsChart checkHashId={check.hashId} />
              </Box>
            </Box>
          )}
        </Box>

        {/* Right sidebar */}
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
          {selectedErrorGroup ? (
            /* ── Error Group Detail ── */
            <>
              <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: "divider", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <ErrorOutlineIcon sx={{ fontSize: 18, color: "error.main" }} />
                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
                    Error group
                  </Typography>
                </Box>
                <IconButton size="small" onClick={() => setSelectedErrorGroup(null)} sx={{ color: "text.secondary" }}>
                  <CloseIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Box>

              <Box sx={{ flex: 1, overflow: "auto", px: 2, py: 2 }}>
                {/* Action buttons */}
                <Box sx={{ display: "flex", gap: 1, mb: 2.5 }}>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<ArchiveOutlinedIcon />}
                    onClick={() => archiveMutation.mutate(selectedErrorGroup.hashId)}
                    disabled={archiveMutation.isPending}
                    sx={{
                      textTransform: "none",
                      fontWeight: 600,
                      fontSize: 12,
                      borderColor: "divider",
                      color: "text.secondary",
                      "&:hover": { borderColor: "text.primary", color: "text.primary" },
                    }}
                  >
                    Archive until next event
                  </Button>
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<DeleteOutlineIcon />}
                    onClick={() => deleteMutation.mutate(selectedErrorGroup.hashId)}
                    disabled={deleteMutation.isPending}
                    sx={{
                      textTransform: "none",
                      fontWeight: 600,
                      fontSize: 12,
                      borderColor: "divider",
                      color: "text.secondary",
                      "&:hover": { borderColor: "error.main", color: "error.main" },
                    }}
                  >
                    Archive forever
                  </Button>
                </Box>

                <Divider sx={{ borderColor: "divider", mb: 2 }} />

                {/* Metadata */}
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, mb: 2.5 }}>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Typography variant="caption" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      First seen
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 12 }}>
                      {timeAgo(selectedErrorGroup.firstSeen)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Typography variant="caption" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      Last seen
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 12 }}>
                      {timeAgo(selectedErrorGroup.lastSeen)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Typography variant="caption" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      Events
                    </Typography>
                    <Chip
                      label={selectedErrorGroup.eventCount}
                      size="small"
                      sx={{
                        height: 20,
                        fontSize: 11,
                        fontWeight: 600,
                        bgcolor: "rgba(248, 81, 73, 0.15)",
                        color: "error.main",
                        borderRadius: 0.5,
                      }}
                    />
                  </Box>
                </Box>

                <Divider sx={{ borderColor: "divider", mb: 2 }} />

                {/* Error message */}
                <Typography variant="caption" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5, display: "block", mb: 1 }}>
                  Error
                </Typography>
                <Box
                  sx={{
                    bgcolor: "#161b22",
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1,
                    p: 1.5,
                    maxHeight: 400,
                    overflow: "auto",
                  }}
                >
                  <Typography
                    component="pre"
                    sx={{
                      fontFamily: '"Fira Code", "Cascadia Code", "Consolas", monospace',
                      fontSize: 12,
                      color: "error.light",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      m: 0,
                    }}
                  >
                    {stripAnsi(selectedErrorGroup.message)}
                  </Typography>
                </Box>
              </Box>
            </>
          ) : (
            /* ── All Runs list ── */
            <>
              <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: "divider" }}>
                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
                  {selectedBucket
                    ? `Runs — ${selectedBucket.label}`
                    : "All runs"}
                </Typography>
                <Typography variant="caption" sx={{ color: "text.disabled" }}>
                  {filteredRuns.length} run{filteredRuns.length !== 1 ? "s" : ""}
                </Typography>
              </Box>

              <Box sx={{ flex: 1, overflow: "auto", px: 1, py: 1 }}>
                {/* In-flight run entry */}
                {runStartedAt && (jobStatus === "queued" || jobStatus === "running") && (
                  <Paper
                    elevation={0}
                    sx={{
                      bgcolor: "#161b22",
                      border: 1,
                      borderColor: "#1f6feb",
                      borderRadius: 1,
                      px: 1.5,
                      py: 1,
                      mb: 0.75,
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                    }}
                  >
                    <Box sx={{ color: "#58a6ff", display: "flex", alignItems: "center" }}>
                      <CircularProgress size={16} sx={{ color: "#58a6ff" }} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Chip
                        label={jobStatus}
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: 11,
                          fontWeight: 600,
                          bgcolor: "#58a6ff22",
                          color: "#58a6ff",
                          borderRadius: 0.5,
                        }}
                      />
                      <Typography variant="caption" sx={{ display: "block", color: "text.disabled", mt: 0.25, fontSize: 11 }}>
                        {timeAgo(runStartedAt)}
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, whiteSpace: "nowrap" }}>
                      —
                    </Typography>
                  </Paper>
                )}
                {filteredRuns.length === 0 && !runStartedAt && (
                  <Typography variant="body2" sx={{ color: "text.disabled", textAlign: "center", py: 4 }}>
                    No runs in this period.
                  </Typography>
                )}
                {filteredRuns.map((run) => {
                  const cfg = getStatusConfig(run.status);
                  return (
                    <Paper
                      key={run.hashId}
                      elevation={0}
                      onClick={() => navigate(`/events/${run.hashId}`)}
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
                      <Box sx={{ color: cfg.color, display: "flex", alignItems: "center" }}>
                        {cfg.icon}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Chip
                          label={run.status}
                          size="small"
                          sx={{
                            height: 18,
                            fontSize: 11,
                            fontWeight: 600,
                            bgcolor: `${cfg.color}22`,
                            color: cfg.color,
                            borderRadius: 0.5,
                          }}
                        />
                        <Typography variant="caption" sx={{ display: "block", color: "text.disabled", mt: 0.25, fontSize: 11 }}>
                          {timeAgo(run.createdAt)}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, whiteSpace: "nowrap" }}>
                        {formatDuration(run.durationMs)}
                      </Typography>
                    </Paper>
                  );
                })}
              </Box>
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}
