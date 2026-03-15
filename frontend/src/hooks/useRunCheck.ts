import { useState, useCallback, useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { runCheck, type JobStatus } from "../services/api";
import { websocketService } from "../services/websocket";

export function useRunCheck() {
  const [logs, setLogs] = useState("");
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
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
      subscribedRef.current = true;

      websocketService.subscribe(data.jobId, (msg) => {
        setJobStatus(msg.status);
        if (msg.logs) {
          setLogs(msg.error ? msg.logs + "\n" + msg.error : msg.logs);
        }
        if (msg.status === "completed" || msg.status === "failed") {
          subscribedRef.current = false;
        }
      });
    },
    onError: (err: Error) => {
      setLogs(`Error submitting check: ${err.message}`);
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
  }, []);

  return {
    submit,
    reset,
    logs,
    jobStatus,
    isSubmitting: mutation.isPending,
    isPolling: subscribedRef.current,
  };
}
