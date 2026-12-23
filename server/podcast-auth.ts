import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";

const PASSWORD_COOKIE = "sqahia_podcast_admin";
const LEGACY_COOKIES = ["webdev_app_session", "podcast_admin_session", "podcast_oauth_state"];
const PASSWORD_ADMIN_ID = "password-admin";
const passwordAttempts = new Map<string, { count: number; resetAt: number }>();

type SessionUser = { openId: string; name?: string; email?: string; [key: string]: unknown };

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map(part => part.trim().split("=")).filter(([key, value]) => key && value).map(([key, ...value]) => [key, decodeURIComponent(value.join("="))]));
}

function sessionSecret() {
  const secret = process.env.PODCAST_SESSION_SECRET || "";
  return Buffer.byteLength(secret, "utf8") >= 32 ? secret : null;
}

function cookieOptions(req: Request) {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0];
  const secure = forwardedProto === "https" || process.env.NODE_ENV === "production";
  return { httpOnly: true, sameSite: secure ? "none" as const : "lax" as const, secure, path: "/", maxAge: 7 * 24 * 60 * 60 * 1000 };
}

function signSession(user: SessionUser) {
  const secret = sessionSecret();
  if (!secret) throw new Error("PODCAST_SESSION_SECRET is not configured (minimum 32 UTF-8 bytes)");
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ sub: user.openId, user, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 }));
  const signature = base64url(crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest());
  return `${header}.${payload}.${signature}`;
}

function verifySession(token: string): SessionUser | null {
  try {
    const secret = sessionSecret();
    if (!secret) return null;
    const [header, payload, signature] = token.split(".");
    if (!header || !payload || !signature) return null;
    const expected = base64url(crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest());
    if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number; user?: SessionUser };
    if (!decoded.exp || decoded.exp < Date.now() / 1000 || !decoded.user?.openId) return null;
    return decoded.user;
  } catch { return null; }
}

function configuredAdminPassword() { return process.env.PODCAST_ADMIN_PASSWORD || ""; }

function passwordMatches(value: string) {
  const configured = configuredAdminPassword();
  if (!configured) return false;
  const actual = Buffer.from(value);
  const expected = Buffer.from(configured);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function adminIds() {
  return [process.env.OWNER_OPEN_ID, ...(process.env.PODCAST_ADMIN_OPEN_IDS || "").split(",")]
    .map(value => value?.trim()).filter(Boolean) as string[];
}

export function isAdmin(user: SessionUser | null) {
  return Boolean(user?.openId && (user.openId === PASSWORD_ADMIN_ID || adminIds().includes(user.openId)));
}

export function currentUser(req: Request) {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[PASSWORD_COOKIE] ? verifySession(cookies[PASSWORD_COOKIE]) : null;
}

export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if (!sessionSecret()) return res.status(503).json({ error: "管理者認証が未設定です。PODCAST_SESSION_SECRET（32文字以上）をサーバー環境変数に設定してください。" });
  const user = currentUser(_req);
  if (!user) return res.status(401).json({ error: "認証が必要です" });
  if (!isAdmin(user)) return res.status(403).json({ error: "Podcast CMSの管理者権限がありません" });
  res.locals.user = user;
  next();
}

export function registerAuthRoutes(app: import("express").Express) {
  app.get("/api/auth/me", (req, res) => {
    if (!sessionSecret()) return res.status(503).json({ error: "管理者認証が未設定です。PODCAST_SESSION_SECRET（32文字以上）をサーバー環境変数に設定してください。" });
    const user = currentUser(req);
    res.set("Cache-Control", "no-store").json({ authenticated: Boolean(user), admin: isAdmin(user), user: user ? { openId: user.openId, name: user.name, email: user.email } : null });
  });

  app.post("/api/auth/password-login", (req, res) => {
    if (!sessionSecret()) return res.status(503).json({ error: "管理者認証が未設定です。PODCAST_SESSION_SECRET（32文字以上）をサーバー環境変数に設定してください。" });
    if (!configuredAdminPassword()) return res.status(503).json({ error: "管理者パスワードが未設定です。PODCAST_ADMIN_PASSWORDをサーバー環境変数に設定してください。" });
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
    const now = Date.now(); const attempt = passwordAttempts.get(ip);
    if (attempt && attempt.resetAt > now && attempt.count >= 5) return res.status(429).json({ error: "試行回数が多すぎます。15分後に再試行してください。" });
    if (!passwordMatches(typeof req.body?.password === "string" ? req.body.password : "")) {
      passwordAttempts.set(ip, { count: (attempt && attempt.resetAt > now ? attempt.count : 0) + 1, resetAt: now + 15 * 60 * 1000 });
      return res.status(401).json({ error: "パスワードが正しくありません" });
    }
    passwordAttempts.delete(ip);
    res.cookie(PASSWORD_COOKIE, signSession({ openId: PASSWORD_ADMIN_ID, name: "SQAHIA Administrator" }), cookieOptions(req));
    res.set("Cache-Control", "no-store").json({ ok: true });
  });

  app.get("/api/auth/login", (_req, res) => res.status(410).type("text").send("Manus OAuth login has been permanently disabled. Use the SQAHIA administrator password login."));
  app.get("/api/auth/callback", (_req, res) => res.status(410).type("text").send("Manus OAuth callback has been permanently disabled."));

  app.post("/api/auth/logout", (_req, res) => {
    const options = { path: "/" as const };
    res.clearCookie(PASSWORD_COOKIE, options);
    for (const name of LEGACY_COOKIES) res.clearCookie(name, options);
    res.set("Cache-Control", "no-store").json({ ok: true });
  });
}
