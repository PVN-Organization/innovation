import { handleSessionError, requireSessionToken } from "./auth";
import { getSupabase } from "./client";
import { AppError } from "./errors";

export type AppRole = "user" | "admin";

export type AppUser = {
  id: number;
  email: string;
  full_name: string;
  role: AppRole;
  is_active: boolean;
  created_at: string;
};

export type NewUser = {
  email: string;
  password: string;
  fullName: string;
  role: AppRole;
};

export type UserChanges = {
  fullName: string;
  role: AppRole;
  isActive: boolean;
  /** Empty keeps the current password. */
  password: string;
};

async function callAdmin<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(fn, { p_token: requireSessionToken(), ...args });
  if (error) {
    handleSessionError(error.code);
    throw new AppError(error);
  }
  return data as T;
}

export function listUsers(): Promise<AppUser[]> {
  return callAdmin<AppUser[]>("admin_list_users", {});
}

export function createUser(user: NewUser): Promise<AppUser> {
  return callAdmin<AppUser>("admin_create_user", {
    p_email: user.email,
    p_password: user.password,
    p_full_name: user.fullName,
    p_role: user.role,
  });
}

export function updateUser(id: number, changes: UserChanges): Promise<AppUser> {
  return callAdmin<AppUser>("admin_update_user", {
    p_id: id,
    p_full_name: changes.fullName,
    p_role: changes.role,
    p_is_active: changes.isActive,
    p_password: changes.password || null,
  });
}

export async function deleteUser(id: number): Promise<void> {
  await callAdmin<null>("admin_delete_user", { p_id: id });
}
