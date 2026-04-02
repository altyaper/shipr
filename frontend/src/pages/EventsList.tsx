import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import CircularProgress from "@mui/material/CircularProgress";
import { CheckCircle, XCircle, AlertTriangle, CircleCheck, AlertCircle, List, Calendar } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { listEvents, type CheckEvent } from "../services/api";
import { formatDuration, timeAgo } from "../utils/dateUtils";

const PAGE_SIZE = 20;

type EventType = "failure" | "degradation" | "recovery" | "healthy";
type StatusFilter = "all" | "failures" | "degradations" | "recoveries";

const EVENT_TYPE_CONFIG: Record<EventType, { label: string; color: "success" | "warning" | "error" | "default"; icon: "check" | "warning" | "cancel" | "check-muted" }> = {
  failure: { label: "Failure", color: "error", icon: "cancel" },
  degradation: { label: "Degradation", color: "warning", icon: "warning" },
  recovery: { label: "Recovery", color: "success", icon: "check" },
  healthy: { label: "Healthy", color: "default", icon: "check-muted" },
};

/**
 * Walk events from oldest -> newest, tracking the last seen status per check.
 * A "recovery" is a healthy/completed run whose previous run (for the same check) was failed.
 */
function computeEventTypes(events: CheckEvent[]): Map<number, EventType> {
  const types = new Map<number, EventType>();
  const lastStatusByCheck = new Map<string, string>();

  // Events come newest-first from API; iterate in reverse for chronological order
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    const prevStatus = lastStatusByCheck.get(e.checkHashId);

    if (e.status === "failed") {
      types.set(e.id, "failure");
    } else if (e.status === "degraded") {
      types.set(e.id, "degradation");
    } else if (
      (e.status === "healthy" || e.status === "completed") &&
      prevStatus === "failed"
    ) {
      types.set(e.id, "recovery");
    } else {
      types.set(e.id, "healthy");
    }

    lastStatusByCheck.set(e.checkHashId, e.status);
  }

  return types;
}

/** Return a local-date key like "2026-03-25" for grouping. */
function dateKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.getTime() === today.getTime()) return "Today";
  if (date.getTime() === yesterday.getTime()) return "Yesterday";

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

interface DateGroup {
  key: string;
  label: string;
  events: CheckEvent[];
}

function groupByDate(events: CheckEvent[]): DateGroup[] {
  if (events.length === 0) return [];

  const buckets = new Map<string, CheckEvent[]>();
  for (const e of events) {
    const k = dateKey(e.createdAt);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(e);
  }

  const newest = new Date(events[0].createdAt);
  const oldest = new Date(events[events.length - 1].createdAt);
  const startDate = new Date(newest.getFullYear(), newest.getMonth(), newest.getDate());
  const endDate = new Date(oldest.getFullYear(), oldest.getMonth(), oldest.getDate());

  const groups: DateGroup[] = [];
  const cursor = new Date(startDate);
  while (cursor >= endDate) {
    const k = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    groups.push({
      key: k,
      label: formatDateLabel(k),
      events: buckets.get(k) ?? [],
    });
    cursor.setDate(cursor.getDate() - 1);
  }

  return groups;
}

