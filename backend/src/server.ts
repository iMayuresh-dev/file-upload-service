import "dotenv/config";
import app from "./app.js";
import { prisma } from "./lib/prisma.js";
import { logger } from "./lib/logger.js";

const PORT = parseInt(process.env.PORT ?? "3001", 10);

async function bootstrap() {
  try {
    await prisma.$connect();
    logger.info("[db] connected to database");
  } catch (err) {
    logger.fatal({ err }, "[db] failed to connect — exiting");
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    logger.info(`[server] running on http://localhost:${PORT}`);
  });

  async function shutdown(signal: string) {
    logger.info(`[server] ${signal} received — shutting down gracefully`);
    server.close(async () => {
      await prisma.$disconnect();
      logger.info("[server] shutdown complete");
      process.exit(0);
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "[process] uncaughtException");
    process.exit(1);
  });

  process.on("unhandledRejection", (reason) => {
    logger.fatal({ reason }, "[process] unhandledRejection");
    process.exit(1);
  });
}

bootstrap();
