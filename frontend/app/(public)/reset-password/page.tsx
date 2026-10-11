"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => {
    const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
    const value = new URLSearchParams(hash).get("token") ?? "";
    setToken(/^[a-f0-9]{64}$/.test(value) ? value : "");
    if (window.history.replaceState) window.history.replaceState(null, "", window.location.pathname);
  }, []);
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setMessage(""); try { const result = await apiFetch<{ message: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, newPassword: password, confirmPassword: confirm }) }); setMessage(result.message); setTimeout(() => router.push("/login"), 1200); } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to reset password."); } finally { setBusy(false); } }
  return <main className="flex flex-1 items-center justify-center bg-[#EAE6DC] px-4"><form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-8 shadow"><h1 className="font-serif text-2xl font-bold">Set a new password</h1>{!token && <p className="text-sm text-red-600">This reset link is missing or invalid. Request a new link.</p>}<input required minLength={8} maxLength={72} type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="New password" className="w-full rounded-lg border px-4 py-3" /><input required minLength={8} maxLength={72} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm password" className="w-full rounded-lg border px-4 py-3" /><button disabled={busy || !token} className="w-full rounded-lg bg-[#B45A2A] px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Saving..." : "Reset password"}</button>{message && <p className="text-sm text-gray-600">{message}</p>}</form></main>;
}
