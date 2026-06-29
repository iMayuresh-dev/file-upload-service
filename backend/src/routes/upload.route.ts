import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { upload } from "../config/upload.js";
import { uploadFile } from "../controllers/upload.controller.js";

const router = Router();

router.post(
  "/upload",
  authenticate,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message });
        return;
      }
      next();
    });
  },
  uploadFile,
);

export default router;
