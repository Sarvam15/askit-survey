import path from 'node:path';
import express from 'express';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3001);
const app = createApp();

if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve('dist');
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`AskIT Survey API listening on http://localhost:${PORT}`);
});
