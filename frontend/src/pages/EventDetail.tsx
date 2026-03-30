import { useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import IconButton from "@mui/material/IconButton";
import Collapse from "@mui/material/Collapse";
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
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import ScienceIcon from "@mui/icons-material/Science";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import SkipNextIcon from "@mui/icons-material/SkipNext";
import TimerOffIcon from "@mui/icons-material/TimerOff";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import Editor, { type BeforeMount } from "@monaco-editor/react";
import { useQuery } from "@tanstack/react-query";
import { getEvent, getCheck, type NavigationEntry, type TestStep, type TestResult } from "../services/api";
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
  { key: "xhr", label: "Fetch/XHR", resourceTypes: ["xhr", "fetch"] },
  { key: "document", label: "Doc", resourceTypes: ["document"] },
  { key: "stylesheet", label: "CSS", resourceTypes: ["stylesheet"] },
  { key: "script", label: "JS", resourceTypes: ["script"] },
  { key: "font", label: "Font", resourceTypes: ["font"] },
  { key: "image", label: "Img", resourceTypes: ["image"] },
  { key: "media", label: "Media", resourceTypes: ["media"] },
  { key: "websocket", label: "WS", resourceTypes: ["websocket"] },
  { key: "other", label: "Other", resourceTypes: ["texttrack", "eventsource", "manifest", "other"] },
];

const ALL_NETWORK_RESOURCE_TYPES = new Set(
  NETWORK_TYPES.flatMap((t) => t.resourceTypes),
);

type NetworkSortKey = "url" | "method" | "status" | "resourceType" | "durationMs";
type SortDir = "asc" | "desc";

const NETWORK_COLUMNS: { label: string; key: NetworkSortKey }[] = [
  { label: "URL", key: "url" },
  { label: "Method", key: "method" },
  { label: "Status", key: "status" },
  { label: "Type", key: "resourceType" },
  { label: "Duration", key: "durationMs" },
];

function formatStepDuration(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

function StepRow({ step, depth }: { step: TestStep; depth: number }) {
  const [open, setOpen] = useState(false);
  const isHook = step.category === "hook";
  const isFixture = step.category === "fixture";
  const hasError = Boolean(step.error);
  const hasChildren = (step.steps && step.steps.length > 0) || hasError;

  return (
    <Box>
      <Box
        onClick={hasChildren ? () => setOpen((o) => !o) : undefined}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          py: 0.4,
          pl: 3 + depth * 2,
          pr: 3,
          ...(isHook && { bgcolor: "rgba(255,255,255,0.02)" }),
          ...(hasChildren && { cursor: "pointer", "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }),
        }}
      >
        {hasChildren ? (
          <ChevronRightIcon
            sx={{
              fontSize: 14,
              color: "text.disabled",
              transition: "transform 0.15s",
              transform: open ? "rotate(90deg)" : "rotate(0deg)",
              flexShrink: 0,
            }}
          />
        ) : (
          <Box
            sx={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              bgcolor: hasError ? "error.main" : isHook ? "#8b949e" : "success.main",
              flexShrink: 0,
              opacity: isFixture ? 0.5 : 1,
              ml: "4px",
              mr: "4px",
            }}
          />
        )}
        <Typography
          variant="body2"
          sx={{
            fontFamily: "monospace",
            fontSize: 12,
            color: hasError ? "#f85149" : isFixture ? "text.disabled" : "text.secondary",
            flex: 1,
          }}
        >
          {step.title}
        </Typography>
        <Typography variant="caption" sx={{ color: "text.disabled", fontFamily: "monospace", fontSize: 11, flexShrink: 0 }}>
          {formatStepDuration(step.duration)}
        </Typography>
      </Box>
      <Collapse in={open}>
        {step.error && (
          <Box sx={{ ml: 3 + depth * 2 + 2, mr: 3, my: 0.5, pl: 1, borderLeft: 2, borderColor: "error.main" }}>
            <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 11, color: "#f85149", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
              {step.error.message}
            </Typography>
          </Box>
        )}
        {step.steps && step.steps.length > 0 &&
          step.steps.map((child, ci) => <StepRow key={ci} step={child} depth={depth + 1} />)
        }
      </Collapse>
    </Box>
  );
}

