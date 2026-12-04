import { Router } from "express";
import { getJob, publicJob } from "../services/jobs/store.js";

export function jobsRouter(): Router {
  const router = Router();

  router.get("/jobs/:id", (req, res) => {
    const job = getJob(req.params.id);
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }
    res.json(publicJob(job));
  });

  return router;
}
