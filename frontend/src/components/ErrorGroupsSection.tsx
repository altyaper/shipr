import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import LinearProgress from "@mui/material/LinearProgress";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getTestErrorGroupsList,
  archiveTestErrorGroup,
  deleteTestErrorGroup,
  type TestErrorGroupRecord,
  type ErrorCategory,
} from "../services/api";
import { timeAgo } from "../utils/dateUtils";
import { stripAnsi } from "../utils/stripAnsi";

function truncate(text: string, maxLen: number): string {
  const stripped = stripAnsi(text);
  const firstLine = stripped.split("\n")[0];
  if (firstLine.length <= maxLen) return firstLine;
  return firstLine.slice(0, maxLen) + "\u2026";
}

const CATEGORY_CONFIG: Record<ErrorCategory, { label: string; color: string; bgcolor: string; tooltip: string }> = {
  locator:   { label: "Locator",   color: "#d29922", bgcolor: "rgba(210, 153, 34, 0.15)", tooltip: "Wrong or stale element selector" },
  assertion: { label: "Assertion", color: "#f85149", bgcolor: "rgba(248, 81, 73, 0.15)",  tooltip: "Failed test assertion (expect)" },
  syntax:    { label: "Syntax",    color: "#bc8cff", bgcolor: "rgba(188, 140, 255, 0.15)", tooltip: "JavaScript runtime error (TypeError, ReferenceError, etc.)" },
  timeout:   { label: "Timeout",   color: "#79c0ff", bgcolor: "rgba(121, 192, 255, 0.15)", tooltip: "Operation exceeded time limit" },
  other:     { label: "Other",     color: "#848d97", bgcolor: "rgba(132, 141, 151, 0.12)", tooltip: "Uncategorised error" },
};

interface ErrorGroupsSectionProps {
  checkHashId: string;
  onSelectGroup?: (group: TestErrorGroupRecord) => void;
}

export default function ErrorGroupsSection({ checkHashId, onSelectGroup }: ErrorGroupsSectionProps) {
  const queryClient = useQueryClient();

  const { data: groups, isLoading } = useQuery({
    queryKey: ["testErrorGroups", checkHashId],
    queryFn: () => getTestErrorGroupsList(checkHashId),
    enabled: !!checkHashId,
  });

  const archiveMutation = useMutation({
    mutationFn: (groupHashId: string) => archiveTestErrorGroup(checkHashId, groupHashId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["testErrorGroups", checkHashId] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (groupHashId: string) => deleteTestErrorGroup(checkHashId, groupHashId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["testErrorGroups", checkHashId] }),
  });

  const rows = groups ?? [];

  return (
    <Paper
      elevation={0}
      sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider", p: 2.5 }}
    >
      <Box sx={{ mb: 2, display: "flex", alignItems: "center", gap: 1 }}>
        <ErrorOutlineIcon sx={{ fontSize: 18, color: "error.main" }} />
        <Typography variant="body1" sx={{ fontWeight: 600 }}>
          Error Groups
        </Typography>
        {rows.length > 0 && (
          <Chip
            label={rows.length}
            size="small"
            sx={{
              height: 20,
              fontSize: 11,
              fontWeight: 600,
              bgcolor: "rgba(248, 81, 73, 0.15)",
              color: "error.main",
              borderRadius: 0.5,
            }}
          />
        )}
      </Box>

      {isLoading && <LinearProgress color="error" sx={{ mb: 1 }} />}

      {!isLoading && rows.length === 0 && (
        <Typography variant="body2" sx={{ color: "text.disabled", py: 4, textAlign: "center" }}>
          No errors recorded.
        </Typography>
      )}

      {!isLoading && rows.length > 0 && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ color: "text.secondary", fontSize: 12, fontWeight: 600, borderColor: "divider" }}>
                  Message
                </TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 12, fontWeight: 600, borderColor: "divider" }}>
                  Category
                </TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 12, fontWeight: 600, borderColor: "divider", whiteSpace: "nowrap" }}>
                  First seen
                </TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 12, fontWeight: 600, borderColor: "divider", whiteSpace: "nowrap" }}>
                  Last seen
                </TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 12, fontWeight: 600, borderColor: "divider" }}>
                  Events
                </TableCell>
                <TableCell sx={{ color: "text.secondary", fontSize: 12, fontWeight: 600, borderColor: "divider" }} align="right">
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <ErrorGroupRow
                  key={row.hashId}
                  row={row}
                  onArchive={() => archiveMutation.mutate(row.hashId)}
                  onDelete={() => deleteMutation.mutate(row.hashId)}
                  onClick={() => onSelectGroup?.(row)}
                />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Paper>
  );
}

function ErrorGroupRow({
  row,
  onArchive,
  onDelete,
  onClick,
}: {
  row: TestErrorGroupRecord;
  onArchive: () => void;
  onDelete: () => void;
  onClick: () => void;
}) {
  const cat = CATEGORY_CONFIG[row.errorCategory] ?? CATEGORY_CONFIG.other;

  return (
    <TableRow
      onClick={onClick}
      sx={{ "&:last-child td": { borderBottom: 0 }, cursor: "pointer", "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}
    >
      <TableCell
        sx={{
          maxWidth: 400,
          fontFamily: '"Fira Code", "Cascadia Code", "Consolas", monospace',
          fontSize: 12,
          color: "error.light",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          borderColor: "divider",
        }}
      >
        <Tooltip title={stripAnsi(row.message)} placement="bottom-start">
          <span>{truncate(row.message, 80)}</span>
        </Tooltip>
      </TableCell>
      <TableCell sx={{ borderColor: "divider" }}>
        <Tooltip title={cat.tooltip}>
          <Chip
            label={cat.label}
            size="small"
            sx={{
              height: 20,
              fontSize: 11,
              fontWeight: 600,
              bgcolor: cat.bgcolor,
              color: cat.color,
              borderRadius: 0.5,
            }}
          />
        </Tooltip>
      </TableCell>
      <TableCell sx={{ fontSize: 12, color: "text.secondary", borderColor: "divider", whiteSpace: "nowrap" }}>
        {timeAgo(row.firstSeen)}
      </TableCell>
      <TableCell sx={{ fontSize: 12, color: "text.secondary", borderColor: "divider", whiteSpace: "nowrap" }}>
        {timeAgo(row.lastSeen)}
      </TableCell>
      <TableCell sx={{ borderColor: "divider" }}>
        <Chip
          label={row.eventCount}
          size="small"
          sx={{
            height: 20,
            fontSize: 11,
            fontWeight: 600,
            bgcolor: "rgba(248, 81, 73, 0.15)",
            color: "error.main",
            borderRadius: 0.5,
          }}
        />
      </TableCell>
      <TableCell align="right" sx={{ borderColor: "divider", whiteSpace: "nowrap" }}>
        <Tooltip title="Archive">
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); onArchive(); }} sx={{ color: "text.secondary" }}>
            <ArchiveOutlinedIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Delete">
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); onDelete(); }} sx={{ color: "text.secondary" }}>
            <DeleteOutlineIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      </TableCell>
    </TableRow>
  );
}
