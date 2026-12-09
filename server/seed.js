import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import { seedDatabase } from './services/seedService.js';

async function run() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[QueueWise Seed] Cannot seed because MongoDB is not connected. Add MONGODB_URI to .env first.');
    process.exit(1);
  }

  const summary = await seedDatabase();
  console.log('[QueueWise Seed] Completed:', summary);
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('[QueueWise Seed] Failed:', err);
  process.exit(1);
});
