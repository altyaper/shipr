import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { getCheck, runCheck } from "../services/api";
import CheckRunsChart from "../components/CheckRunsChart";

export default function CheckPage() {
  const { hashId } = useParams<{ hashId: string }>();

  const { data: check, isLoading } = useQuery({
    queryKey: ["check", hashId],
    queryFn: () => getCheck(hashId!),
    enabled: !!hashId,
  });

  const handleRunNow = async () => {
    if (!check) return;
    await runCheck({
      script: check.script,
      environment: check.environment,
      checkHashId: check.hashId,
    });
    window.location.href = "/events";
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

      <Box sx={{ flex: 1, overflow: "auto", p: 3, maxWidth: 900, mx: "auto", width: "100%" }}>
        {check && (
          <>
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
              <CheckRunsChart checkHashId={check.hashId} />
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}
