import { createApp } from '../server/app.js';

let cachedApp;

export default function handler(req, res) {
  if (!cachedApp) {
    cachedApp = createApp();
  }
  return cachedApp(req, res);
}
