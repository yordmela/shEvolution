/**
 * API entry — mount domain routers here as features land.
 * Auth middleware required on all /api/* except allowlisted public routes.
 */
import cors from 'cors';
import express from 'express';

const app = express();
const port = Number(process.env.PORT ?? 8787);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ts: new Date().toISOString() });
});

// TODO(owners): app.use('/api/chat', chatRouter)
// TODO(owners): app.use('/api/exposure', exposureRouter)
// TODO(owners): app.use('/api/evidence', evidenceRouter)
// TODO(owners): app.use('/api/media', mediaRouter)
// TODO(owners): app.use('/api/alert', alertRouter)
// TODO(owners): app.use('/api/ussd', ussdRouter)
// TODO(owners): app.use('/api/me', meRouter)

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).json({
      error: {
        code: 'INTERNAL',
        message: 'Something went wrong',
        details: null,
      },
    });
  },
);

app.listen(port, () => {
  console.log(`Daily Notes API listening on :${port}`);
});
