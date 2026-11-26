-- ============================================================================
-- KĐT ĐẠI AN II · HỆ THỐNG BÁN HÀNG 3D ĐA PHÂN QUYỀN (PRODUCTION SCHEMA v2.0)
-- Database: PostgreSQL 15+ / Supabase (Auth + Realtime + pg_cron + RLS)
-- 4-Tier RBAC: sales | agency_admin (Chủ sàn) | sales_director (GĐKD CĐT) | developer (CĐT)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE user_role AS ENUM ('sales', 'agency_admin', 'sales_director', 'developer');
CREATE TYPE lot_pool AS ENUM ('HOLD_DEV', 'COMMON', 'EXCLUSIVE');
CREATE TYPE lot_status AS ENUM ('AVAILABLE', 'LOCKED', 'PENDING_DEPOSIT', 'DEPOSITED', 'CONTRACTED');
CREATE TYPE payment_plan AS ENUM ('STD', 'EARLY', 'BANK');

-- 1. AGENCIES (CÁC SÀN F1 ĐỘC LẬP)
CREATE TABLE public.agencies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  brand_color TEXT DEFAULT '#2563eb',
  monthly_target_lots INT DEFAULT 20,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. USER PROFILES (LIÊN KẾT SUPABASE AUTH)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  role user_role NOT NULL DEFAULT 'sales',
  agency_id UUID REFERENCES public.agencies(id),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT chk_agency_required CHECK (
    (role IN ('sales', 'agency_admin') AND agency_id IS NOT NULL) OR
    (role IN ('sales_director', 'developer'))
  )
);

-- 3. CHÍNH SÁCH BÁN HÀNG (CSBH · 3 PHƯƠNG ÁN THANH TOÁN ĐỘNG — GĐKD/CĐT CHỈNH ĐƯỢC)
CREATE TABLE public.sales_policies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  deposit_amount_tr NUMERIC(10,2) NOT NULL DEFAULT 100.00,
  lock_duration_min INT NOT NULL DEFAULT 30,
  -- PA 1: Tiến độ chuẩn
  std_discount_pct NUMERIC(5,2) NOT NULL DEFAULT 2.00,
  std_months INT NOT NULL DEFAULT 12,
  std_schedule_pcts INT[] NOT NULL DEFAULT ARRAY[20,15,20,20,20,5],
  -- PA 2: Thanh toán sớm
  early_discount_pct NUMERIC(5,2) NOT NULL DEFAULT 8.00,
  early_first_pct INT NOT NULL DEFAULT 95,
  early_due_days INT NOT NULL DEFAULT 15,
  -- PA 3: Vay Ngân hàng HTLS 0%
  bank_discount_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  bank_loan_pct INT NOT NULL DEFAULT 70,
  bank_grace_months INT NOT NULL DEFAULT 18,
  bank_ref_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 9.50,
  bank_term_years INT NOT NULL DEFAULT 20,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. LOTS (849 LÔ THẤP TẦNG — THÔNG TIN THƯƠNG MẠI CÔNG KHAI THEO RLS)
CREATE TABLE public.lots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lot_key TEXT UNIQUE NOT NULL,
  lot_code TEXT UNIQUE NOT NULL,
  block_code TEXT NOT NULL,
  product_class TEXT NOT NULL CHECK (product_class IN ('OTM', 'OLK', 'NV')),
  phase_code TEXT NOT NULL,
  land_area_m2 NUMERIC(10,2) NOT NULL,
  build_area_m2 NUMERIC(10,2) NOT NULL,
  floors INT NOT NULL,
  gfa_m2 NUMERIC(10,2) NOT NULL,
  road_tier TEXT NOT NULL,
  is_corner BOOLEAN DEFAULT FALSE,
  view_tier TEXT NOT NULL,
  facing_dir TEXT NOT NULL,
  feng_shui TEXT NOT NULL,
  pool lot_pool NOT NULL DEFAULT 'HOLD_DEV',
  exclusive_agency_id UUID REFERENCES public.agencies(id),
  exclusive_expires_at TIMESTAMPTZ,
  assigned_rep_id UUID REFERENCES public.profiles(id),
  status lot_status NOT NULL DEFAULT 'AVAILABLE',
  listed_unit_price_tr NUMERIC(10,2) NOT NULL,
  listed_total_price_ty NUMERIC(12,4) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. DỮ LIỆU ĐỊNH GIÁ & RỦI RO NỘI BỘ CĐT (CHỈ developer ĐƯỢC ĐỌC)
