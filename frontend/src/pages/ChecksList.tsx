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
import { useQuery } from "@tanstack/react-query";
import { listChecks } from "../services/api";
import RunHistoryChart from "../components/RunHistoryChart";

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

export default function ChecksList() {
  const { data: checks, isLoading } = useQuery({
    queryKey: ["checks"],
    queryFn: listChecks,
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh", bgcolor: "background.default" }}>
      <AppBar position="static" elevation={0} sx={{ bgcolor: "#161b22", borderBottom: 1, borderColor: "divider" }}>
        <Toolbar variant="dense">
          <MonitorHeartIcon sx={{ mr: 1.5, color: "success.main" }} />
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: 16, letterSpacing: 0.5, flex: 1 }}>
            Shipr
          </Typography>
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

        {checks && checks.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.disabled" }}>
            No checks saved yet. Create one from the playground.
          </Typography>
        )}

        {checks && checks.length > 0 && (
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
                {checks.map((check) => (
                  <TableRow
                    key={check.hashId}
                    hover
                    onClick={() => { window.location.href = `/checks/${check.hashId}`; }}
                    sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {check.name}
                      </Typography>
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
      </Box>
    </Box>
  );
}
