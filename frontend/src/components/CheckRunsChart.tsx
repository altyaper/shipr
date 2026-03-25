import { useState, useMemo, useRef } from "react";
import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import LinearProgress from "@mui/material/LinearProgress";
import Popover from "@mui/material/Popover";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import MuiTooltip from "@mui/material/Tooltip";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ResponsiveContainer,
  type TooltipProps,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { getCheckRuns, getCheckRunsRange, type RunPeriod, type CheckRunPoint } from "../services/api";

export type { RunPeriod, CheckRunPoint };

type Mode = RunPeriod | "custom" | "today";

const PERIODS: { value: RunPeriod; label: string }[] = [
  { value: "1h", label: "1hr" },
  { value: "3h", label: "3hr" },
  { value: "24h", label: "24hr" },
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
];

export const PERIOD_MS: Record<RunPeriod, number> = {
  "1h": 60 * 60 * 1000,
  "3h": 3 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

export const BUCKET_COUNTS: Record<RunPeriod, number> = {
  "1h": 12,
  "3h": 18,
  "24h": 24,
  "7d": 28,
  "30d": 30,
};

export interface BucketData {
  label: string;
  startMs: number;
  endMs: number;
  healthy: number;
  degraded: number;
  failed: number;
  other: number;
  total: number;
}

// --------------- helpers ---------------

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function formatTickLabel(date: Date, useDateFormat: boolean): string {
  if (useDateFormat) {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// --------------- bucketize ---------------

export function bucketize(runs: CheckRunPoint[], period: RunPeriod): BucketData[] {
  const now = Date.now();
  const windowMs = PERIOD_MS[period];
  const bucketCount = BUCKET_COUNTS[period];
  const windowStart = now - windowMs;
  const useDateFormat = period === "7d" || period === "30d";
  return bucketizeRange(runs, windowStart, now, bucketCount, useDateFormat);
}

export function bucketizeCustom(runs: CheckRunPoint[], startMs: number, endMs: number): BucketData[] {
  const durationMs = endMs - startMs;
  let bucketCount: number;
  if (durationMs <= 6 * 3_600_000) bucketCount = 12;
  else if (durationMs <= 24 * 3_600_000) bucketCount = 24;
  else if (durationMs <= 7 * 86_400_000) bucketCount = 28;
  else bucketCount = 30;

  const useDateFormat = durationMs > 24 * 3_600_000;
  return bucketizeRange(runs, startMs, endMs, bucketCount, useDateFormat);
}

function bucketizeRange(
  runs: CheckRunPoint[],
  windowStart: number,
  windowEnd: number,
  bucketCount: number,
  useDateFormat: boolean,
): BucketData[] {
  const totalMs = windowEnd - windowStart;
  const bucketMs = totalMs / bucketCount;

  const buckets: BucketData[] = [];
  for (let i = 0; i < bucketCount; i++) {
    const s = windowStart + i * bucketMs;
    const e = windowStart + (i + 1) * bucketMs;
    buckets.push({
      label: formatTickLabel(new Date(s), useDateFormat),
      startMs: s,
      endMs: e,
      healthy: 0,
      degraded: 0,
      failed: 0,
      other: 0,
      total: 0,
    });
  }

  for (const run of runs) {
    const t = new Date(run.createdAt).getTime();
    const idx = Math.floor((t - windowStart) / bucketMs);
    if (idx < 0 || idx >= bucketCount) continue;
    buckets[idx].total++;
    if (run.status === "healthy" || run.status === "completed") buckets[idx].healthy++;
    else if (run.status === "degraded") buckets[idx].degraded++;
    else if (run.status === "failed") buckets[idx].failed++;
    else buckets[idx].other++;
  }

  return buckets;
}

// --------------- chart helpers ---------------

function niceMax(value: number): number {
  if (value <= 0) return 4;
  if (value <= 4) return 4;
  if (value <= 10) return 10;
  if (value <= 20) return 20;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function niceTicks(maxVal: number): number[] {
  const top = niceMax(maxVal);
  const mid = top / 2;
  return [0, mid, top];
}

function ChartTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload as BucketData;

  return (
    <Box
      sx={{
        bgcolor: "#161b22",
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        px: 1.5,
        py: 1,
        fontSize: 11,
      }}
    >
      <Typography sx={{ fontWeight: 600, fontSize: 11, mb: 0.5 }}>
        {data.label}
      </Typography>
      {data.total === 0 ? (
        <Typography sx={{ color: "text.disabled", fontSize: 11 }}>No runs</Typography>
      ) : (
        <>
          <Typography sx={{ fontSize: 11 }}>{data.total} run{data.total > 1 ? "s" : ""}</Typography>
          {data.healthy > 0 && (
            <Typography sx={{ color: "#3fb950", fontSize: 11 }}>{data.healthy} healthy</Typography>
          )}
          {data.degraded > 0 && (
            <Typography sx={{ color: "#d29922", fontSize: 11 }}>{data.degraded} degraded</Typography>
          )}
          {data.failed > 0 && (
            <Typography sx={{ color: "#f85149", fontSize: 11 }}>{data.failed} failed</Typography>
          )}
          {data.other > 0 && (
            <Typography sx={{ color: "#848d97", fontSize: 11 }}>{data.other} other</Typography>
          )}
        </>
      )}
    </Box>
  );
}

// --------------- calendar range picker ---------------

const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

interface CalendarRangePickerProps {
  rangeStart: Date | null;
  rangeEnd: Date | null;
  onSelect: (start: Date, end: Date | null) => void;
}

function CalendarRangePicker({ rangeStart, rangeEnd, onSelect }: CalendarRangePickerProps) {
  const [viewDate, setViewDate] = useState(() => {
    const d = rangeStart ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [hoverDay, setHoverDay] = useState<Date | null>(null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const handleDayClick = (day: number) => {
    const clicked = new Date(year, month, day);
    if (!rangeStart || rangeEnd) {
      // first pick or resetting
      onSelect(clicked, null);
    } else {
      if (clicked < rangeStart) {
        onSelect(clicked, null);
      } else {
        onSelect(rangeStart, clicked);
      }
    }
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const effectiveEnd = rangeEnd ?? (rangeStart && !rangeEnd && hoverDay && hoverDay > rangeStart ? hoverDay : null);

  return (
    <Box sx={{ width: 252, userSelect: "none" }}>
      {/* header */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
        <IconButton size="small" onClick={prevMonth} sx={{ color: "text.secondary" }}>
          <ChevronLeftIcon sx={{ fontSize: 18 }} />
        </IconButton>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: "text.primary" }}>
          {viewDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </Typography>
        <IconButton size="small" onClick={nextMonth} sx={{ color: "text.secondary" }}>
          <ChevronRightIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Box>

      {/* weekday labels */}
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 36px)" }}>
        {DAY_LABELS.map((d) => (
          <Box key={d} sx={{ display: "flex", alignItems: "center", justifyContent: "center", height: 28 }}>
            <Typography sx={{ fontSize: 11, color: "text.disabled", fontWeight: 600 }}>{d}</Typography>
          </Box>
        ))}
      </Box>

      {/* day grid */}
      <Box
        sx={{ display: "grid", gridTemplateColumns: "repeat(7, 36px)" }}
        onMouseLeave={() => setHoverDay(null)}
      >
        {cells.map((day, i) => {
          if (day === null) return <Box key={`e${i}`} sx={{ height: 32 }} />;
          const d = new Date(year, month, day);
          const isStart = rangeStart !== null && sameDay(d, rangeStart);
          const isEnd = rangeEnd !== null && sameDay(d, rangeEnd);
          const inRange =
            rangeStart !== null &&
            effectiveEnd !== null &&
            d > rangeStart &&
            d < effectiveEnd;
          const isToday = sameDay(d, new Date());

          return (
            <Box
              key={day}
              onClick={() => handleDayClick(day)}
              onMouseEnter={() => setHoverDay(d)}
              sx={{
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                cursor: "pointer",
                position: "relative",
                // range background band
                "&::before": inRange
                  ? {
                      content: '""',
                      position: "absolute",
                      inset: "4px 0",
                      bgcolor: "rgba(63,185,80,0.12)",
                    }
                  : undefined,
                // start edge half-band
                ...(isStart && effectiveEnd
                  ? {
                      "&::after": {
                        content: '""',
                        position: "absolute",
                        top: "4px",
                        bottom: "4px",
                        left: "50%",
                        right: 0,
                        bgcolor: "rgba(63,185,80,0.12)",
                      },
                    }
                  : {}),
                // end edge half-band
                ...(isEnd
                  ? {
                      "&::after": {
                        content: '""',
                        position: "absolute",
                        top: "4px",
                        bottom: "4px",
                        left: 0,
                        right: "50%",
                        bgcolor: "rgba(63,185,80,0.12)",
                      },
                    }
                  : {}),
              }}
            >
              <Box
                sx={{
                  width: 28,
                  height: 28,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "50%",
                  position: "relative",
                  zIndex: 1,
                  bgcolor: isStart || isEnd ? "#3fb950" : "transparent",
                  color: isStart || isEnd ? "#0d1117" : "text.primary",
                  fontWeight: isStart || isEnd ? 700 : isToday ? 600 : 400,
                  border: isToday && !isStart && !isEnd ? "1px solid #3fb950" : "none",
                  "&:hover": {
                    bgcolor: isStart || isEnd ? "#3fb950" : "rgba(255,255,255,0.08)",
                  },
                }}
              >
                {day}
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* selected range label */}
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

// --------------- main component ---------------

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

interface CheckRunsChartProps {
  checkHashId: string;
  selectedBucketIndex?: number | null;
  onBucketClick?: (bucket: BucketData, index: number) => void;
  onRunsLoaded?: (runs: CheckRunPoint[], mode: Mode) => void;
}

export default function CheckRunsChart({ checkHashId, selectedBucketIndex, onBucketClick, onRunsLoaded }: CheckRunsChartProps) {
  const [mode, setMode] = useState<Mode>("24h");
  const [rangeStart, setRangeStart] = useState<Date | null>(() => startOfDay(new Date(Date.now() - 7 * 86_400_000)));
  const [rangeEnd, setRangeEnd] = useState<Date | null>(() => endOfDay(new Date()));
  const [popoverOpen, setPopoverOpen] = useState(false);
  const customBtnRef = useRef<HTMLButtonElement>(null);

  const isCustom = mode === "custom";
  const isToday = mode === "today";
  const isRange = isCustom || isToday;
  const customValid = isCustom && rangeStart !== null && rangeEnd !== null && rangeStart < rangeEnd;

  const todayStart = useMemo(() => startOfDay(new Date()).toISOString(), [isToday]); // eslint-disable-line react-hooks/exhaustive-deps
  const todayEnd = useMemo(() => new Date().toISOString(), [isToday]); // eslint-disable-line react-hooks/exhaustive-deps

  const rangeStartIso = isCustom && customValid ? rangeStart!.toISOString() : isToday ? todayStart : "";
  const rangeEndIso = isCustom && customValid ? rangeEnd!.toISOString() : isToday ? todayEnd : "";

  const { data: runs, isLoading } = useQuery({
    queryKey: isCustom
      ? ["checkRuns", checkHashId, "custom", rangeStartIso, rangeEndIso]
      : ["checkRuns", checkHashId, mode],
    queryFn: () =>
      isRange
        ? getCheckRunsRange(checkHashId, rangeStartIso, rangeEndIso)
        : getCheckRuns(checkHashId, mode as RunPeriod),
    enabled: !!checkHashId && (!isCustom || !!customValid),
  });

  const buckets = useMemo(() => {
    if (!runs) return [];
    let b: BucketData[];
    if (isRange && rangeStartIso && rangeEndIso) {
      b = bucketizeCustom(runs, new Date(rangeStartIso).getTime(), new Date(rangeEndIso).getTime());
    } else if (!isRange) {
      b = bucketize(runs, mode as RunPeriod);
    } else {
      return [];
    }
    onRunsLoaded?.(runs, mode);
    return b;
  }, [runs, mode, isRange, rangeStartIso, rangeEndIso, onRunsLoaded]);

  const yTicks = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      if (b.total > m) m = b.total;
    }
    return niceTicks(m);
  }, [buckets]);

  const yMax = yTicks[yTicks.length - 1] || 4;

  const xTickInterval = Math.max(0, Math.floor(buckets.length / 6) - 1);

  const handleBarClick = (_data: BucketData, index: number) => {
    if (_data.total > 0) {
      onBucketClick?.(_data, index);
    }
  };

  const handleModeChange = (_e: React.MouseEvent<HTMLElement>, v: Mode | null) => {
    if (!v) return;
    if (v === "custom") {
      setMode("custom");
      setPopoverOpen(true);
    } else {
      setMode(v);
      setPopoverOpen(false);
    }
  };

  const handleCalendarSelect = (start: Date, end: Date | null) => {
    setRangeStart(startOfDay(start));
    if (end) {
      setRangeEnd(endOfDay(end));
      setPopoverOpen(false);
    } else {
      setRangeEnd(null);
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5 }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography variant="body1" sx={{ fontWeight: 600 }}>
            Run History
          </Typography>
          <MuiTooltip
            title="Shows the status of each check run over time. Green bars are healthy runs, amber indicates degraded performance, and red marks failures."
            arrow
            placement="right"
          >
            <InfoOutlinedIcon sx={{ fontSize: 15, color: "text.disabled", cursor: "help" }} />
          </MuiTooltip>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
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
            Clear all
          </Button>
        </Box>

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

      {isLoading && <LinearProgress color="success" sx={{ mb: 1 }} />}

      {!isLoading && runs && runs.length === 0 && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No runs in this period.
        </Typography>
      )}

      {!isLoading && buckets.length > 0 && (
        <ResponsiveContainer width="100%" height={180}>
          <BarChart
            data={buckets}
            barCategoryGap="20%"
            onClick={(state) => {
              if (state?.activeTooltipIndex != null) {
                const idx = state.activeTooltipIndex;
                handleBarClick(buckets[idx], idx);
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <XAxis
              dataKey="label"
              tick={{ fill: "#848d97", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#30363d" }}
              interval={xTickInterval}
            />
            <YAxis
              domain={[0, yMax]}
              ticks={yTicks}
              tick={{ fill: "#848d97", fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: "#30363d" }}
              width={36}
              allowDecimals={false}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
            />
            <Bar dataKey="healthy" stackId="runs" fill="#3fb950" radius={[0, 0, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
            <Bar dataKey="degraded" stackId="runs" fill="#d29922" radius={[0, 0, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
            <Bar dataKey="failed" stackId="runs" fill="#f85149" radius={[2, 2, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
            <Bar dataKey="other" stackId="runs" fill="#848d97" radius={[2, 2, 0, 0]}>
              {buckets.map((_, i) => (
                <Cell
                  key={i}
                  fillOpacity={selectedBucketIndex != null && selectedBucketIndex !== i ? 0.3 : 1}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Paper>
  );
}
