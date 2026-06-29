import fs from "fs/promises";
import path from "path";
import { fileTypeFromFile } from "file-type";
import { prisma } from "../lib/prisma.js";
import { withRetry } from "../config/retryDb.js";
import { TEMP_DIR, UPLOAD_DIR } from "../config/upload.js";
import { logger } from "../lib/logger.js";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const BASE_URL = process.env.BASE_URL ?? "http://localhost:3001";

export async function processUpload(file: Express.Multer.File, userId: string) {
  const tempPath = file.path;
  const svc = logger.child({ filename: file.filename, userId });

  svc.info(
    { originalName: file.originalname, size: file.size },
    "[upload] file received in /tmp",
  );

  // 1. Magic-byte MIME validation
  const detected = await fileTypeFromFile(tempPath);
  if (!detected || !ALLOWED_MIMES.has(detected.mime)) {
    svc.warn(
      { detected: detected?.mime },
      "[upload] invalid MIME — deleting temp file",
    );
    await fs.unlink(tempPath).catch(() => {});
    throw Object.assign(new Error("Invalid file type"), { status: 400 });
  }

  svc.info({ mime: detected.mime }, "[upload] MIME validation passed");

  const publicUrl = `${BASE_URL}/uploads/${file.filename}`;

  // 2. DB write with retry
  svc.info("[upload] starting DB write with retry");
  let record: { id: string };

  try {
    record = await withRetry(
      () =>
        prisma.file.create({
          data: {
            filename: file.filename,
            originalName: file.originalname,
            mimeType: detected.mime,
            size: file.size,
            url: publicUrl,
            status: "PENDING",
            userId,
          },
          select: { id: true },
        }),
      "file.create", // label shown in retry logs
    );
  } catch (err: any) {
    svc.error(
      { err: err.message },
      "[upload] DB write failed after all retries — cleaning up temp",
    );
    await fs
      .unlink(tempPath)
      .catch((unlinkErr) =>
        svc.warn(
          { unlinkErr },
          "[upload] could not delete temp file during cleanup",
        ),
      );
    throw Object.assign(new Error("Upload failed: could not save record"), {
      status: 500,
    });
  }

  svc.info({ fileId: record.id }, "[upload] DB record created (PENDING)");

  // 3. Promote temp → uploads
  const finalPath = path.join(UPLOAD_DIR, file.filename);
  try {
    await fs.rename(tempPath, finalPath);
    svc.info("[upload] file promoted to /uploads via rename");
  } catch (renameErr: any) {
    if (renameErr.code === "EXDEV") {
      svc.warn("[upload] cross-device rename — falling back to copy+unlink");
      await fs.copyFile(tempPath, finalPath);
      await fs.unlink(tempPath);
    } else {
      svc.error(
        { renameErr },
        "[upload] rename failed — rolling back DB + cleaning temp",
      );
      await prisma.file.delete({ where: { id: record.id } }).catch(() => {});
      await fs.unlink(tempPath).catch(() => {});
      throw Object.assign(new Error("Upload failed: file could not be moved"), {
        status: 500,
      });
    }
  }

  // 4. Mark UPLOADED
  await prisma.file.update({
    where: { id: record.id },
    data: { status: "UPLOADED" },
  });
  svc.info(
    { fileId: record.id, url: publicUrl },
    "[upload] ✓ complete — status UPLOADED",
  );

  return { url: publicUrl, fileId: record.id };
}
