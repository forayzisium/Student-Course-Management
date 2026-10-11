import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../config/prisma";
import { mailConfiguration } from "../admin-access/mail";

const RESET_TTL_MS = 30 * 60 * 1000;
const GENERIC_MESSAGE = "If an account matches that email, a password reset link has been sent.";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function validEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function validPassword(value: unknown) {
  return typeof value === "string" && value.length >= 8 && value.length <= 72;
}

export { GENERIC_MESSAGE, validEmail, validPassword };

export async function requestPasswordReset(rawEmail: unknown) {
  const email = validEmail(rawEmail);
  if (!email) return;
  const config = mailConfiguration();
  if (!config) throw new Error("Password reset email is not configured.");
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
  if (!user) return;
  const token = randomBytes(32).toString("hex");
  const reset = await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
  });
  // Keep the secret in the fragment so it is not sent in HTTP requests,
  // access logs, or Referer headers. The reset page posts it to the API.
  const link = `${config.origin}/reset-password#token=${token}`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json", "Idempotency-Key": `password-reset-${reset.id}` },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ from: config.from, to: [user.email], subject: "Reset your SCM password", text: `Reset your password within 30 minutes:\n\n${link}\n\nIf you did not request this, ignore this email.` }),
    });
    if (!response.ok) throw new Error("Delivery rejected");
  } catch (error) {
    await prisma.passwordResetToken.delete({ where: { id: reset.id } }).catch(() => undefined);
    throw error;
  }
}

export async function resetPassword(token: string, newPassword: string) {
  const tokenHash = hashToken(token);
  const password = await bcrypt.hash(newPassword, 10);
  return prisma.$transaction(async (tx) => {
    const record = await tx.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt <= new Date()) throw new Error("Invalid or expired reset link.");
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw new Error("Invalid or expired reset link.");
    await tx.user.update({ where: { id: record.userId }, data: { password, sessionVersion: { increment: 1 } } });
  });
}
