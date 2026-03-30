import { useState } from "react";
import Box from "@mui/material/Box";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Drawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Avatar from "@mui/material/Avatar";
import Divider from "@mui/material/Divider";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import ListAltIcon from "@mui/icons-material/ListAlt";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SettingsIcon from "@mui/icons-material/Settings";
import AddIcon from "@mui/icons-material/Add";
import LogoutIcon from "@mui/icons-material/Logout";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

function getInitials(email: string): string {
  const name = email.split("@")[0];
  const parts = name.split(/[._-]/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

const STORAGE_KEY = "shipr-sidebar-collapsed";
const EXPANDED_WIDTH = 220;
const COLLAPSED_WIDTH = 64;

const NAV_SECTIONS = [
  {
    section: "Detect",
    items: [
      {
        label: "Checks",
        icon: <FactCheckIcon />,
        path: "/app",
        isActive: (pathname: string) =>
          pathname === "/app" ||
          pathname.startsWith("/app/checks") ||
          pathname === "/app/playground",
      },
      {
        label: "Heartbeats",
        icon: <FavoriteBorderIcon />,
        path: "/app/heartbeats",
        isActive: (pathname: string) => pathname.startsWith("/app/heartbeats"),
      },
      {
        label: "Events",
        icon: <ListAltIcon />,
        path: "/app/events",
        isActive: (pathname: string) => pathname.startsWith("/app/events"),
      },
    ],
  },
  {
    section: "Communicate",
    items: [
      {
        label: "Alerts",
        icon: <NotificationsIcon />,
        path: "/app/alerts",
        isActive: (pathname: string) => pathname.startsWith("/app/alerts"),
      },
    ],
  },
  {
    section: "Configuration",
    items: [
      {
        label: "Environment Variables",
        icon: <SettingsIcon />,
        path: "/app/env-variables",
        isActive: (pathname: string) => pathname.startsWith("/app/env-variables"),
      },
    ],
  },
];

export default function Layout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");
  const [addMenuAnchor, setAddMenuAnchor] = useState<null | HTMLElement>(null);
  const [profileMenuAnchor, setProfileMenuAnchor] = useState<null | HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate("/auth/login");
  };

  const toggleCollapsed = () => {
    setCollapsed((v) => {
      const next = !v;
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  };
  const sidebarWidth = collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH;

  return (
    <Box sx={{ display: "flex", height: "100vh", bgcolor: "background.default" }}>
      {/* Sidebar */}
      <Drawer
        variant="permanent"
        sx={{
          width: sidebarWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: sidebarWidth,
            transition: "width 0.2s",
            bgcolor: "#161b22",
            borderRight: 1,
            borderColor: "divider",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        {/* Sidebar header */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            px: collapsed ? 0 : 2,
            py: 1.5,
            justifyContent: collapsed ? "center" : "flex-start",
            borderBottom: 1,
            borderColor: "divider",
            minHeight: 48,
          }}
        >
          <MonitorHeartIcon sx={{ color: "success.main" }} />
          {!collapsed && (
            <Typography
              variant="h6"
              sx={{ fontWeight: 700, fontSize: 16, letterSpacing: 0.5, whiteSpace: "nowrap" }}
            >
              Shipr
            </Typography>
          )}
        </Box>

        {/* Nav items */}
        <List sx={{ flex: 1, py: 1 }}>
          {NAV_SECTIONS.map(({ section, items }) => (
            <Box key={section} sx={{ mb: 1 }}>
              {!collapsed && (
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 2, py: 0.5 }}>
                  <Typography
                    variant="overline"
                    sx={{
                      display: "block",
                      color: "text.disabled",
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: 1,
                    }}
                  >
                    {section}
                  </Typography>
                  {section === "Detect" && (
                    <>
                      <IconButton
                        size="small"
                        onClick={(e) => setAddMenuAnchor(e.currentTarget)}
                        sx={{ color: "text.disabled", p: 0.25, border: 1, borderColor: "divider", borderRadius: 0.75, width: 22, height: 22, "&:hover": { color: "text.primary", borderColor: "text.secondary" } }}
                      >
                        <AddIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                      <Menu
                        anchorEl={addMenuAnchor}
                        open={Boolean(addMenuAnchor)}
                        onClose={() => setAddMenuAnchor(null)}
                        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                        transformOrigin={{ vertical: "top", horizontal: "right" }}
                        slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", minWidth: 160 } } }}
                      >
                        <MenuItem
                          onClick={() => { setAddMenuAnchor(null); navigate("/app/playground"); }}
                          sx={{ fontSize: 13, gap: 1.5 }}
                        >
                          <FactCheckIcon sx={{ fontSize: 18, color: "text.secondary" }} />
                          New Check
                        </MenuItem>
                        <MenuItem
                          onClick={() => { setAddMenuAnchor(null); navigate("/app/heartbeats/new"); }}
                          sx={{ fontSize: 13, gap: 1.5 }}
                        >
                          <FavoriteBorderIcon sx={{ fontSize: 18, color: "text.secondary" }} />
                          New Heartbeat
                        </MenuItem>
                      </Menu>
                    </>
                  )}
                </Box>
              )}
              {items.map((item) => {
                const active = item.isActive(location.pathname);
                const button = (
                  <ListItemButton
                    key={item.label}
                    onClick={() => navigate(item.path)}
                    selected={active}
                    sx={{
                      mx: 1,
                      borderRadius: 1,
                      mb: 0.5,
                      px: collapsed ? 0 : 2,
                      justifyContent: collapsed ? "center" : "flex-start",
                      "&.Mui-selected": {
                        bgcolor: "rgba(63,185,80,0.15)",
                        "&:hover": { bgcolor: "rgba(63,185,80,0.22)" },
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: collapsed ? 0 : 36,
                        color: active ? "success.main" : "text.secondary",
                        justifyContent: "center",
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>
                    {!collapsed && (
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{
                          fontWeight: 600,
                          fontSize: 14,
                          color: active ? "success.main" : "text.secondary",
                        }}
                      />
                    )}
                  </ListItemButton>
                );

                return collapsed ? (
                  <Tooltip key={item.label} title={item.label} placement="right">
                    {button}
                  </Tooltip>
                ) : (
                  button
                );
              })}
            </Box>
          ))}
        </List>

        {/* Collapse toggle */}
        <Box sx={{ borderTop: 1, borderColor: "divider", p: 1, display: "flex", justifyContent: "center" }}>
          <IconButton
            size="small"
            onClick={toggleCollapsed}
            sx={{ color: "text.secondary", "&:hover": { color: "text.primary" } }}
          >
            {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
          </IconButton>
        </Box>
      </Drawer>

      {/* Right side: top bar + content */}
      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {/* Top bar */}
        <AppBar
          position="static"
          elevation={0}
          sx={{ bgcolor: "#161b22", borderBottom: 1, borderColor: "divider" }}
        >
          <Toolbar variant="dense">
            <Box sx={{ flex: 1 }} />
            {user && (
              <>
                <IconButton
                  size="small"
                  onClick={(e) => setProfileMenuAnchor(e.currentTarget)}
                  sx={{ p: 0 }}
                >
                  <Avatar
                    src={user.avatarUrl || undefined}
                    imgProps={{ referrerPolicy: "no-referrer" }}
                    sx={{ width: 28, height: 28, fontSize: 12, bgcolor: "success.main" }}
                  >
                    {!user.avatarUrl && getInitials(user.email)}
                  </Avatar>
                </IconButton>
                <Menu
                  anchorEl={profileMenuAnchor}
                  open={Boolean(profileMenuAnchor)}
                  onClose={() => setProfileMenuAnchor(null)}
                  anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                  transformOrigin={{ vertical: "top", horizontal: "right" }}
                  slotProps={{ paper: { sx: { bgcolor: "#161b22", border: 1, borderColor: "divider", minWidth: 200, mt: 0.5 } } }}
                >
                  <MenuItem
                    onClick={() => { setProfileMenuAnchor(null); navigate("/app/settings"); }}
                    sx={{ flexDirection: "column", alignItems: "flex-start", py: 1 }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {user.email}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      User settings
                    </Typography>
                  </MenuItem>
                  <Divider />
                  <MenuItem
                    onClick={() => { setProfileMenuAnchor(null); handleLogout(); }}
                    sx={{ gap: 1.5, fontSize: 14 }}
                  >
                    <LogoutIcon sx={{ fontSize: 18, color: "text.secondary" }} />
                    Log out
                  </MenuItem>
                </Menu>
              </>
            )}
          </Toolbar>
        </AppBar>

        {/* Page content */}
        <Box sx={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
