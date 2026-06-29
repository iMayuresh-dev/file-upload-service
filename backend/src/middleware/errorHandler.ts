import type { ErrorRequestHandler } from "express";
import { logger } from "../lib/logger.js";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const status = err.status ?? err.statusCode ?? 500;

  if (status >= 500) {
    logger.error(
      { err: err.message, stack: err.stack, method: req.method, url: req.url },
      "[error] unhandled",
    );
  } else {
    logger.warn(
      { err: err.message, method: req.method, url: req.url, status },
      "[error] client error",
    );
  }

  res.status(status).json({ error: err.message ?? "Internal server error" });
};
