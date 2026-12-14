// SQLSTATE codes raised on purpose by the demo migration; their messages are user-facing.
const USER_FACING_CODES = new Set(["28000", "42501", "22023"]);

type RpcError = { code?: string; message?: string } | null;

/** Turns a Supabase/PostgREST error into a Vietnamese message for the UI. */
export function toUserMessage(error: RpcError): string {
  if (!error) return "Lỗi không xác định.";
  if (error.code && USER_FACING_CODES.has(error.code) && error.message) return error.message;
  if (error.code?.startsWith("23")) return "Dữ liệu không hợp lệ, vui lòng kiểm tra lại.";
  if (!error.code) return "Không kết nối được máy chủ.";
  return error.message ?? "Lỗi không xác định.";
}

export class AppError extends Error {
  code?: string;

  constructor(error: RpcError) {
    super(toUserMessage(error));
    this.name = "AppError";
    this.code = error?.code;
  }
}
