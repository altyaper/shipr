import { Fragment, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Dialog from "@mui/material/Dialog";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import SkipNextIcon from "@mui/icons-material/SkipNext";
import TimerOffIcon from "@mui/icons-material/TimerOff";
import PhotoIcon from "@mui/icons-material/Photo";
import type { PlaywrightTestReport, TestStep } from "../services/websocket";
import { stripAnsi } from "../utils/stripAnsi";
import { formatDuration } from "../utils/dateUtils";

interface TestReportProps {
  report: PlaywrightTestReport | null;
}

type TestStatus = "passed" | "failed" | "timedOut" | "skipped";

function statusIcon(status: TestStatus) {
  switch (status) {
    case "passed":
      return <CheckCircleIcon sx={{ fontSize: 18, color: "success.main" }} />;
    case "failed":
      return <CancelIcon sx={{ fontSize: 18, color: "error.main" }} />;
    case "timedOut":
      return <TimerOffIcon sx={{ fontSize: 18, color: "warning.main" }} />;
    case "skipped":
      return <SkipNextIcon sx={{ fontSize: 18, color: "text.disabled" }} />;
  }
}

function categorizeSteps(steps: TestStep[]): {
  before: TestStep[];
  test: TestStep[];
  after: TestStep[];
} {
  const before: TestStep[] = [];
  const test: TestStep[] = [];
  const after: TestStep[] = [];

  for (const step of steps) {
    if (step.category === "hook" && step.title.startsWith("Before")) {
      before.push(step);
    } else if (step.category === "hook" && step.title.startsWith("After")) {
      after.push(step);
    } else {
      test.push(step);
    }
  }

  return { before, test, after };
}

function StepTree({ steps, depth = 0 }: { steps: TestStep[]; depth?: number }) {
  return (
    <Box sx={{ pl: depth > 0 ? 2 : 0 }}>
      {steps.map((step, i) => {
        const hasFailed = !!step.error;
        return (
          <Fragment key={i}>
            <Box
              sx={{
                display: "flex",
                alignItems: "flex-start",
                gap: 1,
                py: 0.5,
                px: 1,
                borderRadius: 0.5,
                ...(hasFailed && {
                  bgcolor: "rgba(211, 47, 47, 0.08)",
                  borderLeft: "3px solid",
                  borderColor: "error.main",
                }),
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="body2"
                  sx={{
                    fontSize: 12,
                    color: hasFailed ? "error.light" : "text.secondary",
                    wordBreak: "break-word",
                  }}
                >
                  {step.title}
                </Typography>
                {step.error && (
                  <Box
                    sx={{
                      mt: 0.5,
                      p: 1,
                      bgcolor: "rgba(211, 47, 47, 0.12)",
                      borderRadius: 0.5,
                      fontFamily: '"Fira Code", "Cascadia Code", "Consolas", monospace',
                      fontSize: 11,
                      color: "error.light",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      maxHeight: 200,
                      overflow: "auto",
                    }}
                  >
                    {stripAnsi(step.error.message)}
                  </Box>
                )}
              </Box>
              <Typography
                variant="caption"
                sx={{ color: "text.disabled", whiteSpace: "nowrap", fontSize: 11, pt: 0.25 }}
              >
                {formatDuration(step.duration)}
              </Typography>
            </Box>
            {step.steps && step.steps.length > 0 && (
              <StepTree steps={step.steps} depth={depth + 1} />
            )}
          </Fragment>
        );
      })}
    </Box>
  );
}

function StepSection({ label, steps }: { label: string; steps: TestStep[] }) {
  if (steps.length === 0) return null;
  return (
    <Box sx={{ mb: 1.5 }}>
      <Typography
        variant="overline"
        sx={{ fontSize: 10, color: "text.disabled", px: 1, letterSpacing: 1 }}
      >
        {label}
      </Typography>
      <StepTree steps={steps} />
    </Box>
  );
}

export default function TestReport({ report }: TestReportProps) {
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  if (!report) {
    return (
      <Box sx={{ p: 3, textAlign: "center" }}>
        <Typography variant="body2" sx={{ color: "text.disabled" }}>
          No test report available. Run a check to see detailed test results.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ overflow: "auto", height: "100%" }}>
      {report.suites.map((suite, si) => (
        <Box key={si}>
          {suite.title && (
            <Typography
              variant="subtitle2"
              sx={{ px: 2, pt: 1.5, pb: 0.5, color: "text.secondary", fontSize: 12 }}
            >
              {suite.title}
            </Typography>
          )}
          {suite.specs.map((spec, spi) => (
            <Box key={spi}>
              {spec.tests.map((test, ti) => {
                const lastResult = test.results?.[test.results.length - 1];
                const steps = lastResult?.steps ?? [];
                const duration = lastResult?.duration ?? 0;
                const error = lastResult?.error;
                const hasFailed = test.status === "failed" || test.status === "timedOut";
                const { before, test: testSteps, after } = categorizeSteps(steps);
                const hasDetails = error || before.length > 0 || testSteps.length > 0 || after.length > 0;

                if (!hasDetails) {
                  return (
                    <Box
                      key={ti}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        minHeight: 40,
                        px: 2,
                        borderBottom: 1,
                        borderColor: "divider",
                      }}
                    >
                      {statusIcon(test.status)}
                      <Typography
                        variant="body2"
                        sx={{ flex: 1, fontSize: 13, color: "text.primary", wordBreak: "break-word" }}
                      >
                        {spec.title}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "text.disabled", whiteSpace: "nowrap" }}>
                        {formatDuration(duration)}
                      </Typography>
                    </Box>
                  );
                }

                return (
                  <Accordion
                    key={ti}
                    defaultExpanded={hasFailed}
                    disableGutters
                    elevation={0}
                    sx={{
                      bgcolor: "transparent",
                      "&:before": { display: "none" },
                      borderBottom: 1,
                      borderColor: "divider",
                    }}
                  >
                    <AccordionSummary
                      expandIcon={<ExpandMoreIcon sx={{ fontSize: 18, color: "text.disabled" }} />}
                      sx={{
                        minHeight: 40,
                        px: 2,
                        "& .MuiAccordionSummary-content": {
                          alignItems: "center",
                          gap: 1,
                          my: 0.5,
                        },
                      }}
                    >
                      {statusIcon(test.status)}
                      <Typography
                        variant="body2"
                        sx={{ flex: 1, fontSize: 13, color: "text.primary", wordBreak: "break-word" }}
                      >
                        {spec.title}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "text.disabled", whiteSpace: "nowrap" }}>
                        {formatDuration(duration)}
                      </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{ px: 2, pt: 0, pb: 1.5 }}>
                      {error && (
                        <Box
                          sx={{
                            mb: 1.5,
                            p: 1.5,
                            bgcolor: "rgba(211, 47, 47, 0.12)",
                            border: 1,
                            borderColor: "error.dark",
                            borderRadius: 1,
                            fontFamily: '"Fira Code", "Cascadia Code", "Consolas", monospace',
                            fontSize: 11,
                            color: "error.light",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            maxHeight: 300,
                            overflow: "auto",
                          }}
                        >
                          {stripAnsi(error.message)}
                        </Box>
                      )}
                      <StepSection label="Before Hooks" steps={before} />
                      <StepSection label="Test Steps" steps={testSteps} />
                      <StepSection label="After Hooks" steps={after} />
                    </AccordionDetails>
                  </Accordion>
                );
              })}
            </Box>
          ))}
        </Box>
      ))}

      {/* Screenshots */}
      {report.screenshots?.length > 0 && (
        <Box sx={{ px: 2, pt: 2, pb: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
            <PhotoIcon sx={{ fontSize: 16, color: "text.disabled" }} />
            <Typography
              variant="overline"
              sx={{ fontSize: 10, color: "text.disabled", letterSpacing: 1 }}
            >
              Screenshots ({report.screenshots.length})
            </Typography>
          </Box>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {report.screenshots.map((s, i) => (
              <Box
                key={i}
                onClick={() => setPreviewSrc(s.body)}
                sx={{
                  width: 96,
                  cursor: "pointer",
                  borderRadius: 1,
                  overflow: "hidden",
                  border: 1,
                  borderColor: "divider",
                  transition: "border-color 0.15s",
                  "&:hover": { borderColor: "success.main" },
                }}
              >
                <Box
                  component="img"
                  src={s.body}
                  alt={s.name}
                  sx={{ width: "100%", display: "block" }}
                />
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    px: 0.5,
                    py: 0.25,
                    fontSize: 9,
                    color: "text.disabled",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {s.name}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Full-size preview dialog */}
      <Dialog
        open={previewSrc !== null}
        onClose={() => setPreviewSrc(null)}
        maxWidth={false}
      >
        {previewSrc && (
          <Box
            component="img"
            src={previewSrc}
            alt="Screenshot preview"
            sx={{ display: "block", maxWidth: "90vw", maxHeight: "90vh" }}
          />
        )}
      </Dialog>
    </Box>
  );
}