function TestRow({ test, testKey }: { test: { title: string; status: string; retryCount: number; results: TestResult[] }; testKey: string }) {
  const isSkipped = test.status === "skipped";
  const [open, setOpen] = useState(false);
  const [retryTab, setRetryTab] = useState<number | null>(null);
  const hasRetries = test.retryCount > 0 && test.results && test.results.length > 1;
  const selectedAttempt = retryTab ?? (test.results ? test.results.length - 1 : 0);
  const currentResult: TestResult | undefined = test.results?.[selectedAttempt];
  const steps = currentResult?.steps ?? [];
  const beforeHooks = steps.filter((s) => s.category === "hook" && /before/i.test(s.title));
  const afterHooks = steps.filter((s) => s.category === "hook" && /after/i.test(s.title));
  const testSteps = steps.filter((s) => s.category !== "hook");
  const resultError = currentResult?.error;

  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Box
        onClick={isSkipped ? undefined : () => setOpen((o) => !o)}
        sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 3, py: 1.5, ...(!isSkipped && { cursor: "pointer", "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }) }}
      >
        {!isSkipped && (
          <ChevronRightIcon
            sx={{
              fontSize: 16,
              color: "text.disabled",
              transition: "transform 0.15s",
              transform: open ? "rotate(90deg)" : "rotate(0deg)",
              flexShrink: 0,
            }}
          />
        )}
        {test.status === "passed" && <CheckCircleIcon sx={{ fontSize: 18, color: "success.main" }} />}
        {test.status === "failed" && <CancelIcon sx={{ fontSize: 18, color: "error.main" }} />}
        {test.status === "skipped" && <SkipNextIcon sx={{ fontSize: 18, color: "text.disabled" }} />}
        {test.status === "timedOut" && <TimerOffIcon sx={{ fontSize: 18, color: "warning.main" }} />}
        <Typography variant="body2" sx={{ flex: 1, fontWeight: 600, fontFamily: "monospace", fontSize: 13 }}>
          {test.title}
        </Typography>
        <Chip
          label={test.status}
          size="small"
          sx={{
            height: 20,
            fontSize: 11,
            fontWeight: 600,
            fontFamily: "monospace",
            bgcolor:
              test.status === "passed" ? "rgba(63,185,80,0.15)"
              : test.status === "failed" ? "rgba(248,81,73,0.15)"
              : test.status === "timedOut" ? "rgba(210,153,34,0.15)"
              : "rgba(255,255,255,0.06)",
            color:
              test.status === "passed" ? "#3fb950"
              : test.status === "failed" ? "#f85149"
              : test.status === "timedOut" ? "#d29922"
              : "text.secondary",
          }}
        />
        {currentResult && (
          <Typography variant="caption" sx={{ color: "text.disabled", fontFamily: "monospace", fontSize: 11, flexShrink: 0 }}>
            {formatStepDuration(currentResult.duration)}
          </Typography>
        )}
      </Box>
      {!isSkipped && <Collapse in={open}>
        {hasRetries && (
          <Box sx={{ px: 3, pb: 1 }}>
            <Tabs
              value={selectedAttempt}
              onChange={(_, v) => setRetryTab(v)}
              sx={{
                minHeight: 32,
                "& .MuiTab-root": {
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: 11,
                  fontFamily: "monospace",
                  minHeight: 32,
                  py: 0,
                  px: 1.5,
                  color: "text.secondary",
                  "&.Mui-selected": { color: "text.primary" },
                },
                "& .MuiTabs-indicator": { bgcolor: "success.main", height: 2 },
              }}
            >
              {test.results.map((r, ri) => (
                <Tab
                  key={ri}
                  label={`Attempt ${ri + 1} (${r.status})`}
                  sx={{
                    color: r.status === "passed" ? "#3fb950 !important"
                      : r.status === "failed" ? "#f85149 !important"
                      : undefined,
                  }}
                />
              ))}
            </Tabs>
          </Box>
        )}
        <Box sx={{ pb: 1.5 }}>
          {beforeHooks.map((hook, hi) => (
            <StepRow key={`bh-${hi}`} step={hook} depth={0} />
          ))}
          {testSteps.map((step, stepi) => (
            <StepRow key={`ts-${stepi}`} step={step} depth={0} />
          ))}
          {afterHooks.map((hook, hi) => (
            <StepRow key={`ah-${hi}`} step={hook} depth={0} />
          ))}
        </Box>
        {resultError && (
          <Box sx={{ mx: 3, mb: 1.5, bgcolor: "rgba(248,81,73,0.08)", border: 1, borderColor: "rgba(248,81,73,0.3)", borderRadius: 1, p: 2 }}>
            <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 12, color: "#f85149", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
              {resultError.message}
            </Typography>
            {resultError.stack && (
              <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 11, color: "text.disabled", whiteSpace: "pre-wrap", wordBreak: "break-all", mt: 1 }}>
                {resultError.stack}
              </Typography>
            )}
          </Box>
        )}
      </Collapse>}
    </Box>
  );
}

