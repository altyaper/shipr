import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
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
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import LinearProgress from "@mui/material/LinearProgress";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import InputBase from "@mui/material/InputBase";
import AddIcon from "@mui/icons-material/Add";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { listHeartbeats, deleteHeartbeat, type Heartbeat, type HeartbeatStatus } from "../services/api";
import { timeAgo } from "../utils/dateUtils";

type StatusFilter = "all" | HeartbeatStatus;

const STATUS_COLORS: Record<HeartbeatStatus, string> = {
  new: "#848d97",
  up: "#3fb950",
  late: "#d29922",
  down: "#f85149",
};

const STATUS_LABELS: Record<HeartbeatStatus, string> = {
  new: "New",
  up: "Up",
  late: "Late",
  down: "Down",
};

function formatPeriod(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

export default function HeartbeatsList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: heartbeats, isLoading } = useQuery({
    queryKey: ["heartbeats"],
    queryFn: listHeartbeats,
  });

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [nameFilter, setNameFilter] = useState("");
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuHeartbeatId, setMenuHeartbeatId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Heartbeat | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (hashId: string) => deleteHeartbeat(hashId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["heartbeats"] });
      setDeleteTarget(null);
    },
  });

  const counts = useMemo(() => {
    if (!heartbeats) return { total: 0, new: 0, up: 0, late: 0, down: 0 };
    const c = { total: heartbeats.length, new: 0, up: 0, late: 0, down: 0 };
    for (const hb of heartbeats) {
      if (hb.status in c) c[hb.status as keyof Omit<typeof c, "total">]++;
    }
    return c;
  }, [heartbeats]);

  const filteredHeartbeats = useMemo(() => {
    if (!heartbeats) return [];
    const nameLower = nameFilter.toLowerCase();
    return heartbeats.filter((hb) => {
      if (filter !== "all" && hb.status !== filter) return false;
      if (nameLower && !hb.name.toLowerCase().includes(nameLower)) return false;
      return true;
    });
  }, [heartbeats, filter, nameFilter]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", bgcolor: "background.default" }}>
      {isLoading && <LinearProgress color="success" />}

      <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Heartbeats
          </Typography>
          <Button
            variant="contained"
            color="success"
            size="small"
            startIcon={<AddIcon />}
            onClick={() => navigate("/heartbeats/new")}
            sx={{ textTransform: "none", fontWeight: 600 }}
          >
            New Heartbeat
          </Button>
        </Box>

        {heartbeats && heartbeats.length > 0 && (
          <Box sx={{ display: "flex", gap: 1.5, mb: 2, alignItems: "center" }}>
            <InputBase
              placeholder="Filter by name\u2026"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              sx={{
                width: 200,
                bgcolor: "#010409",
                borderRadius: 1,
                px: 1.5,
                py: 0.25,
                fontSize: 13,
                color: "text.primary",
                border: 1,
                borderColor: "divider",
              }}
            />
            <Chip
              icon={<FormatListBulletedIcon />}
              label={`All ${counts.total}`}
              variant={filter === "all" ? "filled" : "outlined"}
              onClick={() => setFilter("all")}
              sx={{ fontWeight: 600, ...(filter === "all" && { bgcolor: "action.selected" }) }}
            />
            <Chip
              icon={<FiberManualRecordIcon sx={{ fontSize: 12, color: STATUS_COLORS.up }} />}
              label={`Up ${counts.up}`}
              color="success"
              variant={filter === "up" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "up" ? "all" : "up")}
              sx={{ fontWeight: 600 }}
            />
            <Chip
              icon={<FiberManualRecordIcon sx={{ fontSize: 12, color: STATUS_COLORS.late }} />}
              label={`Late ${counts.late}`}
              color="warning"
              variant={filter === "late" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "late" ? "all" : "late")}
              sx={{ fontWeight: 600 }}
            />
            <Chip
              icon={<FiberManualRecordIcon sx={{ fontSize: 12, color: STATUS_COLORS.down }} />}
              label={`Down ${counts.down}`}
              color="error"
              variant={filter === "down" ? "filled" : "outlined"}
              onClick={() => setFilter(filter === "down" ? "all" : "down")}
              sx={{ fontWeight: 600 }}
            />
          </Box>
        )}

        {heartbeats && heartbeats.length === 0 && (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", py: 10 }}>
            <FavoriteBorderIcon sx={{ fontSize: 48, color: "text.disabled", mb: 2 }} />
            <Typography variant="h6" sx={{ fontWeight: 600, color: "text.secondary", mb: 1 }}>
              No heartbeats yet
            </Typography>
            <Typography variant="body2" sx={{ color: "text.disabled", mb: 3, textAlign: "center", maxWidth: 400 }}>
              Heartbeats monitor cron jobs, scheduled tasks, and other periodic processes. Create one and use the ping URL to report success.
            </Typography>
            <Button
              variant="contained"
              color="success"
              startIcon={<AddIcon />}
              onClick={() => navigate("/heartbeats/new")}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              New Heartbeat
            </Button>
          </Box>
        )}

        {filteredHeartbeats.length > 0 && (
          <TableContainer component={Paper} elevation={0} sx={{ bgcolor: "#0d1117", border: 1, borderColor: "divider" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Period</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Grace</TableCell>
                  <TableCell sx={{ fontWeight: 600, color: "text.secondary" }}>Last Ping</TableCell>
                  <TableCell sx={{ width: 48 }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredHeartbeats.map((hb) => (
                  <TableRow
                    key={hb.hashId}
                    hover
                    onClick={() => navigate(`/heartbeats/${hb.hashId}`)}
                    sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}
                  >
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        {hb.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={STATUS_LABELS[hb.status]}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: 12,
                          fontWeight: 600,
                          bgcolor: `${STATUS_COLORS[hb.status]}22`,
                          color: STATUS_COLORS[hb.status],
                          borderRadius: 0.5,
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 13, color: "text.secondary" }}>
                        {formatPeriod(hb.periodSeconds)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: "monospace", fontSize: 13, color: "text.secondary" }}>
                        {formatPeriod(hb.graceSeconds)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: "text.secondary", fontSize: 13 }}>
                        {hb.lastPingAt ? timeAgo(hb.lastPingAt) : "\u2014"}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ px: 0.5 }}>
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuAnchor(e.currentTarget);
                          setMenuHeartbeatId(hb.hashId);
                        }}
                        sx={{ color: "text.secondary", "&:hover": { color: "text.primary" } }}
                      >
                        <MoreVertIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={() => { setMenuAnchor(null); setMenuHeartbeatId(null); }}
          slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", minWidth: 180 } } }}
        >
          <MenuItem onClick={() => {
            const id = menuHeartbeatId;
            setMenuAnchor(null);
            setMenuHeartbeatId(null);
            if (id) navigate(`/heartbeats/${id}/edit`);
          }}>
            <ListItemIcon><EditIcon fontSize="small" sx={{ color: "text.secondary" }} /></ListItemIcon>
            <ListItemText>Edit</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => {
            const target = heartbeats?.find((hb) => hb.hashId === menuHeartbeatId) ?? null;
            setMenuAnchor(null);
            setMenuHeartbeatId(null);
            setDeleteTarget(target);
          }}>
            <ListItemIcon><DeleteIcon fontSize="small" sx={{ color: "error.main" }} /></ListItemIcon>
            <ListItemText sx={{ color: "error.main" }}>Delete</ListItemText>
          </MenuItem>
        </Menu>

        <Dialog
          open={Boolean(deleteTarget)}
          onClose={() => { if (!deleteMutation.isPending) setDeleteTarget(null); }}
          slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", minWidth: 360 } } }}
        >
          <DialogTitle sx={{ fontWeight: 700, fontSize: 16 }}>Delete heartbeat</DialogTitle>
          <DialogContent>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? All associated ping history and state changes will be permanently removed.
            </Typography>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
              sx={{ textTransform: "none", color: "text.secondary" }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              color="error"
              onClick={() => { if (deleteTarget) deleteMutation.mutate(deleteTarget.hashId); }}
              disabled={deleteMutation.isPending}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              {deleteMutation.isPending ? "Deleting\u2026" : "Delete"}
            </Button>
          </DialogActions>
        </Dialog>

        {heartbeats && heartbeats.length > 0 && filteredHeartbeats.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.disabled", mt: 1 }}>
            No heartbeats match the selected filter.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
