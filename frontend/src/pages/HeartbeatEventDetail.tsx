import { useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useQuery } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import { getHeartbeat, getHeartbeatPingDetail, type HeartbeatStatus } from "../services/api";

const STATUS_COLORS: Record<string, string> = {
  new: "#848d97",
  up: "#3fb950",
  late: "#d29922",
  down: "#f85149",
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

export default function HeartbeatEventDetail() {
  const { hashId, pingHashId } = useParams<{ hashId: string; pingHashId: string }>();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const { data: heartbeat } = useQuery({
    queryKey: ["heartbeat", hashId],
    queryFn: () => getHeartbeat(hashId!),
    enabled: !!hashId,
  });

  const { data: ping, isLoading } = useQuery({
    queryKey: ["heartbeatPing", hashId, pingHashId],
    queryFn: () => getHeartbeatPingDetail(hashId!, pingHashId!),
    enabled: !!hashId && !!pingHashId,
  });

  const pingUrl = hashId ? `${window.location.origin}/ping/${hashId}` : "";

  const handleCopy = () => {
    navigator.clipboard.writeText(pingUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fromState = getStateDisplay(ping?.fromStatus ?? null);
  const toState = getStateDisplay(ping?.toStatus ?? null);

  // Filter headers to show meaningful ones
  const headerEntries = ping
    ? Object.entries(ping.headers).filter(
        ([key]) => !["connection", "content-length", "cookie"].includes(key.toLowerCase()),
      )
    : [];

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
        {ping && (
          <Box sx={{ width: "100%" }}>
            {/* Back link + header */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 3 }}>
              <IconButton
                size="small"
                onClick={() => navigate(`/app/heartbeats/${hashId}`)}
                sx={{ color: "text.secondary", "&:hover": { color: "text.primary" } }}
              >
                <ArrowBackIcon fontSize="small" />
              </IconButton>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {heartbeat?.name ?? "Heartbeat"}
              </Typography>
              <Chip
                label={toState.label}
                size="small"
                sx={{
                  height: 22,
                  fontSize: 12,
                  fontWeight: 700,
                  bgcolor: `${toState.color}22`,
                  color: toState.color,
                  ml: 1,
                }}
              />
            </Box>

            {/* Ping URL */}
            <Paper sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5, mb: 2 }}>
              <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 1 }}>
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

            {/* Request Details */}
            <Paper sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5, mb: 2 }}>
              <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 1.5 }}>
                Request Details
              </Typography>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2" sx={{ color: "text.disabled", fontWeight: 600, fontSize: 13 }}>
                    Date
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.primary", fontSize: 13 }}>
                    {new Date(ping.pingedAt).toLocaleString()}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2" sx={{ color: "text.disabled", fontWeight: 600, fontSize: 13 }}>
                    ID
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.primary", fontFamily: "monospace", fontSize: 13 }}>
                    {ping.hashId}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2" sx={{ color: "text.disabled", fontWeight: 600, fontSize: 13 }}>
                    Method
                  </Typography>
                  <Chip
                    label={ping.method}
                    size="small"
                    sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: "rgba(88, 166, 255, 0.12)", color: "#58a6ff", borderRadius: 0.5 }}
                  />
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2" sx={{ color: "text.disabled", fontWeight: 600, fontSize: 13 }}>
                    Source
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.primary", fontFamily: "monospace", fontSize: 13 }}>
                    {ping.sourceIp ?? "\u2014"}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography variant="body2" sx={{ color: "text.disabled", fontWeight: 600, fontSize: 13 }}>
                    State
                  </Typography>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Chip
                      label={fromState.label}
                      size="small"
                      sx={{
                        height: 20,
                        fontSize: 11,
                        fontWeight: 700,
                        bgcolor: `${fromState.color}22`,
                        color: fromState.color,
                        borderRadius: 0.5,
                      }}
                    />
                    <Typography variant="caption" sx={{ color: "text.disabled" }}>
                      {"\u2192"}
                    </Typography>
                    <Chip
                      label={toState.label}
                      size="small"
                      sx={{
                        height: 20,
                        fontSize: 11,
                        fontWeight: 700,
                        bgcolor: `${toState.color}22`,
                        color: toState.color,
                        borderRadius: 0.5,
                      }}
                    />
                  </Box>
                </Box>
              </Box>
            </Paper>

            {/* Request Headers */}
            <Paper sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5 }}>
              <Typography variant="overline" sx={{ color: "text.disabled", fontSize: 11, fontWeight: 700, letterSpacing: 1, display: "block", mb: 1.5 }}>
                Request Headers
              </Typography>
              {headerEntries.length > 0 ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600, color: "text.secondary", fontSize: 12, borderColor: "divider" }}>
                          Header
                        </TableCell>
                        <TableCell sx={{ fontWeight: 600, color: "text.secondary", fontSize: 12, borderColor: "divider" }}>
                          Value
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {headerEntries.map(([key, value]) => (
                        <TableRow key={key} sx={{ "&:last-child td": { borderBottom: 0 } }}>
                          <TableCell sx={{ fontFamily: "monospace", fontSize: 12, color: "#58a6ff", borderColor: "divider", whiteSpace: "nowrap" }}>
                            {key}
                          </TableCell>
                          <TableCell sx={{ fontFamily: "monospace", fontSize: 12, color: "text.secondary", borderColor: "divider", wordBreak: "break-all" }}>
                            {value}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" sx={{ color: "text.disabled" }}>
                  No headers recorded.
                </Typography>
              )}
            </Paper>
          </Box>
        )}
      </Box>
    </Box>
  );
}
