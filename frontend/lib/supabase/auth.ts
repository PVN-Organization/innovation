/**
 * Demo accounts: public.app_users in Supabase, not Supabase Auth.
 * app_login() returns an opaque session token; it is kept in localStorage and passed
 * to every RPC that needs a signed-in user (see supabase/migrations).
 */
import { getSupabase } from "./client";
import { toUserMessage } from "./errors";

export type SessionUser = {
  id: number;
  email: string;
  name: string;
  is_admin: boolean;
};

type StoredSession = { token: string; user: SessionUser };

const STORAGE_KEY = "innovation.session";
const listeners = new Set<(user: SessionUser | null) => void>();

function readSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

function writeSession(session: StoredSession | null): void {
  if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else window.localStorage.removeItem(STORAGE_KEY);
  listeners.forEach((listener) => listener(session?.user ?? null));
}

function toSessionUser(raw: Record<string, unknown>): SessionUser {
  return {
    id: Number(raw.id),
    email: String(raw.email),
    name: String(raw.name ?? raw.email),
    is_admin: raw.is_admin === true,
  };
}

export function getSessionToken(): string | null {
  return readSession()?.token ?? null;
}

export function getCurrentUserId(): number | null {
  return readSession()?.user.id ?? null;
}

/** Re-validates the stored token with the server; clears it if expired or revoked. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = readSession();
  if (!session) return null;

  const { data, error } = await getSupabase().rpc("app_me", { p_token: session.token });
  if (error) return session.user; // offline: keep the cached user, RPCs will re-check
  if (!data) {
    writeSession(null);
    return null;
  }
  const user = toSessionUser(data as Record<string, unknown>);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: session.token, user }));
  return user;
}

/** Calls `listener` with the current user now and after every sign-in / sign-out. */
export function onSessionChange(listener: (user: SessionUser | null) => void): () => void {
  listeners.add(listener);
  void getSessionUser().then(listener, () => listener(null));
  return () => {
    listeners.delete(listener);
  };
}

/** Returns null on success, otherwise a message to show the user. */
export async function signInWithPassword(email: string, password: string): Promise<string | null> {
  const { data, error } = await getSupabase().rpc("app_login", {
    p_email: email,
    p_password: password,
  });
  if (error) return toUserMessage(error);

  const result = data as { token: string; user: Record<string, unknown> };
  writeSession({ token: result.token, user: toSessionUser(result.user) });
  return null;
}

export async function signOut(): Promise<void> {
  const token = getSessionToken();
  writeSession(null);
  if (token) await getSupabase().rpc("app_logout", { p_token: token });
}

/** Token for RPCs that require sign-in; signs out locally if the server rejected it. */
export function requireSessionToken(): string {
  const token = getSessionToken();
  if (!token) throw new Error("Vui lòng đăng nhập.");
  return token;
}

export function handleSessionError(code: string | undefined): void {
  if (code === "28000") writeSession(null);
}
