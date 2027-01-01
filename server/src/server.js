import dotenv from 'dotenv';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('Fatal: JWT_SECRET is not set in environment variables.');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error('Fatal: DATABASE_URL is not set in environment variables.');
    process.exit(1);
  }

  await connectDB(process.env.DATABASE_URL);
  console.log('Connected to PostgreSQL');

  const app = createApp();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT} (TZ: Asia/Kolkata)`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
