export type UserRole = 'sales' | 'agency_admin' | 'sales_director' | 'developer';
export type LotPool = 'HOLD_DEV' | 'COMMON' | 'EXCLUSIVE';
export type LotStatus = 'AVAILABLE' | 'LOCKED' | 'PENDING_DEPOSIT' | 'DEPOSITED' | 'CONTRACTED';
export type PaymentPlanCode = 'STD' | 'EARLY' | 'BANK';

export interface UserProfile {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  agency_id: string | null;
  agency?: { id: string; code: string; name: string; brand_color: string } | null;
}

export interface LotPublic {
  id: string;
  lot_key: string;
  lot_code: string;
  block_code: string;
  product_class: 'OTM' | 'OLK' | 'NV';
  phase_code: string;
  land_area_m2: number;
  build_area_m2: number;
  floors: number;
  gfa_m2: number;
  road_tier: string;
  is_corner: boolean;
  view_tier: string;
  facing_dir: string;
  feng_shui: string;
  pool: LotPool;
  exclusive_agency_id: string | null;
  exclusive_expires_at: string | null;
  assigned_rep_id: string | null;
  status: LotStatus;
  listed_unit_price_tr: number;
  listed_total_price_ty: number;
}

export interface SalesPolicy {
  id: string;
  title: string;
  deposit_amount_tr: number;
  lock_duration_min: number;
  std_discount_pct: number;
  std_months: number;
  std_schedule_pcts: number[];
  early_discount_pct: number;
  early_first_pct: number;
  early_due_days: number;
  bank_discount_pct: number;
  bank_loan_pct: number;
  bank_grace_months: number;
  bank_ref_rate_pct: number;
  bank_term_years: number;
}
