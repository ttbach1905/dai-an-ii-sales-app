# HƯỚNG DẪN GO-LIVE & KIỂM THỬ UAT — PHẦN MỀM BÁN HÀNG 3D ĐẠI AN II (v2.0)

## GIAI ĐOẠN 1: KHỞI TẠO HẠ TẦNG SUPABASE (10 PHÚT)
1. Đăng ký / đăng nhập `https://supabase.com` → Tạo dự án mới (Region nên chọn **Singapore** để tốc độ tại Việt Nam < 40 ms).
2. Vào **SQL Editor → New Query**, chạy tuần tự 3 file trong thư mục `supabase/`:
   - `01_schema_rls.sql` (Tạo 9 bảng, hàm chống trùng Lock, chính sách bảo mật RLS 4 cấp, bật Realtime).
   - `02_seed_849_lots.sql` (Nạp đủ 849 lô PA 1 · P0 = 35 tr/m², 3 sàn mẫu F1A/F1B/F1C, gói CSBH Đợt 1).
   - `03_cron_and_golive_rpcs.sql` (Thêm RPC Hủy Lock, Chủ sàn xác nhận UNC).
3. Bật tự động nhả căn 30 phút:
   - Vào **Database → Extensions** → tìm `pg_cron` → bật **Enable**.
   - Vào **SQL Editor** chạy lệnh:
     `SELECT cron.schedule('daian2-auto-release-locks', '* * * * *', $$SELECT public.cron_release_expired_locks();$$);`
4. Tạo tài khoản Chủ đầu tư đầu tiên (của anh Bách):
   - Vào **Authentication → Users → Add user → Create new user** (nhập email + mật khẩu, tích chọn **Auto Confirm User**).
   - Vào **SQL Editor** chạy lệnh cuối trong file `03_cron_and_golive_rpcs.sql` (thay đúng email vừa tạo) để gán quyền `developer`.
5. Lấy 3 khóa kết nối tại **Project Settings → API**:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role secret` → `SUPABASE_SERVICE_ROLE_KEY` *(tuyệt đối không lộ ra trình duyệt)*

## GIAI ĐOẠN 2: ĐƯA ỨNG DỤNG LÊN VERCEL & TRỎ TÊN MIỀN (10 PHÚT)
1. Giải nén file ZIP và đẩy thư mục `dai-an-ii-sales-app` lên 1 kho lưu trữ GitHub riêng tư (Private Repository).
2. Đăng nhập `https://vercel.com` → **Add New Project** → Chọn repo vừa đẩy.
3. Ở mục **Environment Variables**, khai báo đủ 3 biến môi trường ở Bước 5 phía trên → bấm **Deploy**.
4. Sau 1–2 phút có link chạy thật (`https://ten-du-an.vercel.app`). Vào **Settings → Domains** gắn tên miền riêng (VD: `sales.daian2.vn`).

## GIAI ĐOẠN 3: CẤU HÌNH DỮ LIỆU THỰC & CẤP TÀI KHOẢN SÀN F1 (10 PHÚT)
1. Đăng nhập bằng tài khoản `developer` vừa tạo.
2. Bấm **`📥 Import Excel Giá`** → nạp file `2026-11-25_dai-an-ii_bang-gia-thap-tang-849-lo_PA1.xlsx` (nếu có điều chỉnh giá so với bản seed).
3. Bấm **`⚙ Sửa CSBH (3 PA)`** → chốt tỷ lệ chiết khấu, thời gian Lock (`30 phút`) và tiền đặt cọc chuẩn.
4. Bấm **`👥 Tài khoản / Sàn`** → tạo thêm các Sàn F1 thực tế → tạo tài khoản **GĐKD CĐT** và **Chủ Sàn** cho từng sàn (Chủ Sàn đăng nhập sẽ tự tạo tiếp tài khoản cho đội Sales của sàn mình).
5. Bấm **`📦 Chia giỏ Block`** → mở bán Đợt 1.1 (`OTM-3`) sang Bảng hàng chung hoặc gán Độc quyền cho từng Sàn F1.

## GIAI ĐOẠN 4: CHECKLIST KIỂM THỬ UAT TRƯỚC GIỜ G (BẮT BUỘC PASS 100%)
- [ ] **UAT-01 (Chống rò rỉ dữ liệu RLS):** Đăng nhập bằng tài khoản `Sales F1A` → Mở F12 Network tab → Kiểm tra API `/rest/v1/lots` không chứa các lô `HOLD_DEV` hay `EXCLUSIVE` của Sàn F1B; kiểm tra gọi `/rest/v1/lot_internal_pricing` trả về mảng rỗng `[]`.
- [ ] **UAT-02 (Chống trùng Lock 30'):** Mở 2 máy/2 tab ẩn danh (`Sales F1A` và `Sales F1B`) cùng chọn 1 lô Xanh lá trên Bảng chung và bấm Lock đồng thời → Đảm bảo chỉ đúng 1 máy báo thành công, máy còn lại nhận báo lỗi ngay lập tức và màu 3D chuyển Vàng cam sau < 1 giây.
- [ ] **UAT-03 (Tự động nhả căn hết hạn):** Sửa tạm `lock_duration_min = 5` (hoặc chỉnh `expires_at` trong DB lùi về quá khứ) → Đợi 1 phút → Xác nhận `pg_cron` tự trả lô về màu Xanh lá và ghi nhận `LOCK_EXPIRED`.
- [ ] **UAT-04 (Duyệt cọc 2 cấp):** `Sales` gửi cọc kèm mã UNC → `Chủ Sàn` thấy ở Hàng đợi và bấm **✔ XN UNC** → `GĐKD` bấm **✅ Duyệt** → Lô chuyển Đỏ trên toàn hệ thống và lên số tại Báo cáo Chốt ca.
- [ ] **UAT-05 (Phiếu tính giá 3 PA & In A4):** Sửa chiết khấu ở **`⚙ Sửa CSBH`** → Kiểm tra ngay lập tức máy của Sales mở Phiếu tính giá thấy chiết khấu mới và in ra khổ A4 không bị cắt chữ.
- [ ] **UAT-06 (Thiết bị thực chiến):** Test xoay sa bàn 3D và bấm chọn lô trên **iPad / Safari Mobile** dùng 4G để xác nhận tải nhanh (< 2 giây sau lần đầu cache).
