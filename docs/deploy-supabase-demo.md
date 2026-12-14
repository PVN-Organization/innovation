# Deploy bản demo: Vercel + Supabase (không cần backend)

Bản demo chạy frontend trên Vercel và gọi Supabase trực tiếp. Thư mục `backend/` (FastAPI) giữ nguyên, sau demo chỉ cần đổi lại `NEXT_PUBLIC_DATA_SOURCE=api`.

| Chức năng | Chế độ `supabase` (demo) | Chế độ `api` (FastAPI) |
|---|---|---|
| Đăng nhập | Email + mật khẩu trong bảng `app_users` | Azure AD SSO |
| Quản lý tài khoản | Admin thêm, sửa, khóa, xóa ngay trong app | Azure AD |
| Danh sách, gửi sáng kiến, quan tâm | Supabase (hàm RPC) | FastAPI + PostgreSQL |
| Xuất DOCX | Tạo ngay trên trình duyệt (cùng file mẫu) | FastAPI tạo |
| Đính kèm file, audit log | Chưa có | Có |

## 1. Lấy thông tin kết nối Supabase

Chỉ cần 2 giá trị, lấy trong dashboard Supabase:

- **Project URL**: `https://<project-ref>.supabase.co` (nút **Connect**, hoặc **Project Settings → Data API**).
- **Publishable key** (`sb_publishable_...`) hoặc **anon key** (legacy, chuỗi `eyJ...`): **Project Settings → API Keys**.

Không dùng `service_role` / secret key và mật khẩu database cho frontend. Các biến `NEXT_PUBLIC_*` được gửi xuống trình duyệt.

## 2. Tạo bảng (SQL Editor)

Chạy lần lượt các file trong `supabase/migrations/` theo thứ tự tên file. Mỗi file chỉ chạy **một lần**.

| File | Nội dung |
|---|---|
| `20261214000000_demo_initiatives.sql` | Bảng `initiatives` (bản đầu, đăng nhập bằng Supabase Auth) |
| `20261214010000_app_users.sql` | Chuyển sang tài khoản trong bảng `app_users`, quản lý trong app, và tạo admin đầu tiên |
| `supabase/seed.sql` | 10 sáng kiến mẫu (tùy chọn, chỉ chạy một lần, chạy lại sẽ bị trùng) |

- **Đã chạy file `20261214000000` và `seed.sql` rồi:** chỉ cần chạy thêm `20261214010000_app_users.sql`. Sáng kiến đã có được giữ nguyên.
- **Project mới:** chạy `20261214000000` → `20261214010000` → `seed.sql`.

Nếu project còn tài khoản tạo ở **Authentication → Users** theo hướng dẫn cũ, có thể xóa đi vì app không dùng tới nữa.

## 3. Tài khoản

- Admin đầu tiên do migration tạo sẵn: **`admin@demo.local` / `Admin@123`**.
- Đăng nhập bằng tài khoản này → **Quản trị** → khối **Quản lý người dùng** (cuối trang):
  - **Đổi ngay mật khẩu admin**: nhập vào ô "Mật khẩu mới" ở dòng của mình rồi bấm **Lưu**.
  - **Thêm người dùng**: email, họ tên, mật khẩu (≥ 6 ký tự), vai trò (Người dùng / Quản trị viên).
  - Ở từng dòng: đổi vai trò, khóa/mở tài khoản (ô "Hoạt động"), đặt lại mật khẩu, xóa.
- Admin không tự hạ quyền, tự khóa hay tự xóa chính mình được, để tránh mất quyền quản trị.
- Đổi mật khẩu hoặc khóa tài khoản sẽ đăng xuất tài khoản đó trên mọi máy. Phiên đăng nhập hết hạn sau 8 giờ.
- Xóa tài khoản không xóa sáng kiến người đó đã gửi.

## 4. Deploy lên Vercel

1. Import repo, đặt **Root Directory** = `frontend`. `frontend/vercel.json` đã đặt build command là `next build`.
2. **Environment Variables**:

   | Biến | Giá trị |
   |---|---|
   | `NEXT_PUBLIC_DATA_SOURCE` | `supabase` |
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL ở bước 1 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable / anon key ở bước 1 |

3. Deploy. Đổi biến môi trường xong phải **Redeploy**, vì các biến `NEXT_PUBLIC_*` được gắn vào lúc build.

Chạy thử ở máy: tạo `frontend/.env.local` với 3 biến trên rồi chạy `npm run dev`.

## 5. Quay về FastAPI sau demo

Đặt `NEXT_PUBLIC_DATA_SOURCE=api` (hoặc xóa biến) cùng `NEXT_PUBLIC_API_URL`, rồi chạy `docker compose up --build`. Dữ liệu nhập trong lúc demo nằm ở Supabase. Nếu cần giữ thì xuất bảng `initiatives` ra CSV và nhập vào PostgreSQL của backend (các cột trùng tên, trừ `created_by`).

## Bảo mật (đã kiểm tra trên PostgreSQL 16 + PostgREST)

- Trình duyệt chỉ có anon key. Nó **không đọc được** bảng `app_users` / `app_sessions` và không ghi thẳng được vào `initiatives`. Mọi thao tác đi qua hàm RPC, kèm token phiên do `app_login()` cấp.
- Mật khẩu lưu dạng băm bcrypt (`pgcrypto`), không lưu bản gốc.
- **Khách**: chỉ xem danh sách.
- **Người dùng**: gửi sáng kiến (trạng thái, điểm, giải thưởng, lượt quan tâm và người tạo do server đặt) và bấm "Quan tâm" (mỗi lần +1).
- **Quản trị viên**: thêm quyền quản lý tài khoản. Các thao tác duyệt và chấm điểm trên giao diện hiện vẫn chỉ đổi ở client, giống bản FastAPI.
- Đây là cơ chế cho bản demo. Không có giới hạn số lần thử mật khẩu, không có email khôi phục mật khẩu.
