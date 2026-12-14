import type { Field, Initiative, Status } from "@/lib/types";

import { getCurrentUserId, handleSessionError, requireSessionToken } from "./auth";
import { getSupabase } from "./client";
import { AppError } from "./errors";

// Shared with lib/api/initiatives.ts; declared here to avoid a circular import.
type Filters = {
  page?: number;
  pageSize?: number;
  linhVuc?: string;
  donVi?: string;
  trangThai?: string;
  searchQuery?: string;
};

type ListResponse = {
  items: Initiative[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

type InitiativeRow = {
  id: number;
  ten: string;
  linh_vuc: Field;
  tac_gia: string;
  dong_tac_gia: string;
  danh_sach_tac_gia: string;
  don_vi: string;
  email: string | null;
  thoi_gian: string;
  ly_do: string;
  muc_tieu: string;
  thuc_trang: string;
  giai_phap: string;
  cach_thuc: string;
  tom_tat: string;
  hieu_qua: string;
  tinh_moi: string;
  nhan_rong: string;
  quan_tam: number;
  trang_thai: Status;
  diem: number;
  giai_thuong: string;
  ngay_nop: string;
  created_by: number | null;
};

/** Form keys sent by useInitiativeForm → fields submit_initiative() accepts. */
const INSERTABLE_FIELDS = {
  ten: "ten",
  linhVuc: "linh_vuc",
  tacGia: "tac_gia",
  dongTacGia: "dong_tac_gia",
  danhSachTacGia: "danh_sach_tac_gia",
  donVi: "don_vi",
  email: "email",
  thoiGian: "thoi_gian",
  lyDo: "ly_do",
  mucTieu: "muc_tieu",
  thucTrang: "thuc_trang",
  giaiPhap: "giai_phap",
  cachThuc: "cach_thuc",
  tomTat: "tom_tat",
  hieuQua: "hieu_qua",
  tinhMoi: "tinh_moi",
  nhanRong: "nhan_rong",
} as const;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function toInitiative(row: InitiativeRow, currentUserId: number | null): Initiative {
  return {
    id: row.id,
    ten: row.ten,
    linhVuc: row.linh_vuc,
    tacGia: row.tac_gia,
    dongTacGia: row.dong_tac_gia,
    danhSachTacGia: row.danh_sach_tac_gia,
    donVi: row.don_vi,
    email: row.email ?? undefined,
    thoiGian: row.thoi_gian,
    lyDo: row.ly_do,
    mucTieu: row.muc_tieu,
    thucTrang: row.thuc_trang,
    giaiPhap: row.giai_phap,
    cachThuc: row.cach_thuc,
    tomTat: row.tom_tat,
    hieuQua: row.hieu_qua,
    tinhMoi: row.tinh_moi,
    nhanRong: row.nhan_rong,
    quanTam: row.quan_tam,
    trangThai: row.trang_thai,
    diem: row.diem,
    giaiThuong: row.giai_thuong,
    ngayNop: formatDate(row.ngay_nop),
    cuaToi: currentUserId !== null && row.created_by === currentUserId,
  };
}

export async function fetchInitiatives(filters: Filters = {}): Promise<ListResponse> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 10));
  const from = (page - 1) * pageSize;

  let query = getSupabase()
    .from("initiatives")
    .select("*", { count: "exact" })
    .order("id", { ascending: false })
    .range(from, from + pageSize - 1);

  if (filters.linhVuc) query = query.eq("linh_vuc", filters.linhVuc);
  if (filters.donVi) query = query.eq("don_vi", filters.donVi);
  if (filters.trangThai) query = query.eq("trang_thai", filters.trangThai);

  // Strip characters that carry meaning in PostgREST's or() filter syntax.
  const search = filters.searchQuery?.replace(/[,()%*\\"]/g, " ").trim();
  if (search) query = query.or(`ten.ilike.%${search}%,tom_tat.ilike.%${search}%`);

  const { data, error, count } = await query;
  if (error) throw new AppError(error);
  const userId = getCurrentUserId();

  const total = count ?? 0;
  return {
    items: (data as InitiativeRow[]).map((row) => toInitiative(row, userId)),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export async function submitInitiative(formData: FormData): Promise<Initiative> {
  const fields: Record<string, string> = {};
  for (const [formKey, column] of Object.entries(INSERTABLE_FIELDS)) {
    const value = formData.get(formKey);
    if (typeof value === "string") fields[column] = value;
  }

  const row = await callWithSession<InitiativeRow>("submit_initiative", { p_data: fields });
  return toInitiative(row, getCurrentUserId());
}

export async function likeInitiative(id: number): Promise<Initiative> {
  const row = await callWithSession<InitiativeRow | null>("increment_interest", { p_id: id });
  if (!row || row.id == null) throw new Error("Không tìm thấy sáng kiến.");
  return toInitiative(row, getCurrentUserId());
}

async function callWithSession<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(fn, { p_token: requireSessionToken(), ...args });
  if (error) {
    handleSessionError(error.code);
    throw new AppError(error);
  }
  return data as T;
}
