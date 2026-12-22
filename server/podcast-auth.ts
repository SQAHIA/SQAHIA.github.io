import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";

const SESSION_COOKIE = "webdev_app_session";
const OAUTH_STATE_COOKIE = "podcast_oauth_state";
const PASSWORD_COOKIE = "podcast_admin_session";
const PASSWORD_ADMIN_ID = "password-admin";
const passwordAttempts = new Map<string, { count: number; resetAt: number }>();

type SessionUser = { openId: string; name?: string; email?: string; [key: string]: unknown };

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map(part => part.trim().split("=")).filter(([key, value]) => key && value).map(([key, ...value]) => [key, decodeURIComponent(value.join("="))]));
}

function publicOrigin(req: Request) {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0];
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("0.0.0.0");
  return `${forwardedProto || (local ? "http" : "https")}://${host}`;
}

function cookieOptions(req: Request) {
  const managedWebdev = Boolean(process.env.MANUS_PROJECT_ID);
  const secure = managedWebdev || (!publicOrigin(req).startsWith("http://localhost") && !publicOrigin(req).startsWith("http://127.0.0.1"));
  return { httpOnly: true, sameSite: secure ? "none" as const : "lax" as const, secure, path: "/", maxAge: 10 * 60 * 1000 };
}

function sessionCookieOptions(req: Request) {
  return { ...cookieOptions(req), maxAge: 7 * 24 * 60 * 60 * 1000 };
}

function signSession(user: SessionUser) {
  const secret = process.env.MANUS_JWT_SECRET || crypto.createHash("sha256").update("sqahia-podcast:session").digest("hex");
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({ sub: user.openId, user, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60 }));
  const signature = base64url(crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest());
  return `${header}.${payload}.${signature}`;
}

function signPasswordSession() { return signSession({ openId: PASSWORD_ADMIN_ID, name: "Password Admin" }); }

function verifySession(token: string): SessionUser | null {
  try {
    const secret = process.env.MANUS_JWT_SECRET || crypto.createHash("sha256").update("sqahia-podcast:session").digest("hex");
    const [header, payload, signature] = token.split(".");
    if (!header || !payload || !signature) return null;
    const expected = base64url(crypto.createHmac("sha256", secret).update(`${header}.${payload}`).digest());
    if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number; user?: SessionUser; sub?: string };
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
  return (cookies[SESSION_COOKIE] ? verifySession(cookies[SESSION_COOKIE]) : null) || (cookies[PASSWORD_COOKIE] ? verifySession(cookies[PASSWORD_COOKIE]) : null);
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: "認証が必要です", loginUrl: "/api/auth/login" });
  if (!isAdmin(user)) return res.status(403).json({ error: "Podcast CMSの管理者権限がありません" });
  res.locals.user = user;
  next();
}

export function registerAuthRoutes(app: import("express").Express) {
  app.get("/api/auth/me", (req, res) => {
    const user = currentUser(req);
    res.json({ authenticated: Boolean(user), admin: isAdmin(user), user: user ? { openId: user.openId, name: user.name, email: user.email } : null });
  });

  app.post("/api/auth/password-login", (req, res) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim();
    const now = Date.now(); const attempt = passwordAttempts.get(ip);
    if (attempt && attempt.resetAt > now && attempt.count >= 5) return res.status(429).json({ error: "試行回数が多すぎます。15分後に再試行してください。" });
    if (!passwordMatches(typeof req.body?.password === "string" ? req.body.password : "")) {
      passwordAttempts.set(ip, { count: (attempt && attempt.resetAt > now ? attempt.count : 0) + 1, resetAt: now + 15 * 60 * 1000 });
      return res.status(401).json({ error: "パスワードが正しくありません" });
    }
    passwordAttempts.delete(ip);
    res.cookie(PASSWORD_COOKIE, signPasswordSession(), sessionCookieOptions(req));
    res.json({ ok: true });
  });

  app.get("/api/auth/login", (req, res) => {
    const projectId = process.env.MANUS_PROJECT_ID;
    const portal = process.env.MANUS_OAUTH_PORTAL_URL;
    if (!projectId || !portal) return res.status(503).send("OAuth configuration is missing");
    const nonce = crypto.randomBytes(24).toString("hex");
    res.cookie(OAUTH_STATE_COOKIE, nonce, cookieOptions(req));
    const callback = `${publicOrigin(req)}/api/auth/callback`;
    const state = base64url(JSON.stringify({ nonce, callback }));
    const url = new URL("/app-auth", portal);
    url.searchParams.set("appId", projectId);
    url.searchParams.set("redirectUri", callback);
    url.searchParams.set("state", state);
    url.searchParams.set("responseType", "code");
    res.redirect(url.toString());
  });

  app.get("/api/auth/callback", async (req, res) => {
    try {
      const stateRaw = String(req.query.state || "");
      const code = String(req.query.code || "");
      const state = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf8")) as { nonce: string; callback: string };
      const cookies = parseCookies(req.headers.cookie);
      if (!code || !state.nonce || cookies[OAUTH_STATE_COOKIE] !== state.nonce) return res.status(400).send("OAuth state is invalid or expired");
      const api = process.env.MANUS_OAUTH_API_URL;
      const clientId = process.env.MANUS_PROJECT_ID;
      if (!api || !clientId) return res.status(503).send("OAuth API configuration is missing");
      const exchange = await fetch(`${api.replace(/\/$/, "")}/webdev.v1.WebDevService/ExchangeToken`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, grantType: "authorization_code", code, redirectUri: state.callback }) });
      if (!exchange.ok) throw new Error(`OAuth token exchange failed (${exchange.status})`);
      const token = await exchange.json() as { accessToken?: string };
      if (!token.accessToken) throw new Error("OAuth did not return an access token");
      const profileResponse = await fetch(`${api.replace(/\/$/, "")}/webdev.v1.WebDevService/GetUserInfo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessToken: token.accessToken }) });
      if (!profileResponse.ok) throw new Error(`OAuth profile request failed (${profileResponse.status})`);
      const profile = await profileResponse.json() as { user?: SessionUser };
      const user = profile.user;
      if (!user?.openId) throw new Error("OAuth profile did not include openId");
      res.clearCookie(OAUTH_STATE_COOKIE, { path: "/" });
      res.cookie(SESSION_COOKIE, signSession(user), sessionCookieOptions(req));
      res.redirect("/podcast-cms");
    } catch (error) {
      console.error("Podcast OAuth callback failed", error);
      res.status(401).send("ログインに失敗しました。もう一度お試しください。");
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    res.clearCookie(SESSION_COOKIE, { path: "/" });
    res.clearCookie(PASSWORD_COOKIE, { path: "/" });
    res.json({ ok: true });
  });
}
