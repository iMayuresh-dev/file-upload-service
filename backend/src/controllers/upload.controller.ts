import type { RequestHandler } from "express";
import { processUpload } from "../services/fileUpload.service.js";
import { logger } from "../lib/logger.js";
import fs from "fs";

export const uploadFile: RequestHandler = async (req, res) => {
  if (!req.file) {
    logger.warn(
      "[controller] req.file is undefined — multer did not attach file",
    );
    res.status(400).json({ error: "No file provided" });
    return;
  }

  // ── Diagnostic block (remove after confirming it works) ──
  logger.info(
    {
      originalname: req.file.originalname,
      filename: req.file.filename,
      path: req.file.path,
      size: req.file.size,
      mimetype: req.file.mimetype,
    },
    "[controller] req.file received from multer",
  );

  const existsOnDisk = fs.existsSync(req.file.path);
  logger.info(
    { path: req.file.path, existsOnDisk },
    "[controller] temp file exists on disk?",
  );

  if (!existsOnDisk) {
    logger.error(
      "[controller] multer reported success but file is NOT on disk — path mismatch",
    );
    res.status(500).json({ error: "File write failed" });
    return;
  }
  // ── End diagnostic block ──

  try {
    const result = await processUpload(req.file, req.user!.id);
    res.status(201).json({ success: true, ...result });
  } catch (err: any) {
    res.status(err.status ?? 500).json({ error: err.message });
  }
};
