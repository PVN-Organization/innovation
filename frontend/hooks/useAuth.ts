"use client";

import { useCallback, useEffect, useState } from "react";

import { API_BASE, get, postJson } from "@/lib/api/client";
import { isSupabaseMode } from "@/lib/dataSource";
import {
  getSessionUser,
  onSessionChange,
  signInWithPassword,
  signOut,
} from "@/lib/supabase/auth";

type AuthUser = {
  email: string;
  name: string;
  is_admin: boolean;
};

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    try {
      if (isSupabaseMode) {
        setUser(await getSessionUser());
        return;
      }
      const data = await get<{ user: AuthUser | null }>("/api/v1/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSupabaseMode) {
      return onSessionChange((next) => {
        setUser(next);
        setLoading(false);
      });
    }
    queueMicrotask(() => {
      void fetchMe();
    });
    return undefined;
  }, [fetchMe]);

  /** FastAPI mode: redirect to Azure AD SSO. */
  const login = useCallback(() => {
    window.location.href = `${API_BASE}/api/v1/auth/login`;
  }, []);

  /** Supabase mode: local account. Returns null on success, otherwise an error message. */
  const loginWithPassword = useCallback(
    (email: string, password: string) => signInWithPassword(email, password),
    [],
  );

  const logout = useCallback(async () => {
    try {
      if (isSupabaseMode) {
        await signOut();
      } else {
        await postJson("/api/v1/auth/logout", {});
      }
    } catch {
      // ignore
    }
    setUser(null);
  }, []);

  return { user, loading, login, loginWithPassword, logout, refetch: fetchMe };
}
