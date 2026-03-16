import { useState } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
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
import Editor, { type BeforeMount } from "@monaco-editor/react";
import { useQuery } from "@tanstack/react-query";
import { getEvent, getCheck } from "../services/api";
import { formatDuration, formatTimestamp } from "../utils/dateUtils";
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

export default function EventDetail() {
  const hashId = window.location.pathname.split("/events/")[1];
  const [configOpen, setConfigOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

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
              <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  Event Detail
                </Typography>
                <Chip
                  label={event.status}
                  color={event.status === "completed" ? "success" : event.status === "failed" ? "error" : "default"}
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: "capitalize" }}
                />
              </Box>

              <Box sx={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 1.5, rowGap: 1 }}>
                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Check
                </Typography>
                <Typography
                  variant="body2"
                  component="a"
                  href={`/checks/${event.checkHashId}`}
                  sx={{ color: "success.main", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
                >
                  {event.checkName}
                </Typography>

                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Environment
                </Typography>
                <Typography variant="body2" sx={{ textTransform: "capitalize" }}>
                  {event.checkEnvironment}
                </Typography>

                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Duration
                </Typography>
                <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
                  {formatDuration(event.durationMs)}
                </Typography>

                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  Timestamp
                </Typography>
                <Typography variant="body2">
                  {formatTimestamp(event.createdAt)}
                </Typography>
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
                  label={`Console${event.consoleLogs?.length ? ` (${event.consoleLogs.length})` : ""}`}
                />
                <Tab
                  label={`Network${event.networkLogs?.length ? ` (${event.networkLogs.length})` : ""}`}
                />
              </Tabs>

              {/* Console tab */}
              {activeTab === 0 && (
                <Box sx={{ p: 3 }}>
                  {event.consoleLogs && event.consoleLogs.length > 0 ? (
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
                      {event.consoleLogs.map((entry, i) => (
                        <Box
                          key={i}
                          sx={{
                            display: "flex",
                            gap: 1.5,
                            px: 2,
                            py: 0.75,
                            borderBottom: i < event.consoleLogs!.length - 1 ? 1 : 0,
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
                      No console output captured.
                    </Typography>
                  )}
                </Box>
              )}

              {/* Network tab */}
              {activeTab === 1 && (
                <Box sx={{ p: 3 }}>
                  {event.networkLogs && event.networkLogs.length > 0 ? (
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
                          {event.networkLogs.map((entry, i) => (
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