function SuiteRow({ suite, suiteIndex }: { suite: { title: string; specs: Array<{ title: string; tests: Array<{ title: string; status: string; retryCount: number; results: TestResult[] }> }> }; suiteIndex: number }) {
  const [open, setOpen] = useState(false);

  return (
    <Box>
      <Box
        onClick={() => setOpen((o) => !o)}
        sx={{ display: "flex", alignItems: "center", gap: 1, px: 3, py: 1.5, bgcolor: "#161b22", borderBottom: 1, borderColor: "divider", cursor: "pointer", "&:hover": { bgcolor: "rgba(255,255,255,0.05)" } }}
      >
        <ChevronRightIcon
          sx={{
            fontSize: 16,
            color: "text.disabled",
            transition: "transform 0.15s",
            transform: open ? "rotate(90deg)" : "rotate(0deg)",
            flexShrink: 0,
          }}
        />
        <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: "monospace", fontSize: 13 }}>
          {suite.title}
        </Typography>
      </Box>
      <Collapse in={open}>
        {suite.specs.map((spec, spi) =>
          spec.tests.map((test, ti) => (
            <TestRow key={`${spi}-${ti}`} test={test} testKey={`${suiteIndex}-${spi}-${ti}`} />
          ))
        )}
      </Collapse>
    </Box>
  );
}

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
  const { hashId } = useParams<{ hashId: string }>();
  const [configOpen, setConfigOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  // Console filters
  const [consoleFilter, setConsoleFilter] = useState("");
  const [consoleLevels, setConsoleLevels] = useState<Set<string>>(new Set());

  // Network filters
  const [networkFilter, setNetworkFilter] = useState("");
  const [networkErrorsOnly, setNetworkErrorsOnly] = useState(false);
  const [networkTypes, setNetworkTypes] = useState<Set<string>>(new Set());
  const [networkSortKey, setNetworkSortKey] = useState<NetworkSortKey | null>(null);
  const [networkSortDir, setNetworkSortDir] = useState<SortDir>("asc");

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
      if (consoleLevels.size > 0 && !consoleLevels.has(entry.level)) return false;
      if (!filterLower) return true;
      return entry.text.toLowerCase().includes(filterLower);
    });
  }, [event?.consoleLogs, consoleLevels, consoleFilter]);

  const filteredNetworkLogs = useMemo(() => {
    const logs = event?.networkLogs;
    if (!logs) return [];
    const filterLower = networkFilter.toLowerCase();
    return logs.filter((entry) => {
      if (networkErrorsOnly) {
        const s = Number(entry.status) || 0;
        if (s !== 0 && s < 400) return false;
      }
      if (networkTypes.size > 0) {
        const rt = entry.resourceType?.toLowerCase() ?? "";
        const typeEnabled = enabledResourceTypes.has(rt) ||
          (!ALL_NETWORK_RESOURCE_TYPES.has(rt) && networkTypes.has("other"));
        if (!typeEnabled) return false;
      }
      if (!filterLower) return true;
      return entry.url.toLowerCase().includes(filterLower);
    });
  }, [event?.networkLogs, networkErrorsOnly, enabledResourceTypes, networkTypes, networkFilter]);

  const sortedNetworkLogs = useMemo(() => {
    if (!networkSortKey) return filteredNetworkLogs;
    const key = networkSortKey;
    const dir = networkSortDir === "asc" ? 1 : -1;
    return [...filteredNetworkLogs].sort((a, b) => {
      const av = a[key];
      const bv = b[key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [filteredNetworkLogs, networkSortKey, networkSortDir]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "auto", p: 3, maxWidth: 900, mx: "auto", width: "100%" }}>
        <Button
          size="small"
          href="/app/events"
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
                  href={`/app/checks/${event.checkHashId}`}
                  sx={{ fontWeight: 700, color: "text.primary", textDecoration: "none", "&:hover": { color: "success.main" } }}
                >
                  {event.checkName}
                </Typography>
                <Chip
                  label={event.status}
                  color={event.status === "healthy" || event.status === "completed" ? "success" : event.status === "degraded" ? "warning" : event.status === "failed" ? "error" : "default"}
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
                  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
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



            {event.degradationReasons && event.degradationReasons.length > 0 && (
              <Paper
                elevation={0}
                sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", mb: 3 }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 3, py: 2, borderBottom: 1, borderColor: "divider" }}>
                  <WarningAmberIcon sx={{ fontSize: 20, color: "#d29922" }} />
                  <Typography variant="h6" sx={{ fontWeight: 600, fontSize: 16, color: "#d29922" }}>
                    Degradation Detected
                  </Typography>
                </Box>
                <Box sx={{ px: 3, py: 2 }}>
                  {event.degradationReasons.map((reason, i) => (
                    <Box
                      key={i}
                      sx={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 1.5,
                        py: 1,
                        borderBottom: i < event.degradationReasons!.length - 1 ? 1 : 0,
                        borderColor: "divider",
                      }}
                    >
                      <Box
                        sx={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          bgcolor: "#d29922",
                          mt: 0.8,
                          flexShrink: 0,
                        }}
                      />
                      <Box sx={{ flex: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
                          {reason.message}
                        </Typography>
                        <Box sx={{ display: "flex", gap: 2, mt: 0.5 }}>
                          <Typography variant="caption" sx={{ color: "text.disabled", fontFamily: "monospace", fontSize: 11 }}>
                            Metric: {reason.metric}
                          </Typography>
                          <Typography variant="caption" sx={{ color: "#f85149", fontFamily: "monospace", fontSize: 11 }}>
                            Actual: {reason.actualValue}
                          </Typography>
                          <Typography variant="caption" sx={{ color: "text.disabled", fontFamily: "monospace", fontSize: 11 }}>
                            Threshold: {reason.threshold}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Paper>
            )}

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
                      <Box sx={{ bgcolor: "#161b22", borderRadius: 1, p: 1.5, mb: 2, display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                        <InputBase
                          placeholder="Filter…"
                          value={consoleFilter}
                          onChange={(e) => setConsoleFilter(e.target.value)}
                          sx={{
                            width: 220,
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
                                  minWidth: 62,
                                  justifyContent: "flex-start",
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
                <Box>
                  {event.networkLogs && event.networkLogs.length > 0 ? (
                    <>
                      {/* Network filter bar */}
                      <Box sx={{ bgcolor: "#161b22", borderBottom: 1, borderColor: "divider", px: 2, py: 1, display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                        <InputBase
                          placeholder="Filter…"
                          value={networkFilter}
                          onChange={(e) => setNetworkFilter(e.target.value)}
                          sx={{
                            width: 180,
                            bgcolor: "#010409",
                            borderRadius: 1,
                            px: 1.5,
                            py: 0.25,
                            fontFamily: "monospace",
                            fontSize: 12,
                            color: "text.primary",
                            border: 1,
                            borderColor: "divider",
                            mr: 0.5,
                          }}
                        />
                        <Chip
                          label="Errors only"
                          size="small"
                          variant={networkErrorsOnly ? "filled" : "outlined"}
                          onClick={() => setNetworkErrorsOnly((v) => !v)}
                          sx={{
                            height: 24,
                            fontSize: 11,
                            fontWeight: 600,
                            fontFamily: "monospace",
                            cursor: "pointer",
                            ...(networkErrorsOnly
                              ? { bgcolor: "rgba(248,81,73,0.15)", color: "#f85149", borderColor: "rgba(248,81,73,0.4)" }
                              : { color: "text.disabled", borderColor: "divider" }),
                          }}
                        />
                        <Chip
                          label="All"
                          size="small"
                          variant={networkTypes.size === 0 ? "filled" : "outlined"}
                          onClick={() => setNetworkTypes(new Set())}
                          sx={{
                            height: 24,
                            fontSize: 11,
                            fontWeight: 600,
                            fontFamily: "monospace",
                            cursor: "pointer",
                            ...(networkTypes.size === 0
                              ? { bgcolor: "rgba(139,148,158,0.15)", color: "#c9d1d9", borderColor: "rgba(139,148,158,0.4)" }
                              : { color: "text.disabled", borderColor: "divider" }),
                          }}
                        />
                        {NETWORK_TYPES.map((typ) => {
                          const active = networkTypes.has(typ.key);
                          return (
                            <Chip
                              key={typ.key}
                              label={typ.label}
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

                      {filteredNetworkLogs.length > 0 ? (
                        <TableContainer
                          sx={{
                            bgcolor: "#010409",
                            maxHeight: 500,
                          }}
                        >
                          <Table size="small" stickyHeader>
                            <TableHead>
                              <TableRow>
                                {NETWORK_COLUMNS.map((col) => {
                                  const active = networkSortKey === col.key;
                                  return (
                                    <TableCell
                                      key={col.key}
                                      sx={{
                                        bgcolor: "#161b22",
                                        color: active ? "text.primary" : "text.secondary",
                                        fontWeight: 600,
                                        fontSize: 12,
                                        borderBottom: 1,
                                        borderColor: "divider",
                                        cursor: "pointer",
                                        userSelect: "none",
                                        "&:hover": { color: "text.primary" },
                                      }}
                                      onClick={() => {
                                        if (active) {
                                          if (networkSortDir === "asc") setNetworkSortDir("desc");
                                          else { setNetworkSortKey(null); setNetworkSortDir("asc"); }
                                        } else {
                                          setNetworkSortKey(col.key);
                                          setNetworkSortDir("asc");
                                        }
                                      }}
                                    >
                                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                        {col.label}
                                        {active && (
                                          networkSortDir === "asc"
                                            ? <ArrowUpwardIcon sx={{ fontSize: 14 }} />
                                            : <ArrowDownwardIcon sx={{ fontSize: 14 }} />
                                        )}
                                      </Box>
                                    </TableCell>
                                  );
                                })}
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {sortedNetworkLogs.map((entry, i) => (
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
                        <Typography variant="body2" sx={{ color: "text.disabled", p: 3 }}>
                          No entries match the current filters.
                        </Typography>
                      )}
                    </>
                  ) : (
                    <Typography variant="body2" sx={{ color: "text.disabled", p: 3 }}>
                      No network requests captured.
                    </Typography>
                  )}
                </Box>
              )}
            </Paper>

            {event.logs && (
              <Paper
                elevation={0}
                sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", mb: 3 }}
              >
                <Box
                  onClick={() => setLogsOpen((o) => !o)}
                  sx={{ display: "flex", alignItems: "center", gap: 1, px: 3, py: 2, cursor: "pointer", "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 600, fontSize: 16, flex: 1 }}>
                    Logs
                  </Typography>
                  {logsOpen ? <KeyboardArrowUpIcon sx={{ color: "text.secondary" }} /> : <KeyboardArrowDownIcon sx={{ color: "text.secondary" }} />}
                </Box>
                <Collapse in={logsOpen}>
                  <Box
                    sx={{
                      bgcolor: "#010409",
                      borderRadius: 1,
                      border: 1,
                      borderColor: "divider",
                      p: 2,
                      mx: 3,
                      mb: 3,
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
                </Collapse>
              </Paper>
            )}

            {event.report && (
              <Paper
                elevation={0}
                sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", mb: 3 }}
              >
                <Box
                  onClick={() => setReportOpen((o) => !o)}
                  sx={{ display: "flex", alignItems: "center", gap: 1, px: 3, py: 2, cursor: "pointer", "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}
                >
                  <ScienceIcon sx={{ fontSize: 20, color: "#45ba4b" }} />
                  <Typography variant="h6" sx={{ fontWeight: 600, fontSize: 16, flex: 1 }}>
                    Playwright Report
                  </Typography>
                  {reportOpen ? <KeyboardArrowUpIcon sx={{ color: "text.secondary" }} /> : <KeyboardArrowDownIcon sx={{ color: "text.secondary" }} />}
                </Box>
                <Collapse in={reportOpen}>
                <Box sx={{ p: 0 }}>
                  {event.report.suites.map((suite, si) => (
                    <SuiteRow key={si} suite={suite} suiteIndex={si} />
                  ))}
                  {event.report.screenshots.length > 0 && (
                    <Box sx={{ px: 3, py: 2, borderTop: 1, borderColor: "divider" }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, mb: 1.5 }}>Screenshots</Typography>
                      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
                        {event.report.screenshots.map((ss, i) => (
                          <Box key={i} sx={{ textAlign: "center" }}>
                            <Box
                              component="img"
                              src={ss.body}
                              alt={ss.name}
                              sx={{ maxWidth: 400, maxHeight: 300, borderRadius: 1, border: 1, borderColor: "divider" }}
                            />
                            <Typography variant="caption" sx={{ color: "text.disabled", display: "block", mt: 0.5 }}>
                              {ss.name}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  )}
                </Box>
                </Collapse>
              </Paper>
            )}

            {check && check.script && (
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
