import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "hiraya_parking_admin";
const SESSION_SECONDS = 60 * 60 * 12;
function secret() {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters.");
  return value;
}
function sign(value: string) { return createHmac("sha256", secret()).update(value).digest("hex"); }
export function verifyAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("ADMIN_PASSWORD is not configured.");
  const a = Buffer.from(password); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function createAdminToken() {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}
export function isValidAdminToken(token?: string) {
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = Buffer.from(sign(payload)); const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
  try { const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number }; return typeof data.exp === "number" && data.exp > Math.floor(Date.now() / 1000); }
  catch { return false; }
}
export async function requireAdmin() {
  const store = await cookies();
  return isValidAdminToken(store.get(COOKIE_NAME)?.value);
}
export const adminCookie = { name: COOKIE_NAME, maxAge: SESSION_SECONDS };
