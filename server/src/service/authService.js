import bcrypt from "bcryptjs";
import User from "../model/User.js";
import { signAuthToken } from "../middleware/auth.js";

// Creates an Error with an HTTP status code for the controller to return
function createServiceError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

// Strips sensitive fields (like passwordHash) before sending user data to clients
function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  };
}

/**
 * Registers a new user account, hashes the password, and returns `{ token, user }`.
 */
export async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw createServiceError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
  });

  const token = signAuthToken(user);
  return { token, user: serializeUser(user) };
}

/**
 * Verifies login credentials against MongoDB and returns `{ token, user }`.
 */
export async function authenticateUser({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw createServiceError(401, "Invalid email or password");
  }

  const isMatch = await bcrypt.compare(String(password), user.passwordHash);
  if (!isMatch) {
    throw createServiceError(401, "Invalid email or password");
  }

  const token = signAuthToken(user);
  return { token, user: serializeUser(user) };
}
