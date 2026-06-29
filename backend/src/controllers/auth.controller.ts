import type { RequestHandler } from "express";
import { loginUser, registerUser } from "../services/auth.service.js";

export const register: RequestHandler = async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "email and password are required" });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: "password must be at least 8 characters" });
    return;
  }
  try {
    const result = await registerUser(email, password, name);
    res.status(200).json(result);
  } catch (err: any) {
    res.status(err.status ?? 500).json({ error: err.message });
  }
};

export const login: RequestHandler = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "email and password are required" });
    return;
  }

  try {
    const result = await loginUser(email, password);
    res.status(200).json(result);
  } catch (err: any) {
    res.status(err.status ?? 500).json({ error: err.message });
  }
};
