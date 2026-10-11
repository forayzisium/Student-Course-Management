import { Router } from "express";
import {
  adminTest,
  getMe,
  login,
  register,
  registerTeacherController,
  changeUserPassword,
  updateMyProfileImage,
} from "./auth.controller";
import { forgotPassword, resetPassword } from "./auth.controller";
import { rateLimit } from "../admin-access/security";

import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import { profileImageUpload } from "../../middleware/profile-image-upload.middleware";

const router = Router();

router.post("/login", login);
router.post("/forgot-password", rateLimit(5, 15 * 60 * 1000), forgotPassword);
router.post("/reset-password", rateLimit(10, 15 * 60 * 1000), resetPassword);

router.post("/register", register);

router.post("/register/teacher", registerTeacherController);

router.get("/me", requireAuth, getMe);

router.put(
  "/me/profile-image",
  requireAuth,
  requireRole("STUDENT", "TEACHER"),
  profileImageUpload,
  updateMyProfileImage,
);

if (process.env.NODE_ENV === "development") {
  router.get("/admin-test", requireAuth, requireRole("ADMIN"), adminTest);
}

router.put("/change-password", requireAuth, changeUserPassword);

router.post("/create-admin", requireAuth, (_req, res) =>
  res.status(410).json({
    success: false,
    message: "Use Admin Access invitations to add admins.",
  }),
);

export default router;
