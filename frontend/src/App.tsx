import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, createTheme, CssBaseline } from "@mui/material";
import Playground from "./pages/Playground";
import ChecksList from "./pages/ChecksList";
import EventsList from "./pages/EventsList";
import EventDetail from "./pages/EventDetail";

const darkTheme = createTheme({
  palette: {
    mode: "dark",
    background: {
      default: "#010409",
      paper: "#0d1117",
    },
    divider: "#30363d",
    success: {
      main: "#3fb950",
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
  },
  shape: {
    borderRadius: 6,
  },
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  const path = window.location.pathname;
  if (path === "/playground" || path.startsWith("/checks/")) return <Playground />;
  if (path.startsWith("/events/")) return <EventDetail />;
  if (path === "/events") return <EventsList />;
  return <ChecksList />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={darkTheme}>
        <CssBaseline />
        <Router />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
