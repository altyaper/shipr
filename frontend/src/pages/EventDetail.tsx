import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputBase from "@mui/material/InputBase";
import Tooltip from "@mui/material/Tooltip";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import Editor, { type BeforeMount } from "@monaco-editor/react";
import { useQuery } from "@tanstack/react-query";
import { getEvent, getCheck, type NavigationEntry } from "../services/api";
import { formatDuration } from "../utils/dateUtils";
import PLAYWRIGHT_TYPES from "../types/playwright.d.ts?raw";
import NODE_TYPES from "../types/node.d.ts?raw";

const handleBeforeMount: BeforeMount = (monaco) => {
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ESNext,
    module: monaco.languages.typescript.ModuleKind.ESNext,
    moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    allowNonTsExtensions: true,
  });

  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    PLAYWRIGHT_TYPES,
    "file:///node_modules/@playwright/types/test.d.ts",
  );

  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    NODE_TYPES,
    "file:///node_modules/@types/node/index.d.ts",
  );
};

const NAV_PHASES = [
  { key: "domainLookupMs" as const, label: "DNS", color: "#58a6ff" },
  { key: "connectionMs" as const, label: "TCP", color: "#3fb950" },
  { key: "secureConnectionMs" as const, label: "TLS", color: "#d29922" },
  { key: "requestMs" as const, label: "TTFB", color: "#bc8cff" },
  { key: "responseMs" as const, label: "Download", color: "#f85149" },
];

const CONSOLE_LEVELS = [
  { key: "error", label: "Errors", color: "#f85149" },
  { key: "warning", label: "Warnings", color: "#d29922" },
  { key: "info", label: "Info", color: "#58a6ff" },
  { key: "log", label: "Logs", color: "#8b949e" },
  { key: "debug", label: "Debug", color: "#8b949e" },
];

const NETWORK_TYPES: { key: string; label: string; resourceTypes: string[] }[] = [
  { key: "document", label: "Doc", resourceTypes: ["document"] },
  { key: "xhr", label: "XHR", resourceTypes: ["xhr", "fetch"] },
  { key: "script", label: "JS", resourceTypes: ["script"] },
  { key: "stylesheet", label: "CSS", resourceTypes: ["stylesheet"] },
  { key: "image", label: "Img", resourceTypes: ["image"] },
  { key: "font", label: "Font", resourceTypes: ["font"] },
  { key: "media", label: "Media", resourceTypes: ["media"] },
  { key: "websocket", label: "WS", resourceTypes: ["websocket"] },
  { key: "other", label: "Other", resourceTypes: ["texttrack", "eventsource", "manifest", "other"] },
];

const ALL_NETWORK_RESOURCE_TYPES = new Set(
  NETWORK_TYPES.flatMap((t) => t.resourceTypes),
);

function NavigationCard({ nav }: { nav: NavigationEntry }) {
  const phases = NAV_PHASES.map((p) => ({ ...p, value: nav[p.key] })).filter((p) => p.value > 0);
  const total = phases.reduce((s, p) => s + p.value, 0);

  return (
    <Box
      sx={{
        bgcolor: "#010409",
        borderRadius: 1,
        border: 1,
        borderColor: "divider",
        p: 2,
      }}
    >
      <Typography
        variant="body2"
        sx={{
          fontFamily: "monospace",
          fontSize: 12,
          color: "text.secondary",
          mb: 1.5,
          wordBreak: "break-all",
        }}
      >
        {nav.url}
      </Typography>

      {total > 0 ? (
        <>
          <Box
            sx={{
              display: "flex",
              height: 18,
              borderRadius: 1,
              overflow: "hidden",
              mb: 1,
            }}
          >
            {phases.map((p) => (
              <Tooltip key={p.key} title={`${p.label}: ${p.value.toFixed(1)} ms`} arrow placement="top">
                <Box
                  sx={{
                    width: `${(p.value / total) * 100}%`,
                    minWidth: 2,
                    bgcolor: p.color,
                    transition: "width 0.2s",
                  }}
                />
              </Tooltip>
            ))}
          </Box>
          <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
            {phases.map((p) => (
              <Box key={p.key} sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: p.color, flexShrink: 0 }} />
                <Typography variant="caption" sx={{ fontFamily: "monospace", fontSize: 11, color: "text.disabled" }}>
                  {p.label}
                </Typography>
                <Typography variant="caption" sx={{ fontFamily: "monospace", fontSize: 11, color: "text.secondary" }}>
                  {p.value.toFixed(1)} ms
                </Typography>
              </Box>
            ))}
            <Typography variant="caption" sx={{ fontFamily: "monospace", fontSize: 11, color: "text.primary", fontWeight: 600 }}>
              Total: {total.toFixed(1)} ms
            </Typography>
          </Box>
        </>
      ) : (
        <Typography variant="caption" sx={{ color: "text.disabled", fontFamily: "monospace", fontSize: 11 }}>
          No timing data available
        </Typography>
      )}
    </Box>
  );
}

