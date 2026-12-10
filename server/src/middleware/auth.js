import jwt from "jsonwebtoken";

/**
 * Returns the secret used to sign and verify JWT authentication tokens.
 */
export function getJwtSecret() {
  return process.env.JWT_SECRET || "dev_jwt_secret_change_me";
}

/**
 * Creates a signed 7-day JWT token containing the user's id, email, and name.
 */
export function signAuthToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

/**
 * Express middleware that verifies the Bearer JWT token and attaches `req.user`.
 * Rejects unauthenticated or expired requests with HTTP 401.
 */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: "Authentication token missing" });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
    };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session. Please log in again." });
  }
}
