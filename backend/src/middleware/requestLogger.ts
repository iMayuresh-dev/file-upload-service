import type { RequestHandler } from "express";
import { logger } from "../lib/logger.js";

export const requestLogger: RequestHandler = (req, res, next) => {
  const start = Date.now();
  const reqLogger = logger.child({ reqId: crypto.randomUUID().slice(0, 8) });

  reqLogger.info(
    { method: req.method, url: req.url },
    `→ ${req.method} ${req.url}`,
  );

  res.on("finish", () => {
    const ms = Date.now() - start;
    const level =
      res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
    reqLogger[level](
      { method: req.method, url: req.url, status: res.statusCode, ms },
      `← ${req.method} ${req.url} ${res.statusCode} (${ms}ms)`,
    );
  });

  next();
};
