import { useState, useCallback, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { runCheck, getJobStatus, type JobResult, type JobStatus } from "../services/api";

export function useRunCheck() {
  const [jobId, setJobId] = useState<string | null>(null);
  const [logs, setLogs] = useState("");
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const queryClient = useQueryClient();

  const isTerminal = jobStatus === "completed" || jobStatus === "failed";

  const mutation = useMutation({
    mutationFn: runCheck,
    onSuccess: (data) => {
      jobIdRef.current = data.jobId;
      setJobId(data.jobId);
      setJobStatus("queued");
      setLogs("");
    },
    onError: (err: Error) => {
      setLogs(`Error submitting check: ${err.message}`);
      setJobStatus("failed");
    },
  });

  const query = useQuery<JobResult>({
    queryKey: ["job", jobId],
    queryFn: () => getJobStatus(jobId!),
    enabled: !!jobId && !isTerminal,
    refetchInterval: 2000,
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    if (!query.data) return;

    const data = query.data;

    setJobStatus(data.status);

    if (data.logs) {
      setLogs(data.error ? data.logs + "\n" + data.error : data.logs);
    }

    if (data.status === "completed" || data.status === "failed") {
      const finishedJobId = jobIdRef.current;
      jobIdRef.current = null;
      setJobId(null);
      queryClient.removeQueries({ queryKey: ["job", finishedJobId] });
    }
  }, [query.data, queryClient]);

  const submit = useCallback(
    (script: string, environment: string, checkHashId?: string) => {
      mutation.mutate({ script, environment, checkHashId });
    },
    [mutation],
  );

  const reset = useCallback(() => {
    jobIdRef.current = null;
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
    isPolling: !!jobId && !isTerminal,
  };
}
