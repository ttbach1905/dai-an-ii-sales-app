-- ============================================================================
-- BƯỚC 3 GO-LIVE: BỔ SUNG RPC HỦY LOCK, XÁC NHẬN UNC, PHÂN BỔ BLOCK & PG_CRON
-- Chạy file này trong Supabase SQL Editor sau 01_schema_rls.sql & 02_seed_849_lots.sql
-- ============================================================================

-- 1. RPC Hủy Lock (Sales tự hủy của mình / Chủ sàn hủy của sàn / GĐKD-CĐT cưỡng chế)
CREATE OR REPLACE FUNCTION public.rpc_cancel_lock(
  p_lot_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_prof public.profiles%ROWTYPE;
  v_lock public.lot_locks%ROWTYPE;
  v_reason TEXT;
BEGIN
  SELECT * INTO v_prof FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'Không tìm thấy hồ sơ người dùng'); END IF;

  SELECT * INTO v_lock FROM public.lot_locks WHERE lot_id = p_lot_id AND is_active = TRUE FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'Lô này hiện không có Lock đang hoạt động'); END IF;

  IF v_prof.role = 'sales' AND v_lock.sales_id <> v_prof.id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bạn chỉ được hủy Lock do chính mình tạo');
  ELSIF v_prof.role = 'agency_admin' AND v_lock.agency_id <> v_prof.agency_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Chủ sàn chỉ được hủy Lock của nhân viên thuộc sàn mình');
  END IF;

  v_reason := CASE WHEN v_prof.role IN ('sales_director', 'developer') THEN 'DIRECTOR_FORCE' ELSE 'MANUAL_CANCEL' END;

  UPDATE public.lot_locks SET is_active = FALSE, released_at = now(), release_reason = v_reason WHERE id = v_lock.id;
  UPDATE public.lots SET status = 'AVAILABLE', updated_at = now() WHERE id = p_lot_id AND status = 'LOCKED';

  INSERT INTO public.lot_events (lot_id, user_id, agency_id, event_type, metadata)
  VALUES (p_lot_id, v_prof.id, v_lock.agency_id, 'LOCK_CANCELLED', jsonb_build_object('reason', v_reason, 'lock_id', v_lock.id));

  RETURN jsonb_build_object('ok', true);
END; $$;

-- 2. RPC Chủ Sàn xác nhận sơ bộ UNC trước khi chuyển GĐKD CĐT duyệt
CREATE OR REPLACE FUNCTION public.rpc_agency_verify_deposit(
  p_deposit_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_prof public.profiles%ROWTYPE;
  v_dep public.deposits%ROWTYPE;
BEGIN
  SELECT * INTO v_prof FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
  IF NOT FOUND OR v_prof.role NOT IN ('agency_admin', 'sales_director', 'developer') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Không có quyền xác nhận UNC');
  END IF;

  SELECT * INTO v_dep FROM public.deposits WHERE id = p_deposit_id AND status = 'PENDING' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'Hồ sơ cọc không tồn tại hoặc đã duyệt'); END IF;

  IF v_prof.role = 'agency_admin' AND v_dep.agency_id <> v_prof.agency_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Không thể xác nhận hồ sơ của sàn khác');
  END IF;

  UPDATE public.deposits SET agency_verified_by = v_prof.id, agency_verified_at = now() WHERE id = p_deposit_id;
  RETURN jsonb_build_object('ok', true);
END; $$;

-- 3. Bật pg_cron tự động nhả căn quá hạn Lock mỗi 1 phút (Chạy nếu Supabase đã bật pg_cron extension)
-- Lưu ý: Vào Supabase Dashboard -> Database -> Extensions -> bật 'pg_cron' trước khi bỏ comment 2 dòng dưới:
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- SELECT cron.schedule('daian2-auto-release-locks', '* * * * *', $$SELECT public.cron_release_expired_locks();$$);

-- 4. LỆNH MẪU PHONG QUYỀN CHỦ ĐẦU TƯ (DEVELOPER) CHO TÀI KHOẢN ĐẦU TIÊN CỦA ANH BÁCH:
-- Sau khi tạo user đầu tiên tại Supabase -> Authentication -> Users, thay email và chạy 1 lần:
/*
INSERT INTO public.profiles (id, full_name, phone, role, agency_id)
SELECT id, 'Anh Bách (Chủ đầu tư)', '0900000000', 'developer', NULL
FROM auth.users WHERE email = 'email-cua-anh@congty.vn'
ON CONFLICT (id) DO UPDATE SET role = 'developer', agency_id = NULL, is_active = TRUE;
*/
