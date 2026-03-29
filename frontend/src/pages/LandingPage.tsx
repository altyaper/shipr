import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Divider from "@mui/material/Divider";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import BoltIcon from "@mui/icons-material/Bolt";
import CodeIcon from "@mui/icons-material/Code";
import PublicIcon from "@mui/icons-material/Public";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import FavoriteIcon from "@mui/icons-material/Favorite";
import TerminalIcon from "@mui/icons-material/Terminal";
import VisibilityIcon from "@mui/icons-material/Visibility";
import SpeedIcon from "@mui/icons-material/Speed";
import ShieldIcon from "@mui/icons-material/Shield";
import WebhookIcon from "@mui/icons-material/Webhook";
import EventNoteIcon from "@mui/icons-material/EventNote";

// ── Placeholder component for images ──────────────────────────────────
function ImagePlaceholder({
  label,
  height = 280,
  sx,
}: {
  label: string;
  height?: number;
  sx?: object;
}) {
  return (
    <Box
      sx={{
        height,
        borderRadius: 2,
        border: "1px dashed",
        borderColor: "divider",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "rgba(255,255,255,0.02)",
        ...sx,
      }}
    >
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Box>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────
function Section({
  children,
  sx,
}: {
  children: React.ReactNode;
  sx?: object;
}) {
  return (
    <Box component="section" py={{ xs: 8, md: 12 }} sx={sx}>
      <Container maxWidth="lg">{children}</Container>
    </Box>
  );
}

// ── Stat pill ─────────────────────────────────────────────────────────
function Stat({ value, label }: { value: string; label: string }) {
  return (
    <Box textAlign="center">
      <Typography
        variant="h3"
        fontWeight={800}
        sx={{
          background: "linear-gradient(135deg, #3fb950 0%, #58a6ff 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}
      >
        {value}
      </Typography>
      <Typography variant="body2" color="text.secondary" mt={0.5}>
        {label}
      </Typography>
    </Box>
  );
}

// ── Feature card ──────────────────────────────────────────────────────
function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 3,
        height: "100%",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
        transition: "border-color 0.2s",
        "&:hover": { borderColor: "success.main" },
      }}
    >
      <Box sx={{ color: "success.main", mb: 2 }}>{icon}</Box>
      <Typography variant="h6" fontWeight={600} mb={1}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" lineHeight={1.7}>
        {description}
      </Typography>
    </Paper>
  );
}