export default function EventDetail() {
  const hashId = window.location.pathname.split("/events/")[1];
  const [configOpen, setConfigOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  // Console filters
  const [consoleFilter, setConsoleFilter] = useState("");
  const [consoleInvert, setConsoleInvert] = useState(false);
  const [consoleLevels, setConsoleLevels] = useState<Set<string>>(
    new Set(["error", "warning", "info", "log", "debug"]),
  );

  // Network filters
  const [networkFilter, setNetworkFilter] = useState("");
  const [networkInvert, setNetworkInvert] = useState(false);
  const [networkTypes, setNetworkTypes] = useState<Set<string>>(
    new Set(NETWORK_TYPES.map((t) => t.key)),
  );

  const { data: event, isLoading, error } = useQuery({
    queryKey: ["event", hashId],
    queryFn: () => getEvent(hashId),
    enabled: !!hashId,
  });

  const { data: check } = useQuery({
    queryKey: ["check", event?.checkHashId],
    queryFn: () => getCheck(event!.checkHashId),
    enabled: !!event?.checkHashId,
  });

  // Enabled network resource types expanded to raw resourceType values
  const enabledResourceTypes = useMemo(() => {
    const set = new Set<string>();
    for (const t of NETWORK_TYPES) {
      if (networkTypes.has(t.key)) {
        for (const rt of t.resourceTypes) set.add(rt);
      }
    }
    return set;
  }, [networkTypes]);

  const filteredConsoleLogs = useMemo(() => {
    const logs = event?.consoleLogs;
    if (!logs) return [];
    const filterLower = consoleFilter.toLowerCase();
    return logs.filter((entry) => {
      if (!consoleLevels.has(entry.level)) return false;
      if (!filterLower) return true;
      const matches = entry.text.toLowerCase().includes(filterLower);
      return consoleInvert ? !matches : matches;
    });
  }, [event?.consoleLogs, consoleLevels, consoleFilter, consoleInvert]);

  const filteredNetworkLogs = useMemo(() => {
    const logs = event?.networkLogs;
    if (!logs) return [];
    const filterLower = networkFilter.toLowerCase();
    return logs.filter((entry) => {
      const rt = entry.resourceType?.toLowerCase() ?? "";
      const typeEnabled = enabledResourceTypes.has(rt) ||
        (!ALL_NETWORK_RESOURCE_TYPES.has(rt) && networkTypes.has("other"));
      if (!typeEnabled) return false;
      if (!filterLower) return true;
      const matches = entry.url.toLowerCase().includes(filterLower);
      return networkInvert ? !matches : matches;
    });
  }, [event?.networkLogs, enabledResourceTypes, networkTypes, networkFilter, networkInvert]);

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
        <Button
          size="small"
          href="/events"
          startIcon={<ArrowBackIcon />}
          sx={{ textTransform: "none", color: "text.secondary", mb: 2, "&:hover": { color: "text.primary" } }}
        >
          Back to Events
        </Button>

        {error && (
          <Typography variant="body2" sx={{ color: "error.main" }}>
            Failed to load event.
          </Typography>
        )}

        {event && (
          <>
            <Paper
              elevation={0}
              sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 3, mb: 3 }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 0.5 }}>
                <Typography
                  variant="h5"
                  component="a"
                  href={`/checks/${event.checkHashId}`}
                  sx={{ fontWeight: 700, color: "text.primary", textDecoration: "none", "&:hover": { color: "success.main" } }}
                >
                  {event.checkName}
                </Typography>
                <Chip
                  label={event.status}
                  color={event.status === "completed" ? "success" : event.status === "failed" ? "error" : "default"}
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "capitalize" }}
                />
              </Box>
              <Typography variant="body2" sx={{ color: "text.disabled", mb: 3 }}>
                Started at{" "}
                {(() => {
                  const d = new Date(event.createdAt);
                  const offset = -d.getTimezoneOffset();
                  const sign = offset >= 0 ? "+" : "-";
                  const absH = Math.floor(Math.abs(offset) / 60);
                  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                  return `${months[d.getMonth()]} ${d.getDate()} ${d.toLocaleTimeString()} (UTC${sign}${absH})`;
                })()}
              </Typography>

              <Box sx={{ display: "flex", gap: 4 }}>
                <Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 600, letterSpacing: 0.5 }}>
                      Check Duration
                    </Typography>
                    <Tooltip title="Total elapsed time from browser launch to session teardown, covering navigation, rendering, and any waits." arrow placement="top">
                      <InfoOutlinedIcon sx={{ fontSize: 13, color: "text.disabled" }} />
                    </Tooltip>
                  </Box>
                  <Typography variant="h4" sx={{ fontWeight: 700, fontFamily: "monospace", lineHeight: 1.2 }}>
                    {formatDuration(event.durationMs)}
                  </Typography>
                </Box>
                <Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 600, letterSpacing: 0.5 }}>
                      Console Errors
                    </Typography>
                    <Tooltip title="Number of error-level messages logged to the browser console during the check, such as uncaught exceptions or failed assertions." arrow placement="top">
                      <InfoOutlinedIcon sx={{ fontSize: 13, color: "text.disabled" }} />
                    </Tooltip>
                  </Box>
                  <Typography
                    variant="h4"
                    sx={{
                      fontWeight: 700,
                      fontFamily: "monospace",
                      lineHeight: 1.2,
                      color: (event.consoleLogs?.filter((e) => e.level === "error").length ?? 0) > 0 ? "#f85149" : "text.primary",
                    }}
                  >
                    {event.consoleLogs?.filter((e) => e.level === "error").length ?? 0}
                  </Typography>
                </Box>
                <Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 600, letterSpacing: 0.5 }}>
                      Network Errors
                    </Typography>
                    <Tooltip title="Count of HTTP requests that returned a 4xx/5xx status code or failed to complete, such as timeouts or DNS errors." arrow placement="top">
                      <InfoOutlinedIcon sx={{ fontSize: 13, color: "text.disabled" }} />
                    </Tooltip>
                  </Box>
                  <Typography
                    variant="h4"
                    sx={{
                      fontWeight: 700,
                      fontFamily: "monospace",
                      lineHeight: 1.2,
                      color: (event.networkLogs?.filter((e) => e.status === 0 || e.status >= 400).length ?? 0) > 0 ? "#f85149" : "text.primary",
                    }}
                  >
                    {event.networkLogs?.filter((e) => e.status === 0 || e.status >= 400).length ?? 0}
                  </Typography>
                </Box>
                <Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography variant="caption" sx={{ color: "text.disabled", fontWeight: 600, letterSpacing: 0.5 }}>
                      Pages
                    </Typography>
                    <Tooltip title="Number of page navigations (document-type requests) recorded during the check." arrow placement="top">
                      <InfoOutlinedIcon sx={{ fontSize: 13, color: "text.disabled" }} />
                    </Tooltip>
                  </Box>
                  <Typography variant="h4" sx={{ fontWeight: 700, fontFamily: "monospace", lineHeight: 1.2 }}>
                    {event.navigations?.length ?? 0}
                  </Typography>
                </Box>
              </Box>
            </Paper>



            <Paper
              elevation={0}
              sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", mb: 3 }}
            >
              <Tabs
                value={activeTab}
                onChange={(_, v) => setActiveTab(v)}
                sx={{
                  borderBottom: 1,
                  borderColor: "divider",
                  minHeight: 40,
                  "& .MuiTab-root": {
                    textTransform: "none",
                    fontWeight: 600,
                    fontSize: 13,
                    minHeight: 40,
                    color: "text.secondary",
                    "&.Mui-selected": { color: "text.primary" },
                  },
                  "& .MuiTabs-indicator": { bgcolor: "success.main" },
                }}
              >
                <Tab
                  label={`Pages${event.navigations?.length ? ` (${event.navigations.length})` : ""}`}
                />
                <Tab
                  label={`Console${event.consoleLogs?.length ? ` (${event.consoleLogs.length})` : ""}`}
                />
                <Tab
                  label={`Network${event.networkLogs?.length ? ` (${event.networkLogs.length})` : ""}`}
                />
              </Tabs>

              {/* Pages tab */}
              {activeTab === 0 && (
                <Box sx={{ p: 3 }}>
                  {event.navigations && event.navigations.length > 0 ? (
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      {event.navigations.map((nav, i) => (
                        <NavigationCard key={i} nav={nav} />
                      ))}
                    </Box>
                  ) : (
                    <Typography variant="body2" sx={{ color: "text.disabled" }}>
                      No page navigations captured.
                    </Typography>
                  )}
                </Box>
              )}

              {/* Console tab */}
              {activeTab === 1 && (
                <Box sx={{ p: 3 }}>
                  {event.consoleLogs && event.consoleLogs.length > 0 ? (
                    <>
                      {/* Console filter bar */}
                      <Box sx={{ bgcolor: "#161b22", borderRadius: 1, p: 1.5, mb: 2 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                          <InputBase
                            placeholder="Filter console output…"
                            value={consoleFilter}
                            onChange={(e) => setConsoleFilter(e.target.value)}
                            sx={{
                              flex: 1,
                              bgcolor: "#010409",
                              borderRadius: 1,
                              px: 1.5,
                              py: 0.25,
                              fontFamily: "monospace",
                              fontSize: 12,
                              color: "text.primary",
                              border: 1,
                              borderColor: "divider",
                            }}
                          />
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={consoleInvert}
                                onChange={(e) => setConsoleInvert(e.target.checked)}
                                size="small"
                                sx={{ color: "text.secondary", "&.Mui-checked": { color: "text.primary" } }}
                              />
                            }
                            label="Invert"
                            sx={{ mr: 0, "& .MuiFormControlLabel-label": { fontSize: 12, color: "text.secondary" } }}
                          />
                        </Box>
                        <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                          {CONSOLE_LEVELS.map((lvl) => {
                            const count = event.consoleLogs!.filter((e) => e.level === lvl.key).length;
                            const active = consoleLevels.has(lvl.key);
                            return (
                              <Chip
                                key={lvl.key}
                                label={`${lvl.label} (${count})`}
                                size="small"
                                variant={active ? "filled" : "outlined"}
                                onClick={() =>
                                  setConsoleLevels((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(lvl.key)) next.delete(lvl.key);
                                    else next.add(lvl.key);
                                    return next;
                                  })
                                }
                                sx={{
                                  height: 24,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  fontFamily: "monospace",
                                  cursor: "pointer",
                                  ...(active
                                    ? { bgcolor: `${lvl.color}26`, color: lvl.color, borderColor: `${lvl.color}40` }
                                    : { color: "text.disabled", borderColor: "divider" }),
                                }}
                              />
                            );
                          })}
                        </Box>
                      </Box>

                      {filteredConsoleLogs.length > 0 ? (
                        <Box
                          sx={{
                            bgcolor: "#010409",
                            borderRadius: 1,
                            border: 1,
                            borderColor: "divider",
                            maxHeight: 500,
                            overflow: "auto",
                          }}
                        >
                          {filteredConsoleLogs.map((entry, i) => (
                            <Box
                              key={i}
                              sx={{
                                display: "flex",
                                gap: 1.5,
                                px: 2,
                                py: 0.75,
                                borderBottom: i < filteredConsoleLogs.length - 1 ? 1 : 0,
                                borderColor: "divider",
                                "&:hover": { bgcolor: "rgba(255,255,255,0.02)" },
                              }}
                            >
                              <Chip
                                label={entry.level}
                                size="small"
                                sx={{
                                  height: 20,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  fontFamily: "monospace",
                                  bgcolor:
                                    entry.level === "error"
                                      ? "rgba(248,81,73,0.15)"
                                      : entry.level === "warning"
                                        ? "rgba(210,153,34,0.15)"
                                        : "rgba(255,255,255,0.06)",
                                  color:
                                    entry.level === "error"
                                      ? "#f85149"
                                      : entry.level === "warning"
                                        ? "#d29922"
                                        : "text.secondary",
                                }}
                              />
                              <Typography
                                variant="body2"
                                sx={{
                                  fontFamily: "monospace",
                                  fontSize: 12,
                                  color: "text.secondary",
                                  flex: 1,
                                  whiteSpace: "pre-wrap",
                                  wordBreak: "break-all",
                                }}
                              >
                                {entry.text}
                              </Typography>
                              <Typography
                                variant="body2"
                                sx={{
                                  fontFamily: "monospace",
                                  fontSize: 11,
                                  color: "text.disabled",
                                  whiteSpace: "nowrap",
                                  flexShrink: 0,
                                }}
                              >
                                {new Date(entry.timestamp).toLocaleTimeString()}
                              </Typography>
                            </Box>
                          ))}
                        </Box>
                      ) : (
                        <Typography variant="body2" sx={{ color: "text.disabled" }}>
                          No entries match the current filters.
                        </Typography>
                      )}
                    </>
                  ) : (
                    <Typography variant="body2" sx={{ color: "text.disabled" }}>
                      No console output captured.
                    </Typography>
                  )}
                </Box>
              )}

              {/* Network tab */}
              {activeTab === 2 && (
                <Box sx={{ p: 3 }}>
                  {event.networkLogs && event.networkLogs.length > 0 ? (
                    <>
                      {/* Network filter bar */}
                      <Box sx={{ bgcolor: "#161b22", borderRadius: 1, p: 1.5, mb: 2 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
                          <InputBase
                            placeholder="Filter by URL…"
                            value={networkFilter}
                            onChange={(e) => setNetworkFilter(e.target.value)}
                            sx={{
                              flex: 1,
                              bgcolor: "#010409",
                              borderRadius: 1,
                              px: 1.5,
                              py: 0.25,
                              fontFamily: "monospace",
                              fontSize: 12,
                              color: "text.primary",
                              border: 1,
                              borderColor: "divider",
                            }}
                          />
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={networkInvert}
                                onChange={(e) => setNetworkInvert(e.target.checked)}
                                size="small"
                                sx={{ color: "text.secondary", "&.Mui-checked": { color: "text.primary" } }}
                              />
                            }
                            label="Invert"
                            sx={{ mr: 0, "& .MuiFormControlLabel-label": { fontSize: 12, color: "text.secondary" } }}
                          />
                        </Box>
                        <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                          {NETWORK_TYPES.map((typ) => {
                            const count = event.networkLogs!.filter((e) => {
                              const rt = e.resourceType?.toLowerCase() ?? "";
                              return typ.resourceTypes.includes(rt) ||
                                (typ.key === "other" && !ALL_NETWORK_RESOURCE_TYPES.has(rt) && !typ.resourceTypes.includes(rt));
                            }).length;
                            const active = networkTypes.has(typ.key);
                            return (
                              <Chip
                                key={typ.key}
                                label={`${typ.label} (${count})`}
                                size="small"
                                variant={active ? "filled" : "outlined"}
                                onClick={() =>
                                  setNetworkTypes((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(typ.key)) next.delete(typ.key);
                                    else next.add(typ.key);
                                    return next;
                                  })
                                }
                                sx={{
                                  height: 24,
                                  fontSize: 11,
                                  fontWeight: 600,
                                  fontFamily: "monospace",
                                  cursor: "pointer",
                                  ...(active
                                    ? { bgcolor: "rgba(139,148,158,0.15)", color: "#c9d1d9", borderColor: "rgba(139,148,158,0.4)" }
                                    : { color: "text.disabled", borderColor: "divider" }),
                                }}
                              />
                            );
                          })}
                        </Box>
                      </Box>

                      {filteredNetworkLogs.length > 0 ? (
                        <TableContainer
                          sx={{
                            bgcolor: "#010409",
                            borderRadius: 1,
                            border: 1,
                            borderColor: "divider",
                            maxHeight: 500,
                          }}
                        >
                          <Table size="small" stickyHeader>
                            <TableHead>
                              <TableRow>
                                {["URL", "Method", "Status", "Type", "Duration"].map((h) => (
                                  <TableCell
                                    key={h}
                                    sx={{
                                      bgcolor: "#161b22",
                                      color: "text.secondary",
                                      fontWeight: 600,
                                      fontSize: 12,
                                      borderBottom: 1,
                                      borderColor: "divider",
                                    }}
                                  >
                                    {h}
                                  </TableCell>
                                ))}
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {filteredNetworkLogs.map((entry, i) => (
                                <TableRow
                                  key={i}
                                  sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}
                                >
                                  <TableCell
                                    sx={{
                                      fontFamily: "monospace",
                                      fontSize: 12,
                                      color: "text.secondary",
                                      maxWidth: 400,
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                      borderColor: "divider",
                                    }}
                                  >
                                    {entry.url}
                                  </TableCell>
                                  <TableCell
                                    sx={{
                                      fontFamily: "monospace",
                                      fontSize: 12,
                                      color: "text.secondary",
                                      borderColor: "divider",
                                    }}
                                  >
                                    {entry.method}
                                  </TableCell>
                                  <TableCell
                                    sx={{
                                      fontFamily: "monospace",
                                      fontSize: 12,
                                      borderColor: "divider",
                                      color:
                                        entry.status === 0
                                          ? "#f85149"
                                          : entry.status >= 400
                                            ? "#f85149"
                                            : entry.status >= 300
                                              ? "#d29922"
                                              : "#3fb950",
                                    }}
                                  >
                                    {entry.status === 0 ? "Failed" : entry.status}
                                  </TableCell>
                                  <TableCell
                                    sx={{
                                      fontFamily: "monospace",
                                      fontSize: 12,
                                      color: "text.secondary",
                                      borderColor: "divider",
                                    }}
                                  >
                                    {entry.resourceType}
                                  </TableCell>
                                  <TableCell
                                    sx={{
                                      fontFamily: "monospace",
                                      fontSize: 12,
                                      color: "text.secondary",
                                      borderColor: "divider",
                                    }}
                                  >
                                    {entry.durationMs}ms
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      ) : (
                        <Typography variant="body2" sx={{ color: "text.disabled" }}>
                          No entries match the current filters.
                        </Typography>
                      )}
                    </>
                  ) : (
                    <Typography variant="body2" sx={{ color: "text.disabled" }}>
                      No network requests captured.
                    </Typography>
                  )}
                </Box>
              )}
            </Paper>

            {event.logs && (
              <Paper
                elevation={0}
                sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", mb: 3, p: 3 }}
              >
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 2, fontSize: 16 }}>
                  Logs
                </Typography>
                <Box
                  sx={{
                    bgcolor: "#010409",
                    borderRadius: 1,
                    border: 1,
                    borderColor: "divider",
                    p: 2,
                    maxHeight: 500,
                    overflow: "auto",
                  }}
                >
                  <Typography
                    variant="body2"
                    component="pre"
                    sx={{
                      fontFamily: "monospace",
                      fontSize: 12,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-all",
                      color: "text.secondary",
                      m: 0,
                    }}
                  >
                    {event.logs}
                  </Typography>
                </Box>
              </Paper>
            )}

            {check && (
              <Paper
                elevation={0}
                sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", mt: 3 }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    px: 3,
                    py: 1.5,
                    cursor: "pointer",
                  }}
                  onClick={() => setConfigOpen((v) => !v)}
                >
                  <Typography variant="h6" sx={{ fontWeight: 600, fontSize: 16 }}>
                    Check run configuration
                  </Typography>
                  <IconButton size="small" sx={{ color: "text.secondary" }}>
                    {configOpen ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                  </IconButton>
                </Box>
                <Collapse in={configOpen} unmountOnExit>
                  <Box
                    sx={{
                      borderTop: 1,
                      borderColor: "divider",
                      height: 400,
                    }}
                  >
                    <Editor
                      height="100%"
                      defaultLanguage="typescript"
                      theme="vs-dark"
                      beforeMount={handleBeforeMount}
                      value={check.script}
                      options={{
                        readOnly: true,
                        minimap: { enabled: false },
                        fontSize: 14,
                        lineNumbers: "on",
                        scrollBeyondLastLine: false,
                        wordWrap: "on",
                        padding: { top: 12 },
                        automaticLayout: true,
                        fixedOverflowWidgets: true,
                        domReadOnly: true,
                      }}
                    />
                  </Box>
                </Collapse>
              </Paper>
            )}
          </>
        )}
      </Box>
    </Box>
  );
}
