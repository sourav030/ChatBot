import express from "express";
import { getMe, login, signup } from "../controller/authController.js";
import { requireAuth } from "../middleware/auth.js";

const authRouter = express.Router();

// Public routes for account registration and login
authRouter.post("/signup", signup);
authRouter.post("/login", login);

// Protected route returning the signed-in user's details
authRouter.get("/me", requireAuth, getMe);

export default authRouter;
