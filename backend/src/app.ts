import express from "express";
import helmet from "helmet";
import cors from "cors";
import path from "path";
import authRoutes from "./routes/auth.route.js";
import uploadRoutes from "./routes/upload.route.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import fs from "fs";
import multer from "multer";
const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN ?? "*" }));
app.use(requestLogger);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/uploads", express.static(path.resolve("uploads")));

app.use("/api/auth", authRoutes);
app.use("/api", uploadRoutes);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", ts: new Date().toISOString() });
});

app.use(errorHandler);

const testTempDir = path.resolve("tmp");
if (!fs.existsSync(testTempDir)) fs.mkdirSync(testTempDir, { recursive: true });

const testUpload = multer({ dest: testTempDir });

app.post("/test-upload", testUpload.single("file"), (req, res) => {
  console.log("[test] req.file:", req.file);
  if (!req.file) {
    res.status(400).json({ error: "no file" });
    return;
  }
  const onDisk = fs.existsSync(req.file.path);
  res.json({
    filename: req.file.filename,
    path: req.file.path,
    size: req.file.size,
    existsOnDisk: onDisk,
    tempDirContents: fs.readdirSync(testTempDir),
  });
});

export default app;
