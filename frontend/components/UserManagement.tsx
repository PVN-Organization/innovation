"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

import { getCurrentUserId } from "@/lib/supabase/auth";
import { createUser, deleteUser, listUsers, updateUser } from "@/lib/supabase/users";
import type { AppRole, AppUser, NewUser } from "@/lib/supabase/users";

const inputClass =
  "w-full rounded-md border border-[var(--line)] px-3 py-2 text-sm outline-none focus:border-[var(--green-600)] disabled:bg-[var(--mist)]";
const labelClass = "text-xs font-black uppercase text-[var(--muted)]";
const ROLE_LABELS: Record<AppRole, string> = { user: "Người dùng", admin: "Quản trị viên" };
const EMPTY_NEW_USER: NewUser = { email: "", password: "", fullName: "", role: "user" };

type Notice = { tone: "ok" | "error"; text: string } | null;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Lỗi không xác định.";
}

/** Admin screen for demo accounts (Supabase mode only). */
export function UserManagement() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const currentUserId = getCurrentUserId();

  const reload = useCallback(async () => {
    try {
      setUsers(await listUsers());
    } catch (error) {
      setNotice({ tone: "error", text: errorText(error) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void reload();
    });
  }, [reload]);

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    try {
      await action();
      setNotice({ tone: "ok", text: success });
      await reload();
      return true;
    } catch (error) {
      setNotice({ tone: "error", text: errorText(error) });
      return false;
    }
  }

  return (
    <section className="app-container pb-12" aria-labelledby="user-management-title">
      <div className="card rounded-xl p-4 sm:p-6">
        <h2 id="user-management-title" className="text-2xl font-black text-[var(--navy-900)]">
          Quản lý người dùng
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Thêm tài khoản, cấp quyền quản trị, đặt lại mật khẩu hoặc khóa tài khoản.
        </p>

        <CreateUserForm onCreate={(user) => run(() => createUser(user), `Đã thêm tài khoản ${user.email.trim()}.`)} />

        {notice && (
          <p
            role={notice.tone === "error" ? "alert" : "status"}
            className={`mt-4 rounded-md px-3 py-2 text-sm font-semibold ${
              notice.tone === "error" ? "bg-red-50 text-red-700" : "bg-[var(--green-100)] text-[var(--green-700)]"
            }`}
          >
            {notice.text}
          </p>
        )}

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead className="bg-[var(--navy-900)] text-white">
              <tr>
                {["Email", "Họ tên", "Vai trò", "Hoạt động", "Mật khẩu mới", "Thao tác"].map((head) => (
                  <th key={head} className="px-3 py-3">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="px-3 py-4 text-[var(--muted)]">Đang tải...</td></tr>
              )}
              {users.map((user) => (
                <UserRow
                  key={`${user.id}-${user.role}-${user.is_active}-${user.full_name}`}
                  user={user}
                  isSelf={user.id === currentUserId}
                  onSave={(changes) => run(() => updateUser(user.id, changes), `Đã cập nhật ${user.email}.`)}
                  onDelete={() => run(() => deleteUser(user.id), `Đã xóa ${user.email}.`)}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function CreateUserForm({ onCreate }: { onCreate: (user: NewUser) => Promise<boolean> }) {
  const [draft, setDraft] = useState<NewUser>(EMPTY_NEW_USER);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    const created = await onCreate(draft);
    setSubmitting(false);
    if (created) setDraft(EMPTY_NEW_USER);
  }

  return (
    <form className="mt-5 grid gap-3 md:grid-cols-[1.4fr_1.2fr_1fr_0.9fr_auto] md:items-end" onSubmit={handleSubmit}>
      <label className="grid gap-1">
        <span className={labelClass}>Email</span>
        <input
          className={inputClass}
          type="email"
          required
          autoComplete="off"
          value={draft.email}
          onChange={(event) => setDraft({ ...draft, email: event.target.value })}
        />
      </label>
      <label className="grid gap-1">
        <span className={labelClass}>Họ tên</span>
        <input
          className={inputClass}
          value={draft.fullName}
          onChange={(event) => setDraft({ ...draft, fullName: event.target.value })}
        />
      </label>
      <label className="grid gap-1">
        <span className={labelClass}>Mật khẩu (≥ 6 ký tự)</span>
        <input
          className={inputClass}
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          value={draft.password}
          onChange={(event) => setDraft({ ...draft, password: event.target.value })}
        />
      </label>
      <label className="grid gap-1">
        <span className={labelClass}>Vai trò</span>
        <select
          className={inputClass}
          value={draft.role}
          onChange={(event) => setDraft({ ...draft, role: event.target.value as AppRole })}
        >
          <option value="user">{ROLE_LABELS.user}</option>
          <option value="admin">{ROLE_LABELS.admin}</option>
        </select>
      </label>
      <button
        type="submit"
        className="rounded-md bg-[var(--green-600)] px-4 py-2 text-sm font-black text-white disabled:opacity-60"
        disabled={submitting}
      >
        Thêm người dùng
      </button>
    </form>
  );
}

function UserRow({
  user,
  isSelf,
  onSave,
  onDelete,
}: {
  user: AppUser;
  isSelf: boolean;
  onSave: (changes: { fullName: string; role: AppRole; isActive: boolean; password: string }) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const [fullName, setFullName] = useState(user.full_name);
  const [role, setRole] = useState<AppRole>(user.role);
  const [isActive, setIsActive] = useState(user.is_active);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(action: () => Promise<boolean>) {
    setBusy(true);
    const ok = await action();
    setBusy(false);
    if (ok) setPassword("");
  }

  function confirmDelete() {
    if (window.confirm(`Xóa tài khoản ${user.email}? Sáng kiến đã gửi vẫn được giữ lại.`)) {
      void act(onDelete);
    }
  }

  const rowLabel = `tài khoản ${user.email}`;
  return (
    <tr className="border-t border-[var(--line)] align-middle">
      <td className="px-3 py-3 font-bold">
        {user.email}
        {isSelf && <span className="ml-2 text-xs font-semibold text-[var(--muted)]">(bạn)</span>}
      </td>
      <td className="px-3 py-3">
        <input
          className={inputClass}
          aria-label={`Họ tên ${rowLabel}`}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
        />
      </td>
      <td className="px-3 py-3">
        <select
          className={inputClass}
          aria-label={`Vai trò ${rowLabel}`}
          value={role}
          disabled={isSelf}
          onChange={(event) => setRole(event.target.value as AppRole)}
        >
          <option value="user">{ROLE_LABELS.user}</option>
          <option value="admin">{ROLE_LABELS.admin}</option>
        </select>
      </td>
      <td className="px-3 py-3">
        <input
          type="checkbox"
          className="h-4 w-4 accent-[var(--green-600)]"
          aria-label={`Kích hoạt ${rowLabel}`}
          checked={isActive}
          disabled={isSelf}
          onChange={(event) => setIsActive(event.target.checked)}
        />
      </td>
      <td className="px-3 py-3">
        <input
          className={inputClass}
          type="password"
          autoComplete="new-password"
          aria-label={`Mật khẩu mới cho ${rowLabel}`}
          placeholder="Để trống nếu giữ nguyên"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </td>
      <td className="px-3 py-3">
        <div className="flex gap-2">
          <button
            type="button"
            className="rounded-md bg-[var(--green-100)] px-3 py-2 text-xs font-black text-[var(--green-700)] disabled:opacity-60"
            disabled={busy}
            onClick={() => void act(() => onSave({ fullName, role, isActive, password }))}
          >
            Lưu
          </button>
          {!isSelf && (
            <button
              type="button"
              className="rounded-md bg-red-50 px-3 py-2 text-xs font-black text-red-700 disabled:opacity-60"
              disabled={busy}
              onClick={confirmDelete}
            >
              Xóa
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
