import { useState, useCallback, useMemo } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import { useQuery } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { getCheck, runCheck, type CheckRunPoint } from "../services/api";
import CheckRunsChart, { type BucketData } from "../components/CheckRunsChart";
import { formatDuration, timeAgo } from "../utils/dateUtils";

const STATUS_CONFIG: Record<string, { color: string; icon: React.ReactNode }> = {
  completed: { color: "#3fb950", icon: <CheckCircleOutlineIcon sx={{ fontSize: 16 }} /> },
  failed: { color: "#f85149", icon: <ErrorOutlineIcon sx={{ fontSize: 16 }} /> },
};

const DEFAULT_STATUS = { color: "#848d97", icon: <HourglassEmptyIcon sx={{ fontSize: 16 }} /> };

function getStatusConfig(status: string) {
  return STATUS_CONFIG[status] ?? DEFAULT_STATUS;
}

export default function CheckPage() {
  const { hashId } = useParams<{ hashId: string }>();
  const navigate = useNavigate();

  const { data: check, isLoading } = useQuery({
    queryKey: ["check", hashId],
    queryFn: () => getCheck(hashId!),
    enabled: !!hashId,
  });

  const [allRuns, setAllRuns] = useState<CheckRunPoint[]>([]);
  const [selectedBucket, setSelectedBucket] = useState<BucketData | null>(null);
  const [selectedBucketIndex, setSelectedBucketIndex] = useState<number | null>(null);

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

  const handleRunNow = async () => {
    if (!check) return;
    try {
      await runCheck({
        script: check.script,
        environment: check.environment,
        checkHashId: check.hashId,
      });
      navigate("/events");
    } catch (err) {
      console.error("[CheckPage] Failed to schedule check:", err);
    }
  };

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
                    startIcon={<PlayArrowIcon />}
                    onClick={handleRunNow}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Schedule check now
                  </Button>
                </Box>
              </Box>

              <Box sx={{ mt: 3 }}>
                <CheckRunsChart
                  checkHashId={check.hashId}
                  selectedBucketIndex={selectedBucketIndex}
                  onBucketClick={handleBucketClick}
                  onRunsLoaded={handleRunsLoaded}
                />
              </Box>
            </Box>
          )}
        </Box>

        {/* Right sidebar */}
        <Box
          sx={{
            width: 320,
            minWidth: 320,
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
              {selectedBucket
                ? `Runs — ${selectedBucket.label}`
                : "All runs"}
            </Typography>
            <Typography variant="caption" sx={{ color: "text.disabled" }}>
              {filteredRuns.length} run{filteredRuns.length !== 1 ? "s" : ""}
            </Typography>
          </Box>

          <Box sx={{ flex: 1, overflow: "auto", px: 1, py: 1 }}>
            {filteredRuns.length === 0 && (
              <Typography variant="body2" sx={{ color: "text.disabled", textAlign: "center", py: 4 }}>
                No runs in this period.
              </Typography>
            )}
            {filteredRuns.map((run, i) => {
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
        </Box>
      </Box>
    </Box>
  );
}
