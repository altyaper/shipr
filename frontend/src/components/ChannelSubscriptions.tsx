import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import SearchIcon from "@mui/icons-material/Search";
import CircularProgress from "@mui/material/CircularProgress";
import {
  listChecks,
  updateCheckAlertChannels,
  bulkUpdateAlertChannel,
  type CheckSummary,
} from "../services/api";

interface ChannelSubscriptionsProps {
  channelHashId?: string;
  localSelectedIds?: string[];
  onLocalSelectionChange?: (ids: string[]) => void;
}

export default function ChannelSubscriptions({ channelHashId, localSelectedIds, onLocalSelectionChange }: ChannelSubscriptionsProps) {
  const isLocalMode = !channelHashId;
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("");

  const { data: checks, isLoading } = useQuery({
    queryKey: ["checks"],
    queryFn: listChecks,
  });

  const filtered = useMemo(() => {
    if (!checks) return [];
    if (!filter.trim()) return checks;
    const lower = filter.toLowerCase();
    return checks.filter(
      (c) =>
        c.name.toLowerCase().includes(lower) ||
        c.environment.toLowerCase().includes(lower),
    );
  }, [checks, filter]);

  const isSubscribed = (check: CheckSummary) =>
    isLocalMode
      ? localSelectedIds?.includes(check.hashId) ?? false
      : check.alertChannelIds.includes(channelHashId!);

  const subscribedCount = filtered.filter(isSubscribed).length;
  const allSelected = filtered.length > 0 && subscribedCount === filtered.length;
  const someSelected = subscribedCount > 0 && !allSelected;

  const toggleMutation = useMutation({
    mutationFn: ({
      checkHashId,
      alertChannelIds,
    }: {
      checkHashId: string;
      alertChannelIds: string[];
    }) => updateCheckAlertChannels(checkHashId, alertChannelIds),
    onMutate: async ({ checkHashId, alertChannelIds }) => {
      await queryClient.cancelQueries({ queryKey: ["checks"] });
      const previous = queryClient.getQueryData<CheckSummary[]>(["checks"]);
      queryClient.setQueryData<CheckSummary[]>(["checks"], (old) =>
        old?.map((c) =>
          c.hashId === checkHashId ? { ...c, alertChannelIds } : c,
        ),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["checks"], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["checks"] });
    },
  });

  const bulkMutation = useMutation({
    mutationFn: ({
      checkHashIds,
      action,
    }: {
      checkHashIds: string[];
      action: "add" | "remove";
    }) => bulkUpdateAlertChannel(checkHashIds, channelHashId, action),
    onMutate: async ({ checkHashIds, action }) => {
      await queryClient.cancelQueries({ queryKey: ["checks"] });
      const previous = queryClient.getQueryData<CheckSummary[]>(["checks"]);
      const targetSet = new Set(checkHashIds);
      queryClient.setQueryData<CheckSummary[]>(["checks"], (old) =>
        old?.map((c) => {
          if (!targetSet.has(c.hashId)) return c;
          if (action === "add") {
            return c.alertChannelIds.includes(channelHashId)
              ? c
              : { ...c, alertChannelIds: [...c.alertChannelIds, channelHashId] };
          }
          return {
            ...c,
            alertChannelIds: c.alertChannelIds.filter((id) => id !== channelHashId),
          };
        }),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["checks"], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["checks"] });
    },
  });

  const handleToggle = (check: CheckSummary) => {
    if (isLocalMode) {
      const selected = localSelectedIds ?? [];
      const next = selected.includes(check.hashId)
        ? selected.filter((id) => id !== check.hashId)
        : [...selected, check.hashId];
      onLocalSelectionChange?.(next);
      return;
    }
    const subscribed = check.alertChannelIds.includes(channelHashId!);
    const next = subscribed
      ? check.alertChannelIds.filter((id) => id !== channelHashId)
      : [...check.alertChannelIds, channelHashId!];
    toggleMutation.mutate({ checkHashId: check.hashId, alertChannelIds: next });
  };

  const handleSelectAll = () => {
    if (filtered.length === 0) return;
    if (isLocalMode) {
      const selected = localSelectedIds ?? [];
      const filteredIds = new Set(filtered.map((c) => c.hashId));
      const next = allSelected
        ? selected.filter((id) => !filteredIds.has(id))
        : [...new Set([...selected, ...filteredIds])];
      onLocalSelectionChange?.(next);
      return;
    }
    const action = allSelected ? "remove" : "add";
    const checkHashIds = filtered.map((c) => c.hashId);
    bulkMutation.mutate({ checkHashIds, action });
  };

  return (
    <Paper sx={{ bgcolor: "#0d1117", p: 3, mt: 3 }}>
      <Typography variant="subtitle2" sx={{ color: "text.secondary", mb: 2 }}>
        Subscriptions
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        Select which checks send alerts to this channel.
      </Typography>

      {isLoading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      )}

      {checks && checks.length === 0 && (
        <Typography variant="body2" sx={{ color: "text.secondary", py: 2 }}>
          No checks found. Create a check first to configure subscriptions.
        </Typography>
      )}

      {checks && checks.length > 0 && (
        <>
          <TextField
            size="small"
            fullWidth
            placeholder="Filter checks..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ fontSize: 18, color: "text.secondary" }} />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ mb: 1, "& .MuiInputBase-root": { bgcolor: "#161b22" } }}
          />

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              py: 0.5,
              borderBottom: 1,
              borderColor: "divider",
              mb: 0.5,
            }}
          >
            <Checkbox
              size="small"
              checked={allSelected}
              indeterminate={someSelected}
              onChange={handleSelectAll}
              sx={{ mr: 1 }}
            />
            <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
              {subscribedCount} of {filtered.length} selected
            </Typography>
          </Box>

          {filtered.map((check) => {
            const subscribed = isSubscribed(check);
            return (
              <Box
                key={check.hashId}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  py: 0.5,
                  "&:hover": { bgcolor: "rgba(255,255,255,0.03)" },
                  borderRadius: 1,
                }}
              >
                <Checkbox
                  size="small"
                  checked={subscribed}
                  onChange={() => handleToggle(check)}
                  sx={{ mr: 1 }}
                />
                <Typography variant="body2" sx={{ flex: 1 }}>
                  {check.name}
                </Typography>
                <Chip
                  label={check.environment}
                  size="small"
                  sx={{
                    fontSize: 11,
                    height: 20,
                    bgcolor: "rgba(255,255,255,0.08)",
                  }}
                />
              </Box>
            );
          })}

          {filtered.length === 0 && (
            <Typography variant="body2" sx={{ color: "text.secondary", py: 2, textAlign: "center" }}>
              No checks match your filter.
            </Typography>
          )}
        </>
      )}
    </Paper>
  );
}
