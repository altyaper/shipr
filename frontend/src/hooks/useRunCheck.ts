import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { runCheck, getJobStatus, type JobResult, type JobStatus } from "../services/api";

export function useRunCheck() {
  const [jobId, setJobId] = useState<string | null>(null);
  const [logs, setLogs] = useState("");
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: runCheck,
    onSuccess: (data) => {
      setJobId(data.jobId);
      setJobStatus("queued");
      setLogs("");
    },
    onError: (err: Error) => {
      setLogs(`Error submitting check: ${err.message}`);
      setJobStatus("failed");
    },
  });

  useQuery<JobResult>({
    queryKey: ["job", jobId],
    queryFn: () => getJobStatus(jobId!),
    enabled: !!jobId && jobStatus !== "completed" && jobStatus !== "failed",
    refetchInterval: 2000,
    refetchIntervalInBackground: true,
    select: (data) => {
      if (data.status !== jobStatus) {
        setJobStatus(data.status);
      }
      if (data.logs) {
        setLogs(data.logs);
      }
      if (data.error) {
        setLogs((prev) => prev + "\n" + data.error);
      }
      if (data.status === "completed" || data.status === "failed") {
        setJobId(null);
        queryClient.removeQueries({ queryKey: ["job", jobId] });
      }
      return data;
    },
  });

  const submit = useCallback(
    (script: string, environment: string) => {
      mutation.mutate({ script, environment });
    },
    [mutation],
  );

  const reset = useCallback(() => {
    setJobId(null);
    setJobStatus(null);
    setLogs("");
  }, []);

  return {
    submit,
    reset,
    logs,
    jobStatus,
    isSubmitting: mutation.isPending,
    isPolling: !!jobId && jobStatus !== "completed" && jobStatus !== "failed",
  };
}
