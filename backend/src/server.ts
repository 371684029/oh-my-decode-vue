import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import apiRouter from './routes/api';
import { PORT, HOST, CORS_ORIGIN, FRONTEND_DIST_DIR } from './config';

const app = express();

const allowedOrigins = CORS_ORIGIN.split(',')
  .map((item) => item.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? allowedOrigins : true
  })
);
app.use(express.json({ limit: '2mb' }));

app.use('/api', apiRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

if (fs.existsSync(FRONTEND_DIST_DIR)) {
  app.use(express.static(FRONTEND_DIST_DIR));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }
    return res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`[Backend Server] Server running at http://${HOST}:${PORT}`);
});
