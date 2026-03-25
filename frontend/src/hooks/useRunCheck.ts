import { useState, useCallback, useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { runCheck, type JobStatus } from "../services/api";
import { websocketService, type PlaywrightTestReport } from "../services/websocket";

export function useRunCheck() {
  const [logs, setLogs] = useState("");
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [report, setReport] = useState<PlaywrightTestReport | null>(null);
  const subscribedRef = useRef(false);

  // Clean up WS subscription on unmount
  useEffect(() => {
    return () => {
      websocketService.unsubscribe();
    };
  }, []);

  const mutation = useMutation({
    mutationFn: runCheck,
    onSuccess: (data) => {
      setJobStatus("queued");
      setLogs("");
      setReport(null);
      subscribedRef.current = true;

      websocketService.subscribe(data.jobId, (msg) => {
        setJobStatus(msg.status);
        if (msg.logs) {
          setLogs(msg.error ? msg.logs + "\n" + msg.error : msg.logs);
        }
        if (msg.report) {
          setReport(msg.report);
        }
        if (msg.status === "healthy" || msg.status === "degraded" || msg.status === "failed") {
          subscribedRef.current = false;
        }
      });
    },
    onError: (err: Error) => {
      if (axios.isAxiosError(err) && err.response?.data?.syntaxErrors) {
        const syntaxErrors = err.response.data.syntaxErrors as Array<{
          line: number;
          column: number;
          message: string;
        }>;
        const formatted = syntaxErrors
          .map((e) => `  Line ${e.line}, Col ${e.column}: ${e.message}`)
          .join("\n");
        setLogs(`Syntax errors found:\n${formatted}`);
      } else {
        setLogs(`Error submitting check: ${err.message}`);
      }
      setJobStatus("failed");
    },
  });

  const submit = useCallback(
    (script: string, environment: string, checkHashId?: string) => {
      mutation.mutate({ script, environment, checkHashId });
    },
    [mutation],
  );

  const reset = useCallback(() => {
    websocketService.unsubscribe();
    subscribedRef.current = false;
    setJobStatus(null);
    setLogs("");
    setReport(null);
  }, []);

  return {
    submit,
    reset,
    logs,
    jobStatus,
    report,
    isSubmitting: mutation.isPending,
    isPolling: subscribedRef.current,
  };
}
