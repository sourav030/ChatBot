import { authenticateUser, registerUser } from "../service/authService.js";

/**
 * Handles POST /api/auth/signup: validates user input and registers a new account.
 */
export async function signup(req, res) {
  const { name, email, password } = req.body || {};

  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return res.status(400).json({ error: "Name must be at least 2 characters" });
  }
  if (!email || typeof email !== "string" || !email.includes("@")) {
    return res.status(400).json({ error: "Valid email is required" });
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }

  try {
    const result = await registerUser({ name, email, password });
    return res.status(201).json(result);
  } catch (error) {
    console.error("Signup error:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Signup failed" });
  }
}

/**
 * Handles POST /api/auth/login: validates credentials and returns a signed JWT.
 */
export async function login(req, res) {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  try {
    const result = await authenticateUser({ email, password });
    return res.status(200).json(result);
  } catch (error) {
    console.error("Login error:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Login failed" });
  }
}

/**
 * Handles GET /api/auth/me: returns the currently authenticated user's profile.
 */
export function getMe(req, res) {
  return res.status(200).json({ user: req.user });
}