CREATE TABLE public.lot_internal_pricing (
  lot_id UUID PRIMARY KEY REFERENCES public.lots(id) ON DELETE CASCADE,
  base_p0_tr NUMERIC(10,2) NOT NULL DEFAULT 35.00,
  build_unit_tr NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  k1_class NUMERIC(6,4) NOT NULL,
  k2_road NUMERIC(6,4) NOT NULL,
  k3_corner NUMERIC(6,4) NOT NULL,
  k4_view NUMERIC(6,4) NOT NULL,
  k5_dir NUMERIC(6,4) NOT NULL,
  k6_area NUMERIC(6,4) NOT NULL,
  k7_risk NUMERIC(6,4) NOT NULL,
  k8_phase NUMERIC(6,4) NOT NULL,
  price_adjust_mult NUMERIC(6,4) NOT NULL DEFAULT 1.0000,
  risk_notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. LỊCH SỬ PHIÊN BẢN BẢNG GIÁ (IMPORT EXCEL)
CREATE TABLE public.price_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  note TEXT NOT NULL,
  lots_updated INT NOT NULL,
  delta_revenue_ty NUMERIC(12,4) NOT NULL DEFAULT 0,
  imported_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. LOCK CĂN ĐẾM NGƯỢC (CHỐNG TRÙNG CỌC TUYỆT ĐỐI)
CREATE TABLE public.lot_locks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lot_id UUID NOT NULL REFERENCES public.lots(id),
  agency_id UUID NOT NULL REFERENCES public.agencies(id),
  sales_id UUID NOT NULL REFERENCES public.profiles(id),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  released_at TIMESTAMPTZ,
  release_reason TEXT CHECK (release_reason IN ('CONVERTED_DEPOSIT', 'MANUAL_CANCEL', 'DIRECTOR_FORCE', 'AUTO_EXPIRED')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX uq_active_lot_lock ON public.lot_locks (lot_id) WHERE is_active = TRUE;

-- 8. HỒ SƠ ĐẶT CỌC (DUYỆT 2 CẤP: CHỦ SÀN -> GĐKD CĐT)
CREATE TABLE public.deposits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lot_id UUID NOT NULL REFERENCES public.lots(id),
  lock_id UUID REFERENCES public.lot_locks(id),
  agency_id UUID NOT NULL REFERENCES public.agencies(id),
  sales_id UUID NOT NULL REFERENCES public.profiles(id),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  payment_plan payment_plan NOT NULL DEFAULT 'STD',
  deposit_amount_tr NUMERIC(10,2) NOT NULL DEFAULT 100.00,
  unc_code TEXT NOT NULL,
  unc_image_url TEXT,
  agency_verified_by UUID REFERENCES public.profiles(id),
  agency_verified_at TIMESTAMPTZ,
  director_approved_by UUID REFERENCES public.profiles(id),
  director_approved_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reject_note TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. AUDIT & DEMAND EVENTS (NUÔI DEMAND HEATMAP & BÁO CÁO CHỐT NGÀY)
CREATE TABLE public.lot_events (
  id BIGSERIAL PRIMARY KEY,
  lot_id UUID REFERENCES public.lots(id),
  user_id UUID REFERENCES public.profiles(id),
  agency_id UUID REFERENCES public.agencies(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('VIEW_3D','QUOTE_GENERATED','LOCK_CREATED','LOCK_EXPIRED','LOCK_CANCELLED','DEPOSIT_SUBMITTED','DEPOSIT_APPROVED','DEPOSIT_REJECTED','POOL_CHANGED','PRICE_IMPORTED','POLICY_UPDATED')),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 10. ATOMIC RPCs
CREATE OR REPLACE FUNCTION public.rpc_lock_lot(
  p_lot_id UUID, p_customer_name TEXT, p_customer_phone TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_prof public.profiles%ROWTYPE;
  v_lot public.lots%ROWTYPE;
  v_lock_min INT;
  v_exp TIMESTAMPTZ;
  v_lock_id UUID;
BEGIN
  SELECT * INTO v_prof FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
  IF NOT FOUND OR v_prof.role NOT IN ('sales', 'agency_admin') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Không có quyền Lock căn');
  END IF;

  SELECT * INTO v_lot FROM public.lots WHERE id = p_lot_id FOR UPDATE;
  IF NOT FOUND OR v_lot.status <> 'AVAILABLE' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Căn đã có người giữ chỗ hoặc không còn khả dụng');
  END IF;
  IF v_lot.pool = 'HOLD_DEV' OR (v_lot.pool = 'EXCLUSIVE' AND v_lot.exclusive_agency_id <> v_prof.agency_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Căn không thuộc giỏ hàng của sàn bạn');
  END IF;

  SELECT COALESCE(lock_duration_min, 30) INTO v_lock_min FROM public.sales_policies WHERE is_active = TRUE ORDER BY updated_at DESC LIMIT 1;
  v_exp := now() + make_interval(mins => COALESCE(v_lock_min, 30));

  UPDATE public.lots SET status = 'LOCKED', updated_at = now() WHERE id = p_lot_id;
  INSERT INTO public.lot_locks (lot_id, agency_id, sales_id, customer_name, customer_phone, expires_at)
  VALUES (p_lot_id, v_prof.agency_id, v_prof.id, p_customer_name, p_customer_phone, v_exp)
  RETURNING id INTO v_lock_id;

  INSERT INTO public.lot_events (lot_id, user_id, agency_id, event_type, metadata)
  VALUES (p_lot_id, v_prof.id, v_prof.agency_id, 'LOCK_CREATED', jsonb_build_object('lock_id', v_lock_id, 'expires_at', v_exp));

  RETURN jsonb_build_object('ok', true, 'lock_id', v_lock_id, 'expires_at', v_exp);
END; $$;

CREATE OR REPLACE FUNCTION public.rpc_submit_deposit(
  p_lot_id UUID, p_unc_code TEXT, p_plan payment_plan DEFAULT 'STD'
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_prof public.profiles%ROWTYPE;
  v_lock public.lot_locks%ROWTYPE;
  v_dep_tr NUMERIC(10,2);
  v_dep_id UUID;
BEGIN
  SELECT * INTO v_prof FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
  SELECT * INTO v_lock FROM public.lot_locks WHERE lot_id = p_lot_id AND is_active = TRUE FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Không tìm thấy Lock hợp lệ');
  END IF;
  IF v_prof.role = 'sales' AND v_lock.sales_id <> v_prof.id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Chỉ người đang Lock hoặc Chủ sàn mới được gửi cọc');
  END IF;

  SELECT COALESCE(deposit_amount_tr, 100) INTO v_dep_tr FROM public.sales_policies WHERE is_active = TRUE ORDER BY updated_at DESC LIMIT 1;

  UPDATE public.lot_locks SET is_active = FALSE, released_at = now(), release_reason = 'CONVERTED_DEPOSIT' WHERE id = v_lock.id;
  UPDATE public.lots SET status = 'PENDING_DEPOSIT', updated_at = now() WHERE id = p_lot_id;

  INSERT INTO public.deposits (lot_id, lock_id, agency_id, sales_id, customer_name, customer_phone, payment_plan, deposit_amount_tr, unc_code, agency_verified_by, agency_verified_at)
  VALUES (p_lot_id, v_lock.id, v_lock.agency_id, v_lock.sales_id, v_lock.customer_name, v_lock.customer_phone, p_plan, COALESCE(v_dep_tr, 100), p_unc_code,
          CASE WHEN v_prof.role = 'agency_admin' THEN v_prof.id ELSE NULL END,
          CASE WHEN v_prof.role = 'agency_admin' THEN now() ELSE NULL END)
  RETURNING id INTO v_dep_id;

  INSERT INTO public.lot_events (lot_id, user_id, agency_id, event_type, metadata)
  VALUES (p_lot_id, v_prof.id, v_lock.agency_id, 'DEPOSIT_SUBMITTED', jsonb_build_object('deposit_id', v_dep_id, 'unc_code', p_unc_code));

  RETURN jsonb_build_object('ok', true, 'deposit_id', v_dep_id);
END; $$;

CREATE OR REPLACE FUNCTION public.rpc_approve_deposit(
  p_deposit_id UUID, p_approve BOOLEAN, p_note TEXT DEFAULT ''
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_prof public.profiles%ROWTYPE;
  v_dep public.deposits%ROWTYPE;
BEGIN
  SELECT * INTO v_prof FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
  IF NOT FOUND OR v_prof.role NOT IN ('sales_director', 'developer') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Chỉ GĐKD CĐT hoặc Chủ đầu tư được duyệt cọc chính thức');
  END IF;

  SELECT * INTO v_dep FROM public.deposits WHERE id = p_deposit_id AND status = 'PENDING' FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Hồ sơ cọc không tồn tại hoặc đã xử lý');
  END IF;

  IF p_approve THEN
    UPDATE public.deposits SET status = 'APPROVED', director_approved_by = v_prof.id, director_approved_at = now() WHERE id = p_deposit_id;
    UPDATE public.lots SET status = 'DEPOSITED', updated_at = now() WHERE id = v_dep.lot_id;
    INSERT INTO public.lot_events (lot_id, user_id, agency_id, event_type, metadata)
    VALUES (v_dep.lot_id, v_prof.id, v_dep.agency_id, 'DEPOSIT_APPROVED', jsonb_build_object('deposit_id', p_deposit_id));
  ELSE
    UPDATE public.deposits SET status = 'REJECTED', reject_note = p_note, director_approved_by = v_prof.id, director_approved_at = now() WHERE id = p_deposit_id;
    UPDATE public.lots SET status = 'AVAILABLE', updated_at = now() WHERE id = v_dep.lot_id;
    INSERT INTO public.lot_events (lot_id, user_id, agency_id, event_type, metadata)
    VALUES (v_dep.lot_id, v_prof.id, v_dep.agency_id, 'DEPOSIT_REJECTED', jsonb_build_object('deposit_id', p_deposit_id, 'note', p_note));
  END IF;

  RETURN jsonb_build_object('ok', true);
END; $$;

CREATE OR REPLACE FUNCTION public.cron_release_expired_locks() RETURNS INT LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_cnt INT := 0; v_rec RECORD;
BEGIN
  FOR v_rec IN SELECT id, lot_id, agency_id, sales_id FROM public.lot_locks WHERE is_active = TRUE AND expires_at <= now() FOR UPDATE SKIP LOCKED LOOP
    UPDATE public.lot_locks SET is_active = FALSE, released_at = now(), release_reason = 'AUTO_EXPIRED' WHERE id = v_rec.id;
    UPDATE public.lots SET status = 'AVAILABLE', updated_at = now() WHERE id = v_rec.lot_id AND status = 'LOCKED';
    INSERT INTO public.lot_events (lot_id, user_id, agency_id, event_type) VALUES (v_rec.lot_id, v_rec.sales_id, v_rec.agency_id, 'LOCK_EXPIRED');
    v_cnt := v_cnt + 1;
  END LOOP;
  RETURN v_cnt;
END; $$;

-- 11. ROW-LEVEL SECURITY (RLS)
ALTER TABLE public.lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lot_internal_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lot_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_versions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cur_user_role() RETURNS user_role LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT role FROM public.profiles WHERE id = auth.uid(); $$;
CREATE OR REPLACE FUNCTION public.cur_user_agency() RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT agency_id FROM public.profiles WHERE id = auth.uid(); $$;

CREATE POLICY pol_select_all ON public.sales_policies FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY pol_manage_dir_dev ON public.sales_policies FOR ALL USING (public.cur_user_role() IN ('sales_director', 'developer'));

CREATE POLICY pv_dir_dev ON public.price_versions FOR ALL USING (public.cur_user_role() IN ('sales_director', 'developer'));

CREATE POLICY lots_select_dir_dev ON public.lots FOR SELECT USING (public.cur_user_role() IN ('sales_director', 'developer'));
CREATE POLICY lots_update_dir_dev ON public.lots FOR UPDATE USING (public.cur_user_role() IN ('sales_director', 'developer'));
CREATE POLICY lots_select_agency ON public.lots FOR SELECT USING (
  public.cur_user_role() IN ('sales', 'agency_admin')
  AND (pool = 'COMMON' OR (pool = 'EXCLUSIVE' AND exclusive_agency_id = public.cur_user_agency()))
);

CREATE POLICY internal_pricing_dev_only ON public.lot_internal_pricing FOR ALL USING (public.cur_user_role() = 'developer');

CREATE POLICY locks_select_policy ON public.lot_locks FOR SELECT USING (
  public.cur_user_role() IN ('sales_director', 'developer')
  OR (public.cur_user_role() = 'agency_admin' AND agency_id = public.cur_user_agency())
  OR (public.cur_user_role() = 'sales' AND sales_id = auth.uid())
);

CREATE POLICY deposits_select_policy ON public.deposits FOR SELECT USING (
  public.cur_user_role() IN ('sales_director', 'developer')
  OR (public.cur_user_role() = 'agency_admin' AND agency_id = public.cur_user_agency())
  OR (public.cur_user_role() = 'sales' AND sales_id = auth.uid())
);

-- Enable Realtime on lots & lot_locks & sales_policies
ALTER PUBLICATION supabase_realtime ADD TABLE public.lots;
ALTER PUBLICATION supabase_realtime ADD TABLE public.lot_locks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sales_policies;