function EventCard({ event, eventType }: { event: CheckEvent; eventType: EventType }) {
  const cfg = EVENT_TYPE_CONFIG[eventType];
  const showLogs = event.status === "failed" && event.logs;

  return (
    <Paper
      elevation={0}
      sx={{
        bgcolor: "#0d1117",
        border: 1,
        borderColor: "divider",
        p: 2,
        cursor: "pointer",
        transition: "border-color 0.15s",
        "&:hover": { borderColor: "text.secondary" },
      }}
      onClick={() => {
        window.location.href = `/app/events/${event.hashId}`;
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: showLogs ? 1.5 : 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          {cfg.icon === "check" && (
            <Box sx={{ flexShrink: 0 }}><CheckCircle size={18} color="#3fb950" /></Box>
          )}
          {cfg.icon === "check-muted" && (
            <Box sx={{ flexShrink: 0 }}><CheckCircle size={18} color="#848d97" /></Box>
          )}
          {cfg.icon === "warning" && (
            <Box sx={{ flexShrink: 0 }}><AlertTriangle size={18} color="#d29922" /></Box>
          )}
          {cfg.icon === "cancel" && (
            <Box sx={{ flexShrink: 0 }}><XCircle size={18} color="#f85149" /></Box>
          )}
          <Typography
            variant="body2"
            sx={{
              fontWeight: 600,
              color: "text.primary",
              textDecoration: "none",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              "&:hover": { textDecoration: "underline" },
            }}
            component="a"
            href={`/app/checks/${event.checkHashId}`}
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            {event.checkName}
          </Typography>
          <Chip
            label={cfg.label}
            color={cfg.color}
            size="small"
            variant="outlined"
            sx={{ flexShrink: 0 }}
          />
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexShrink: 0, ml: 2 }}>
          <Typography variant="body2" sx={{ color: "text.secondary", textTransform: "capitalize" }}>
            {event.checkEnvironment}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", fontFamily: "monospace", fontSize: 13 }}>
            {formatDuration(event.durationMs)}
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {timeAgo(event.createdAt)}
          </Typography>
        </Box>
      </Box>

      {showLogs && (
        <Box
          sx={{
            position: "relative",
            bgcolor: "#010409",
            borderRadius: 1,
            border: 1,
            borderColor: "divider",
            maxHeight: 180,
            overflow: "hidden",
          }}
        >
          <Typography
            variant="body2"
            component="pre"
            sx={{
              fontFamily: "monospace",
              fontSize: 11,
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
              wordBreak: "break-all",
              color: "text.secondary",
              m: 0,
              px: 1.5,
              py: 1,
            }}
          >
            {event.logs}
          </Typography>
          <Box
            sx={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: 48,
              background: "linear-gradient(transparent, #010409)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              pb: 0.5,
            }}
          >
            <Button
              size="small"
              href={`/app/events/${event.hashId}`}
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
              sx={{
                textTransform: "none",
                color: "text.secondary",
                fontSize: 11,
                fontWeight: 600,
                minHeight: 0,
                py: 0.25,
                px: 1.5,
                "&:hover": { color: "text.primary", bgcolor: "action.hover" },
              }}
            >
              Show more
            </Button>
          </Box>
        </Box>
      )}
    </Paper>
  );
}

function EventFilters({
  counts,
  filter,
  onFilterChange,
}: {
  counts: { total: number; failures: number; degradations: number; recoveries: number };
  filter: StatusFilter;
  onFilterChange: (f: StatusFilter) => void;
}) {
  return (
    <Box sx={{ display: "flex", gap: 1.5, mb: 2 }}>
      <Chip
        icon={<List size={16} />}
        label={`All ${counts.total}`}
        variant={filter === "all" ? "filled" : "outlined"}
        onClick={() => onFilterChange("all")}
        sx={{
          fontWeight: 600,
          ...(filter === "all" && { bgcolor: "action.selected" }),
        }}
      />
      <Chip
        icon={<AlertCircle size={16} />}
        label={`Failures ${counts.failures}`}
        color="error"
        variant={filter === "failures" ? "filled" : "outlined"}
        onClick={() => onFilterChange(filter === "failures" ? "all" : "failures")}
        sx={{ fontWeight: 600 }}
      />
      <Chip
        icon={<AlertTriangle size={16} />}
        label={`Degradations ${counts.degradations}`}
        color="warning"
        variant={filter === "degradations" ? "filled" : "outlined"}
        onClick={() => onFilterChange(filter === "degradations" ? "all" : "degradations")}
        sx={{ fontWeight: 600 }}
      />
      <Chip
        icon={<CircleCheck size={16} />}
        label={`Recoveries ${counts.recoveries}`}
        color="success"
        variant={filter === "recoveries" ? "filled" : "outlined"}
        onClick={() => onFilterChange(filter === "recoveries" ? "all" : "recoveries")}
        sx={{ fontWeight: 600 }}
      />
    </Box>
  );
}

