export type JobStatus = "queued" | "running" | "done" | "failed";

export type JobRecord = {
  id: string;
  type: "media_scan" | "exposure_analyze";
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  resultId?: string;
  result?: unknown;
  error?: string;
  /** Ephemeral plaintext path hint — deleted after job (SRS). */
  plaintextCleared?: boolean;
};

const jobs = new Map<string, JobRecord>();

export function createJob(type: JobRecord["type"]): JobRecord {
  const id = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const job: JobRecord = {
    id,
    type,
    status: "queued",
    createdAt: now,
    updatedAt: now,
  };
  jobs.set(id, job);
  return job;
}

export function getJob(id: string): JobRecord | undefined {
  return jobs.get(id);
}

export function updateJob(id: string, patch: Partial<JobRecord>): JobRecord {
  const cur = jobs.get(id);
  if (!cur) throw new Error(`Unknown job ${id}`);
  const next = {
    ...cur,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  jobs.set(id, next);
  return next;
}

export function publicJob(job: JobRecord) {
  return {
    status: job.status,
    resultId: job.resultId,
    error: job.error,
    result: job.status === "done" ? job.result : undefined,
  };
}
