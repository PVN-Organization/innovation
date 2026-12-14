"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type LoginDialogProps = {
  close: () => void;
  onSuccess: () => void;
  /** Resolves to null on success, otherwise an error message. */
  signIn: (email: string, password: string) => Promise<string | null>;
};

const inputClass =
  "mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2 text-sm outline-none focus:border-[var(--green-600)]";

export function LoginDialog({ close, onSuccess, signIn }: LoginDialogProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Vui lòng nhập email và mật khẩu.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const message = await signIn(email, password);
      if (message) {
        setError(message);
        return;
      }
      onSuccess();
    } catch {
      setError("Không kết nối được máy chủ đăng nhập.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[var(--navy-950)]/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-form-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <form className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl" onSubmit={handleSubmit} noValidate>
        <h3 id="login-form-title" className="text-2xl font-black">Đăng nhập</h3>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          Dùng email và mật khẩu tài khoản được cấp.
        </p>

        <label className="mt-5 block text-sm font-bold" htmlFor="login-email">Email</label>
        <input
          id="login-email"
          className={inputClass}
          type="email"
          autoComplete="username"
          autoFocus
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label className="mt-4 block text-sm font-bold" htmlFor="login-password">Mật khẩu</label>
        <input
          id="login-password"
          className={inputClass}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />

        {error && (
          <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button type="button" className="rounded-md border border-[var(--line)] px-4 py-3 text-sm font-black" onClick={close}>
            Để sau
          </button>
          <button
            type="submit"
            className="rounded-md bg-[var(--green-600)] px-4 py-3 text-sm font-black text-white disabled:opacity-60"
            disabled={submitting}
          >
            {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </div>
      </form>
    </div>
  );
}