// ══════════════════════════════════════════════════════════════════════
// Landing page
// ══════════════════════════════════════════════════════════════════════
export default function LandingPage() {
  return (
    <Box sx={{ bgcolor: "background.default", minHeight: "100vh" }}>
      {/* ── Navbar ─────────────────────────────────────────────────── */}
      <Box
        component="nav"
        sx={{
          position: "sticky",
          top: 0,
          zIndex: 1100,
          backdropFilter: "blur(12px)",
          bgcolor: "rgba(1,4,9,0.8)",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Container
          maxWidth="lg"
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            py: 1.5,
          }}
        >
          <Typography variant="h6" fontWeight={800} letterSpacing={-0.5}>
            Shipr
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button
              component={RouterLink}
              to="/auth/login"
              size="small"
              sx={{ color: "text.secondary" }}
            >
              Log in
            </Button>
            <Button
              component={RouterLink}
              to="/auth/signup"
              variant="contained"
              size="small"
              color="success"
            >
              Start Free
            </Button>
          </Stack>
        </Container>
      </Box>

      {/* ── Hero ───────────────────────────────────────────────────── */}
      <Section sx={{ pt: { xs: 10, md: 16 }, pb: { xs: 6, md: 8 } }}>
        <Stack alignItems="center" textAlign="center" spacing={3}>
          <Typography
            variant="h1"
            fontWeight={800}
            sx={{
              fontSize: { xs: "2.4rem", md: "3.8rem" },
              lineHeight: 1.15,
              maxWidth: 800,
              letterSpacing: "-0.02em",
            }}
          >
            Ship fast.{" "}
            <Box
              component="span"
              sx={{
                background:
                  "linear-gradient(135deg, #3fb950 0%, #58a6ff 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Stay confident.
            </Box>
          </Typography>
          <Typography
            variant="h6"
            color="text.secondary"
            fontWeight={400}
            sx={{ maxWidth: 600, lineHeight: 1.7 }}
          >
            Shipr gives your team Playwright-powered synthetic monitoring,
            heartbeat tracking, and smart alerts — so you catch problems
            before your users do.
          </Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} pt={2}>
            <Button
              component={RouterLink}
              to="/auth/signup"
              variant="contained"
              color="success"
              size="large"
              sx={{ px: 4, fontWeight: 600 }}
            >
              Get Started — Free
            </Button>
            <Button
              variant="outlined"
              size="large"
              sx={{
                px: 4,
                borderColor: "divider",
                color: "text.secondary",
                "&:hover": { borderColor: "success.main" },
              }}
              onClick={() =>
                document
                  .getElementById("features")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              See How It Works
            </Button>
          </Stack>
        </Stack>

        {/* Hero image placeholder */}
        <Box mt={8}>
          <ImagePlaceholder
            label="Dashboard Screenshot"
            height={400}
            sx={{
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 3,
              boxShadow: "0 0 80px rgba(63,185,80,0.08)",
            }}
          />
        </Box>
      </Section>

      {/* ── Stats bar ──────────────────────────────────────────────── */}
      <Box sx={{ borderTop: "1px solid", borderBottom: "1px solid", borderColor: "divider" }}>
        <Container maxWidth="lg">
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-around"
            alignItems="center"
            spacing={4}
            py={5}
          >
            <Stat value="< 30s" label="From code to live check" />
            <Stat value="1 min" label="Fastest check interval" />
            <Stat value="24/7" label="Always-on monitoring" />
            <Stat value="100%" label="Playwright compatible" />
          </Stack>
        </Container>
      </Box>

      {/* ── Core pillars ───────────────────────────────────────────── */}
      <Section>
        <Stack alignItems="center" textAlign="center" spacing={2} mb={8}>
          <Typography
            variant="h3"
            fontWeight={800}
            sx={{ letterSpacing: "-0.02em" }}
          >
            Everything you need to keep your app alive
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            maxWidth={560}
            lineHeight={1.7}
          >
            Three layers of protection that work together — monitor user
            journeys, track service health, and get alerted instantly when
            things break.
          </Typography>
        </Stack>

        <Stack spacing={12} id="features">
          {/* Pillar 1 — Checks */}
          <Grid container spacing={6} alignItems="center">
            <Grid size={{ xs: 12, md: 6 }}>
              <Box
                sx={{
                  display: "inline-flex",
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  bgcolor: "rgba(63,185,80,0.1)",
                  color: "success.main",
                  mb: 2,
                }}
              >
                <Typography variant="caption" fontWeight={700} letterSpacing={1}>
                  CHECKS
                </Typography>
              </Box>
              <Typography variant="h4" fontWeight={700} mb={2}>
                Real browser tests, running on autopilot
              </Typography>
              <Typography
                variant="body1"
                color="text.secondary"
                lineHeight={1.8}
                mb={3}
              >
                Write Playwright scripts in a full TypeScript editor, then
                schedule them to run every minute. Shipr executes real
                Chromium sessions — clicking buttons, filling forms, and
                asserting results — just like a user would.
              </Typography>
              <Stack spacing={1.5}>
                {[
                  "Full Playwright API — no watered-down syntax",
                  "Built-in TypeScript editor with autocomplete",
                  "Screenshots & traces on every failure",
                  "Track performance degradation over time",
                ].map((item) => (
                  <Stack key={item} direction="row" spacing={1} alignItems="center">
                    <CheckCircleOutlineIcon
                      sx={{ color: "success.main", fontSize: 18 }}
                    />
                    <Typography variant="body2" color="text.secondary">
                      {item}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ImagePlaceholder label="Checks Editor Screenshot" height={340} />
            </Grid>
          </Grid>

          {/* Pillar 2 — Heartbeats */}
          <Grid container spacing={6} alignItems="center" direction="row-reverse">
            <Grid size={{ xs: 12, md: 6 }}>
              <Box
                sx={{
                  display: "inline-flex",
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  bgcolor: "rgba(88,166,255,0.1)",
                  color: "#58a6ff",
                  mb: 2,
                }}
              >
                <Typography variant="caption" fontWeight={700} letterSpacing={1}>
                  HEARTBEATS
                </Typography>
              </Box>
              <Typography variant="h4" fontWeight={700} mb={2}>
                Know instantly when a cron job goes silent
              </Typography>
              <Typography
                variant="body1"
                color="text.secondary"
                lineHeight={1.8}
                mb={3}
              >
                Create a heartbeat, get a unique URL, and ping it from your
                scheduled tasks. If a ping is late or missing, Shipr flips
                the status and fires your alerts — no polling required.
              </Typography>
              <Stack spacing={1.5}>
                {[
                  "Dead man's switch for any cron or background job",
                  "Configurable grace periods for late pings",
                  "Full ping history with timestamps",
                  "Status tracking: up · late · down",
                ].map((item) => (
                  <Stack key={item} direction="row" spacing={1} alignItems="center">
                    <CheckCircleOutlineIcon
                      sx={{ color: "#58a6ff", fontSize: 18 }}
                    />
                    <Typography variant="body2" color="text.secondary">
                      {item}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ImagePlaceholder label="Heartbeats Dashboard Screenshot" height={340} />
            </Grid>
          </Grid>

          {/* Pillar 3 — Alerts */}
          <Grid container spacing={6} alignItems="center">
            <Grid size={{ xs: 12, md: 6 }}>
              <Box
                sx={{
                  display: "inline-flex",
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  bgcolor: "rgba(210,153,34,0.1)",
                  color: "#d29922",
                  mb: 2,
                }}
              >
                <Typography variant="caption" fontWeight={700} letterSpacing={1}>
                  ALERTS
                </Typography>
              </Box>
              <Typography variant="h4" fontWeight={700} mb={2}>
                The right signal, to the right place, at the right time
              </Typography>
              <Typography
                variant="body1"
                color="text.secondary"
                lineHeight={1.8}
                mb={3}
              >
                Route failure notifications to email or webhooks. Configure
                escalation thresholds so you're not woken up by a single
                flaky test — only sustained failures trigger alerts.
              </Typography>
              <Stack spacing={1.5}>
                {[
                  "Email & webhook channels out of the box",
                  "Per-check or global alert policies",
                  "Consecutive-failure thresholds",
                  "Reminder intervals with max caps",
                ].map((item) => (
                  <Stack key={item} direction="row" spacing={1} alignItems="center">
                    <CheckCircleOutlineIcon
                      sx={{ color: "#d29922", fontSize: 18 }}
                    />
                    <Typography variant="body2" color="text.secondary">
                      {item}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <ImagePlaceholder label="Alert Configuration Screenshot" height={340} />
            </Grid>
          </Grid>
        </Stack>
      </Section>

      {/* ── Feature grid ───────────────────────────────────────────── */}
      <Section sx={{ bgcolor: "rgba(255,255,255,0.01)" }}>
        <Stack alignItems="center" textAlign="center" spacing={2} mb={6}>
          <Typography
            variant="h3"
            fontWeight={800}
            sx={{ letterSpacing: "-0.02em" }}
          >
            Built for developers who care about uptime
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            maxWidth={520}
            lineHeight={1.7}
          >
            Every feature is designed to fit naturally into the way modern
            engineering teams already work.
          </Typography>
        </Stack>

        <Grid container spacing={3}>
          {[
            {
              icon: <CodeIcon />,
              title: "Code-First Monitoring",
              description:
                "Define checks as Playwright scripts in TypeScript. Version them, review them, reuse them — your monitors are real code.",
            },
            {
              icon: <SpeedIcon />,
              title: "Performance Tracking",
              description:
                "Track load times, network errors, and console warnings across every run. Spot regressions before they snowball.",
            },
            {
              icon: <FavoriteIcon />,
              title: "Heartbeat Monitoring",
              description:
                "Simple HTTP pings for cron jobs, data pipelines, and background workers. If it stops calling, you'll know.",
            },
            {
              icon: <NotificationsActiveIcon />,
              title: "Smart Alerting",
              description:
                "Set failure thresholds and reminder intervals. Get notified via email or webhooks without alert fatigue.",
            },
            {
              icon: <TerminalIcon />,
              title: "Full TypeScript Editor",
              description:
                "Monaco-powered editor with Playwright type definitions, autocomplete, and syntax highlighting built in.",
            },
            {
              icon: <VisibilityIcon />,
              title: "Detailed Test Reports",
              description:
                "Every check run produces a full report with screenshots, step timings, and error traces you can share with your team.",
            },
            {
              icon: <ShieldIcon />,
              title: "Environment Variables",
              description:
                "Store secrets and config encrypted. Reference them in your scripts without hard-coding credentials.",
            },
            {
              icon: <WebhookIcon />,
              title: "Webhook Integrations",
              description:
                "Pipe failure events to Slack, PagerDuty, or any HTTP endpoint. Build custom workflows around your alerts.",
            },
            {
              icon: <EventNoteIcon />,
              title: "Unified Event Log",
              description:
                "All check failures and heartbeat incidents flow into a single timeline. Group errors, spot patterns, act fast.",
            },
          ].map((f) => (
            <Grid key={f.title} size={{ xs: 12, sm: 6, md: 4 }}>
              <FeatureCard {...f} />
            </Grid>
          ))}
        </Grid>
      </Section>

      {/* ── How it works ───────────────────────────────────────────── */}
      <Section>
        <Stack alignItems="center" textAlign="center" spacing={2} mb={8}>
          <Typography
            variant="h3"
            fontWeight={800}
            sx={{ letterSpacing: "-0.02em" }}
          >
            Up and running in three steps
          </Typography>
        </Stack>

        <Grid container spacing={4}>
          {[
            {
              step: "01",
              title: "Write a check",
              description:
                "Open the playground and write a Playwright script — or create a heartbeat endpoint in a few clicks.",
            },
            {
              step: "02",
              title: "Set your schedule",
              description:
                "Pick a check interval from every minute to once a day. Attach alert channels so the right people get notified.",
            },
            {
              step: "03",
              title: "Sit back and ship",
              description:
                "Shipr runs your checks around the clock. When something breaks, you'll know before your users do.",
            },
          ].map((s) => (
            <Grid key={s.step} size={{ xs: 12, md: 4 }}>
              <Box textAlign="center">
                <Typography
                  variant="h2"
                  fontWeight={900}
                  sx={{
                    background:
                      "linear-gradient(135deg, #3fb950 0%, #58a6ff 100%)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    mb: 2,
                  }}
                >
                  {s.step}
                </Typography>
                <Typography variant="h6" fontWeight={600} mb={1}>
                  {s.title}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  lineHeight={1.7}
                  maxWidth={320}
                  mx="auto"
                >
                  {s.description}
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Section>

      {/* ── CTA banner ─────────────────────────────────────────────── */}
      <Section>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 5, md: 8 },
            textAlign: "center",
            border: "1px solid",
            borderColor: "divider",
            background:
              "radial-gradient(ellipse at 50% 0%, rgba(63,185,80,0.08) 0%, transparent 70%)",
          }}
        >
          <Typography
            variant="h3"
            fontWeight={800}
            mb={2}
            sx={{ letterSpacing: "-0.02em" }}
          >
            Stop finding out from your users
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            maxWidth={480}
            mx="auto"
            mb={4}
            lineHeight={1.7}
          >
            Set up your first check in under a minute. No credit card, no
            sales call — just monitoring that works.
          </Typography>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            justifyContent="center"
          >
            <Button
              component={RouterLink}
              to="/auth/signup"
              variant="contained"
              color="success"
              size="large"
              sx={{ px: 5, fontWeight: 600 }}
            >
              Start Monitoring — Free
            </Button>
          </Stack>
        </Paper>
      </Section>

      {/* ── Footer ─────────────────────────────────────────────────── */}
      <Divider />
      <Box component="footer" py={4}>
        <Container maxWidth="lg">
          <Stack
            direction={{ xs: "column", sm: "row" }}
            justifyContent="space-between"
            alignItems="center"
            spacing={2}
          >
            <Typography variant="body2" color="text.secondary">
              © {new Date().getFullYear()} Shipr. All rights reserved.
            </Typography>
            <Stack direction="row" spacing={3}>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ cursor: "pointer", "&:hover": { color: "text.primary" } }}
              >
                Privacy
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ cursor: "pointer", "&:hover": { color: "text.primary" } }}
              >
                Terms
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ cursor: "pointer", "&:hover": { color: "text.primary" } }}
              >
                Docs
              </Typography>
            </Stack>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
