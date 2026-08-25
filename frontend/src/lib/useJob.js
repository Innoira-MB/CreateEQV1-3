import { useState, useRef, useCallback } from "react";
import api from "@/lib/api";

// Starts a background generation job and polls until done. Returns helpers + live state.
export function useJob() {
  const [state, setState] = useState({ status: "idle", progress: 0, stage: "", result: null, error: null, jobId: null });
  const timer = useRef(null);

  const poll = useCallback((jobId, onDone, onError) => {
    timer.current = setInterval(async () => {
      try {
        const r = await api.get(`/jobs/${jobId}`);
        const j = r.data;
        setState({ status: j.status, progress: j.progress, stage: j.stage, result: j.result, error: j.error, jobId });
        if (j.status === "completed") { clearInterval(timer.current); onDone && onDone(j.result); }
        if (j.status === "failed") { clearInterval(timer.current); onError && onError(j.error); }
      } catch (e) { /* keep polling */ }
    }, 1500);
  }, []);

  const start = useCallback(async (kind, payload, { onDone, onError } = {}) => {
    setState({ status: "queued", progress: 0, stage: "Queued", result: null, error: null, jobId: null });
    try {
      const r = await api.post("/jobs", { kind, payload });
      poll(r.data.job_id, onDone, onError);
      return r.data.job_id;
    } catch (e) {
      setState((s) => ({ ...s, status: "failed", error: e?.response?.data?.detail || "Failed to start" }));
      onError && onError(e?.response?.data?.detail);
    }
  }, [poll]);

  const retry = useCallback(async ({ onDone, onError } = {}) => {
    if (!state.jobId) return;
    setState((s) => ({ ...s, status: "queued", progress: 0, stage: "Retrying", error: null }));
    await api.post(`/jobs/${state.jobId}/retry`);
    poll(state.jobId, onDone, onError);
  }, [state.jobId, poll]);

  const attach = useCallback((jobId, { onDone, onError } = {}) => {
    setState({ status: "running", progress: 0, stage: "Starting", result: null, error: null, jobId });
    poll(jobId, onDone, onError);
  }, [poll]);

  return { ...state, start, retry, attach };
}