function EventTimeline({
  dateGroups,
  eventTypes,
}: {
  dateGroups: DateGroup[];
  eventTypes: Map<number, EventType>;
}) {
  return (
    <Box>
      {dateGroups.map((group, groupIdx) => (
        <Box key={group.key} sx={{ display: "flex" }}>
          {/* Timeline line */}
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              width: 24,
              flexShrink: 0,
              mr: 2,
              transform: "translateX(35px)",
            }}
          >
            <Box
              sx={{
                width: "1px",
                height: "100%",
                bgcolor: groupIdx === 0 && groupIdx === dateGroups.length - 1
                  ? "transparent"
                  : "divider",
                ...(groupIdx === 0 && { mt: "12px" }),
                ...(groupIdx === dateGroups.length - 1 && { mb: "100%" }),
              }}
            />
          </Box>

          {/* Content column */}
          <Box sx={{ flex: 1, minWidth: 0, pb: 3 }}>
            {/* Date header */}
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                mb: 1.5,
                bgcolor: "background.default",
                px: 1.5,
                py: 0.5,
                borderRadius: 1,
                position: "relative",
                zIndex: 1,
                left: -12,
              }}
            >
              <Calendar size={14} color="#e6edf3" />
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, fontSize: 14, color: "text.primary", lineHeight: 1 }}
              >
                {group.label}
              </Typography>
            </Box>

            {/* Events or empty state */}
            {group.events.length > 0 ? (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 3, mt: 1.5, transform: "translateX(-35px)" }}>
                {group.events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    eventType={eventTypes.get(event.id) ?? "healthy"}
                  />
                ))}
              </Box>
            ) : (
              <Typography
                variant="body2"
                sx={{ color: "text.disabled", py: 0.5, mt: 1, fontSize: 13 }}
              >
                No events
              </Typography>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

function EmptyState() {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", py: 10 }}>
      <Box sx={{ mb: 2 }}>
        <List size={48} color="#848d97" />
      </Box>
      <Typography variant="h6" sx={{ fontWeight: 600, color: "text.secondary", mb: 1 }}>
        No events yet
      </Typography>
      <Typography variant="body2" sx={{ color: "text.disabled", mb: 3, textAlign: "center", maxWidth: 400 }}>
        Events track check failures, degradations, and recoveries across all your monitors. Run a check to see results here.
      </Typography>
    </Box>
  );
}

function NoFilterMatch() {
  return (
    <Typography variant="body2" sx={{ color: "text.disabled", mt: 1 }}>
      No events match the selected filter.
    </Typography>
  );
}

export default function EventsList() {
  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["events"],
    queryFn: ({ pageParam = 0 }) => listEvents({ limit: PAGE_SIZE, offset: pageParam }),
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      return allPages.reduce((sum, page) => sum + page.length, 0);
    },
    initialPageParam: 0,
  });

  const events = useMemo(() => data?.pages.flat() ?? [], [data]);

  const [filter, setFilter] = useState<StatusFilter>("all");

  // Compute event types from ALL events (before filtering),
  // so a recovery is correctly detected even if the preceding failure
  // would be hidden by the current filter.
  const eventTypes = useMemo(() => {
    if (events.length === 0) return new Map<number, EventType>();
    return computeEventTypes(events);
  }, [events]);

  // Exclude plain healthy events — only show failures, degradations, recoveries
  const noteworthyEvents = useMemo(() => {
    return events.filter((e) => eventTypes.get(e.id) !== "healthy");
  }, [events, eventTypes]);

  const counts = useMemo(() => {
    let failures = 0;
    let degradations = 0;
    let recoveries = 0;
    for (const e of noteworthyEvents) {
      const t = eventTypes.get(e.id);
      if (t === "failure") failures++;
      else if (t === "degradation") degradations++;
      else if (t === "recovery") recoveries++;
    }
    return { total: noteworthyEvents.length, failures, degradations, recoveries };
  }, [noteworthyEvents, eventTypes]);

  const filteredEvents = useMemo(() => {
    if (filter === "failures") return noteworthyEvents.filter((e) => eventTypes.get(e.id) === "failure");
    if (filter === "degradations") return noteworthyEvents.filter((e) => eventTypes.get(e.id) === "degradation");
    if (filter === "recoveries") return noteworthyEvents.filter((e) => eventTypes.get(e.id) === "recovery");
    return noteworthyEvents;
  }, [noteworthyEvents, filter, eventTypes]);

  const dateGroups = useMemo(() => groupByDate(filteredEvents), [filteredEvents]);

  // Infinite scroll: observe a sentinel element at the bottom
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const target = entries[0];
      if (target.isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage],
  );

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(handleObserver, {
      root: scrollContainerRef.current,
      rootMargin: "200px",
      threshold: 0,
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [handleObserver]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box ref={scrollContainerRef} sx={{ flex: 1, overflow: "auto", p: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
          Events
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          A log of every check run, failure, and recovery across all your monitors.
        </Typography>

        {noteworthyEvents.length > 0 && (
          <EventFilters counts={counts} filter={filter} onFilterChange={setFilter} />
        )}

        {!isLoading && events.length === 0 && <EmptyState />}

        {dateGroups.length > 0 && (
          <EventTimeline dateGroups={dateGroups} eventTypes={eventTypes} />
        )}

        {/* Scroll sentinel + loading spinner */}
        <Box ref={sentinelRef} sx={{ display: "flex", justifyContent: "center", py: 3 }}>
          {isFetchingNextPage && (
            <CircularProgress size={24} thickness={4} sx={{ color: "text.disabled" }} />
          )}
        </Box>

        {noteworthyEvents.length > 0 && filteredEvents.length === 0 && <NoFilterMatch />}
      </Box>
    </Box>
  );
}
