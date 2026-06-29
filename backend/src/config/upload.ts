import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";

const PROJECT_ROOT = path.resolve(__dirname, "../../"); // up from dist/ or src/
const TEMP_DIR = path.join(PROJECT_ROOT, "tmp");
const UPLOAD_DIR = path.join(PROJECT_ROOT, "uploads");

console.log("[upload config] TEMP_DIR resolved to:", TEMP_DIR);
console.log("[upload config] UPLOAD_DIR resolved to:", UPLOAD_DIR);

[TEMP_DIR, UPLOAD_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log("[upload config] created directory:", dir);
  } else {
    console.log("[upload config] directory already exists:", dir);
  }
});

export const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      console.log("[multer] destination called — writing to:", TEMP_DIR);
      cb(null, TEMP_DIR);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const name = `${crypto.randomUUID()}${ext}`;
      console.log("[multer] filename generated:", name);
      console.log(
        "[multer] full temp path will be:",
        path.join(TEMP_DIR, name),
      );
      cb(null, name);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [".jpg", ".jpeg", ".png", ".pdf", ".webp"];
    const ext = path.extname(file.originalname).toLowerCase();
    console.log(
      "[multer] fileFilter — ext:",
      ext,
      "allowed:",
      allowed.includes(ext),
    );
    if (!allowed.includes(ext)) {
      return cb(new Error(`File type ${ext} not allowed`));
    }
    cb(null, true);
  },
});

export { TEMP_DIR, UPLOAD_DIR };
