import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import SettingsIcon from "@mui/icons-material/Settings";
import KeyIcon from "@mui/icons-material/Key";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const SETTINGS_NAV = [
  {
    label: "General",
    icon: <SettingsIcon />,
    path: "/app/settings/general",
  },
  {
    label: "API Keys",
    icon: <KeyIcon />,
    path: "/app/settings/api-keys",
  },
];

export default function SettingsLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <Box sx={{ display: "flex", flex: 1, overflow: "hidden" }}>
      {/* Settings sidebar */}
      <Box
        sx={{
          width: 220,
          flexShrink: 0,
          borderRight: 1,
          borderColor: "divider",
          bgcolor: "#161b22",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Typography
          variant="overline"
          sx={{
            px: 2,
            pt: 2,
            pb: 1,
            display: "block",
            color: "text.disabled",
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 1,
          }}
        >
          Settings
        </Typography>
        <List sx={{ py: 0 }}>
          {SETTINGS_NAV.map((item) => {
            const active = location.pathname === item.path;
            return (
              <ListItemButton
                key={item.label}
                onClick={() => navigate(item.path)}
                selected={active}
                sx={{
                  mx: 1,
                  borderRadius: 1,
                  mb: 0.5,
                  "&.Mui-selected": {
                    bgcolor: "rgba(63,185,80,0.15)",
                    "&:hover": { bgcolor: "rgba(63,185,80,0.22)" },
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 36,
                    color: active ? "success.main" : "text.secondary",
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontWeight: 600,
                    fontSize: 14,
                    color: active ? "success.main" : "text.secondary",
                  }}
                />
              </ListItemButton>
            );
          })}
        </List>
      </Box>

      {/* Settings content */}
      <Box sx={{ flex: 1, overflow: "auto", p: 3 }}>
        <Outlet />
      </Box>
    </Box>
  );
}
