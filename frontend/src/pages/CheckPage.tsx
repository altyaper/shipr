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
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Popover from "@mui/material/Popover";
import CloseIcon from "@mui/icons-material/Close";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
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
  type JobStatus,
} from "../services/api";
import { useRunCheck } from "../hooks/useRunCheck";
import { checkWebSocketService } from "../services/websocket";
import CheckRunsChart, { type BucketData, type Mode, PERIOD_MS } from "../components/CheckRunsChart";
import CheckMetricsSummary from "../components/CheckMetricsSummary";
import CheckDurationChart from "../components/CheckDurationChart";
import LoadingMetricsChart from "../components/LoadingMetricsChart";
import ErrorGroupsSection from "../components/ErrorGroupsSection";
import ErrorCountsChart from "../components/ErrorCountsChart";
import { formatDuration, timeAgo } from "../utils/dateUtils";
import { stripAnsi } from "../utils/stripAnsi";

// --------------- time filter helpers ---------------

const PERIODS: { value: Mode; label: string }[] = [
  { value: "1h", label: "1hr" },
  { value: "3h", label: "3hr" },
  { value: "24h", label: "24hr" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const toggleSx = {
  textTransform: "none",
  px: 1.5,
  py: 0.25,
  fontSize: 12,
  fontWeight: 600,
  color: "text.secondary",
  borderColor: "divider",
  "&.Mui-selected": {
    bgcolor: "action.selected",
    color: "text.primary",
  },
} as const;

// --------------- calendar range picker ---------------

const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function CalendarRangePicker({
  rangeStart,
  rangeEnd,
  onSelect,
}: {
  rangeStart: Date | null;
  rangeEnd: Date | null;
  onSelect: (start: Date, end: Date | null) => void;
}) {
  const [viewDate, setViewDate] = useState(() => {
    const d = rangeStart ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [hoverDay, setHoverDay] = useState<Date | null>(null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();

  const handleDayClick = (day: number) => {
    const clicked = new Date(year, month, day);
    if (!rangeStart || rangeEnd) {
      onSelect(clicked, null);
    } else {
      if (clicked < rangeStart) onSelect(clicked, null);
      else onSelect(rangeStart, clicked);
    }
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const effectiveEnd = rangeEnd ?? (rangeStart && !rangeEnd && hoverDay && hoverDay > rangeStart ? hoverDay : null);

  return (
    <Box sx={{ width: 252, userSelect: "none" }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
        <IconButton size="small" onClick={() => setViewDate(new Date(year, month - 1, 1))} sx={{ color: "text.secondary" }}>
          <ChevronLeftIcon sx={{ fontSize: 18 }} />
        </IconButton>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: "text.primary" }}>
          {viewDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </Typography>
        <IconButton size="small" onClick={() => setViewDate(new Date(year, month + 1, 1))} sx={{ color: "text.secondary" }}>
          <ChevronRightIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 36px)" }}>
        {DAY_LABELS.map((d) => (
          <Box key={d} sx={{ display: "flex", alignItems: "center", justifyContent: "center", height: 28 }}>
            <Typography sx={{ fontSize: 11, color: "text.disabled", fontWeight: 600 }}>{d}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 36px)" }} onMouseLeave={() => setHoverDay(null)}>
        {cells.map((day, i) => {
          if (day === null) return <Box key={`e${i}`} sx={{ height: 32 }} />;
          const d = new Date(year, month, day);
          const isStart = rangeStart !== null && sameDay(d, rangeStart);
          const isEnd = rangeEnd !== null && sameDay(d, rangeEnd);
          const inRange = rangeStart !== null && effectiveEnd !== null && d > rangeStart && d < effectiveEnd;
          const isToday = sameDay(d, new Date());
          return (
            <Box
              key={day}
              onClick={() => handleDayClick(day)}
              onMouseEnter={() => setHoverDay(d)}
              sx={{
                height: 32, display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, cursor: "pointer", position: "relative",
                "&::before": inRange ? { content: '""', position: "absolute", inset: "4px 0", bgcolor: "rgba(63,185,80,0.12)" } : undefined,
                ...(isStart && effectiveEnd ? { "&::after": { content: '""', position: "absolute", top: "4px", bottom: "4px", left: "50%", right: 0, bgcolor: "rgba(63,185,80,0.12)" } } : {}),
                ...(isEnd ? { "&::after": { content: '""', position: "absolute", top: "4px", bottom: "4px", left: 0, right: "50%", bgcolor: "rgba(63,185,80,0.12)" } } : {}),
              }}
            >
              <Box
                sx={{
                  width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center",
                  borderRadius: "50%", position: "relative", zIndex: 1,
                  bgcolor: isStart || isEnd ? "#3fb950" : "transparent",
                  color: isStart || isEnd ? "#0d1117" : "text.primary",
                  fontWeight: isStart || isEnd ? 700 : isToday ? 600 : 400,
                  border: isToday && !isStart && !isEnd ? "1px solid #3fb950" : "none",
                  "&:hover": { bgcolor: isStart || isEnd ? "#3fb950" : "rgba(255,255,255,0.08)" },
                }}
              >
                {day}
              </Box>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ mt: 1.5, display: "flex", justifyContent: "center" }}>
        <Typography sx={{ fontSize: 11, color: "text.disabled" }}>
          {rangeStart && rangeEnd
            ? `${rangeStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} — ${rangeEnd.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
            : rangeStart
              ? `${rangeStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} — select end date`
              : "Select start date"}
        </Typography>
      </Box>
    </Box>
  );
}

// --------------- status config ---------------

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

  // ── Time filter state ──
  const [mode, setMode] = useState<Mode>("24h");
  const [rangeStart, setRangeStart] = useState<Date | null>(() => startOfDay(new Date(Date.now() - 7 * 86_400_000)));
  const [rangeEnd, setRangeEnd] = useState<Date | null>(() => endOfDay(new Date()));
  const [popoverOpen, setPopoverOpen] = useState(false);
  const customBtnRef = useRef<HTMLButtonElement>(null);

  const isCustom = mode === "custom";
  const isToday = mode === "today";
  const customValid = isCustom && rangeStart !== null && rangeEnd !== null && rangeStart < rangeEnd;

  const { startIso, endIso } = useMemo(() => {
    if (isCustom && customValid) {
      return { startIso: rangeStart!.toISOString(), endIso: rangeEnd!.toISOString() };
    }
    if (isToday) {
      return { startIso: startOfDay(new Date()).toISOString(), endIso: new Date().toISOString() };
    }
    const periodMs = PERIOD_MS[mode as keyof typeof PERIOD_MS] ?? PERIOD_MS["24h"];
    return { startIso: new Date(Date.now() - periodMs).toISOString(), endIso: new Date().toISOString() };
  }, [mode, isCustom, isToday, customValid, rangeStart, rangeEnd]);

  const handleModeChange = (_e: React.MouseEvent<HTMLElement>, v: Mode | null) => {
    if (!v) return;
    if (v === "custom") { setMode("custom"); setPopoverOpen(true); }
    else { setMode(v); setPopoverOpen(false); }
  };

  const handleCalendarSelect = (start: Date, end: Date | null) => {
    setRangeStart(startOfDay(start));
    if (end) { setRangeEnd(endOfDay(end)); setPopoverOpen(false); }
    else { setRangeEnd(null); }
  };

  // ── Run list state ──
  const [allRuns, setAllRuns] = useState<CheckRunPoint[]>([]);
  const [selectedBucket, setSelectedBucket] = useState<BucketData | null>(null);
  const [selectedBucketIndex, setSelectedBucketIndex] = useState<number | null>(null);

  const { submit, jobStatus, isSubmitting } = useRunCheck();

  // Track all live (in-flight) jobs for this check via WebSocket
  interface LiveJob {
    jobId: string;
    status: JobStatus;
    startedAt: string;
  }
  const [liveJobs, setLiveJobs] = useState<LiveJob[]>([]);

  // Subscribe to check-level WebSocket updates
  useEffect(() => {
    if (!hashId) return;
    checkWebSocketService.subscribe(hashId, (update) => {
      const isTerminal = update.status === "healthy" || update.status === "degraded" || update.status === "failed";
      if (isTerminal) {
        // Remove from live jobs and refetch the runs list
        setLiveJobs((prev) => prev.filter((j) => j.jobId !== update.jobId));
        queryClient.invalidateQueries({ queryKey: ["checkRuns", hashId] });
        queryClient.invalidateQueries({ queryKey: ["checkDurationTimeSeries", hashId] });
        queryClient.invalidateQueries({ queryKey: ["testErrorGroups", hashId] });
      } else {
        // Add or update the live job
        setLiveJobs((prev) => {
          const exists = prev.find((j) => j.jobId === update.jobId);
          if (exists) {
            return prev.map((j) => j.jobId === update.jobId ? { ...j, status: update.status } : j);
          }
          return [{ jobId: update.jobId, status: update.status, startedAt: new Date().toISOString() }, ...prev];
        });
      }
    });
    return () => checkWebSocketService.unsubscribe();
  }, [hashId, queryClient]);

  // When this user triggers a run, add it to live jobs immediately
  const prevJobStatus = useRef(jobStatus);
  useEffect(() => {
    prevJobStatus.current = jobStatus;
  }, [jobStatus]);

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
    submit(check.script, check.environment, check.hashId);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "hidden", display: "flex" }}>
        {/* Main content */}
        <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
          {check && (() => {
            const isReporterCheck = !check.script;
            return (
            <Box sx={{ width: "100%" }}>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {check.name}
                  </Typography>
                  {isReporterCheck && (
                    <Chip
                      label="Reporter"
                      size="small"
                      sx={{
                        height: 22,
                        fontSize: 11,
                        fontWeight: 600,
                        bgcolor: "rgba(136, 132, 216, 0.15)",
                        color: "#a78bfa",
                        borderRadius: 1,
                      }}
                    />
                  )}
                </Box>
                <Box sx={{ display: "flex", gap: 1.5 }}>
                  {!isReporterCheck && (
                    <Button
                      variant="outlined"
                      size="small"
                      startIcon={<EditIcon />}
                      href={`/app/checks/${check.hashId}/edit`}
                      sx={{ textTransform: "none", fontWeight: 600 }}
                    >
                      Edit check
                    </Button>
                  )}
                  {!isReporterCheck && (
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
                  )}
                </Box>
              </Box>

              <Box sx={{ mt: 3 }}>
                <CheckMetricsSummary runs={allRuns} />
              </Box>

              {/* Time filter toolbar */}
              <Box sx={{ mt: 3, display: "flex", alignItems: "center", gap: 1 }}>
                <ToggleButtonGroup
                  value={mode}
                  exclusive
                  onChange={handleModeChange}
                  size="small"
                >
                  <ToggleButton
                    ref={customBtnRef}
                    value="custom"
                    onClick={() => { if (isCustom) setPopoverOpen((o) => !o); }}
                    sx={toggleSx}
                  >
                    Custom
                  </ToggleButton>
                  <ToggleButton value="today" sx={toggleSx}>
                    Today
                  </ToggleButton>
                  {PERIODS.map((p) => (
                    <ToggleButton key={p.value} value={p.value} sx={toggleSx}>
                      {p.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                <Button
                  size="small"
                  onClick={() => { setMode("24h"); setPopoverOpen(false); }}
                  startIcon={<CloseIcon sx={{ fontSize: 14 }} />}
                  sx={{
                    textTransform: "none",
                    fontSize: 12,
                    fontWeight: 600,
                    color: "text.disabled",
                    px: 1,
                    minWidth: 0,
                    visibility: isCustom && customValid ? "visible" : "hidden",
                    "&:hover": { color: "text.primary", bgcolor: "transparent" },
                  }}
                >
                  Clear
                </Button>
                <Popover
                  open={popoverOpen && isCustom}
                  anchorEl={customBtnRef.current}
                  onClose={() => setPopoverOpen(false)}
                  anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                  transformOrigin={{ vertical: "top", horizontal: "left" }}
                  slotProps={{
                    paper: {
                      sx: {
                        bgcolor: "#161b22",
                        border: 1,
                        borderColor: "divider",
                        borderRadius: 1.5,
                        p: 2,
                        mt: 0.5,
                      },
                    },
                  }}
                >
                  <CalendarRangePicker
                    rangeStart={rangeStart}
                    rangeEnd={rangeEnd}
                    onSelect={handleCalendarSelect}
                  />
                </Popover>
              </Box>

              <Box sx={{ mt: 3 }}>
                <CheckRunsChart
                  checkHashId={check.hashId}
                  startIso={startIso}
                  endIso={endIso}
                  selectedBucketIndex={selectedBucketIndex}
                  onBucketClick={handleBucketClick}
                  onRunsLoaded={handleRunsLoaded}
                />
              </Box>

              <Box sx={{ mt: 3 }}>
                <ErrorGroupsSection checkHashId={check.hashId} onSelectGroup={setSelectedErrorGroup} />
              </Box>

              <Box sx={{ mt: 3 }}>
                <CheckDurationChart checkHashId={check.hashId} startIso={startIso} endIso={endIso} />
              </Box>

              <Box sx={{ mt: 3 }}>
                <LoadingMetricsChart checkHashId={check.hashId} startIso={startIso} endIso={endIso} />
              </Box>

              <Box sx={{ mt: 3 }}>
                <ErrorCountsChart checkHashId={check.hashId} startIso={startIso} endIso={endIso} />
              </Box>
            </Box>
          ); })()}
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
                        bgcolor: "rgba(132, 141, 151, 0.12)",
                        color: "text.secondary",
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
                      color: "text.secondary",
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
                {/* Live running jobs */}
                {liveJobs.map((lj) => (
                  <Paper
                    key={lj.jobId}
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
                        label={lj.status}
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
                        {timeAgo(lj.startedAt)}
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 11, whiteSpace: "nowrap" }}>
                      —
                    </Typography>
                  </Paper>
                ))}
                {filteredRuns.length === 0 && liveJobs.length === 0 && (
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
                      onClick={() => navigate(`/app/events/${run.hashId}`)}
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
