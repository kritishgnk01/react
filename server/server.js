import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { ensureInitialSeed } from './services/seedService.js';

async function start() {
  const { port } = getEnv();
  const app = createApp();

  await connectDatabase({
    onConnected: async () => {
      await ensureInitialSeed();
    },
  });

  app.listen(port, () => {
    console.log(`[QueueWise API] Listening on http://localhost:${port}`);
  });
}

start();
