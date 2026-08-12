import type { VercelRequest, VercelResponse } from "@vercel/node";
import { parse, serialize } from "cookie";

export function sendJson(res: VercelResponse, status: number, body: unknown) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json(body);
}

export function requireMethod(req: VercelRequest, res: VercelResponse, allowed: string[]): boolean {
  if (!req.method || !allowed.includes(req.method)) {
    res.setHeader("Allow", allowed.join(", "));
    sendJson(res, 405, { error: "Method not allowed" });
    return false;
  }
  return true;
}

export function getCookie(req: VercelRequest, name: string): string | undefined {
  return parse(req.headers.cookie || "")[name];
}

export function setCookie(res: VercelResponse, name: string, value: string, maxAge?: number) {
  res.setHeader("Set-Cookie", serialize(name, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(maxAge ? { maxAge } : {}),
  }));
}

export function clearCookie(res: VercelResponse, name: string) {
  res.setHeader("Set-Cookie", serialize(name, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  }));
}

export function validScanApiKey(req: VercelRequest): boolean {
  const expected = process.env.SCAN_API_KEY;
  if (!expected) return false;
  const raw = req.headers["x-api-key"] || req.headers.authorization;
  const presented = Array.isArray(raw) ? raw[0] : raw?.replace(/^Bearer\s+/i, "");
  return Boolean(presented && presented === expected);
}
