import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!me || !['sales_director', 'developer'].includes(me.role)) {
    return NextResponse.json({ error: 'Chỉ GĐKD hoặc Chủ đầu tư được ban hành CSBH' }, { status: 403 });
  }

  const b = await req.json();
  const sched: number[] = Array.isArray(b.std_schedule_pcts) ? b.std_schedule_pcts.map(Number) : [20, 15, 20, 20, 20, 5];
  const sum = sched.reduce((a, c) => a + c, 0);
  if (sched.length < 2 || Math.abs(sum - 100) > 0.01) {
    return NextResponse.json({ error: `Tổng tỷ lệ các đợt PA 1 phải bằng 100% (hiện tại ${sum}%)` }, { status: 400 });
  }

  await supabase.from('sales_policies').update({ is_active: false }).eq('is_active', true);

  const { data, error } = await supabase.from('sales_policies').insert({
    title: String(b.title || 'CSBH Đại An II').trim(),
    deposit_amount_tr: Number(b.deposit_amount_tr) || 100,
    lock_duration_min: Math.max(5, Math.min(120, Number(b.lock_duration_min) || 30)),
    std_discount_pct: Number(b.std_discount_pct) || 0,
    std_months: Number(b.std_months) || 12,
    std_schedule_pcts: sched,
    early_discount_pct: Number(b.early_discount_pct) || 0,
    early_first_pct: Number(b.early_first_pct) || 95,
    early_due_days: Number(b.early_due_days) || 15,
    bank_discount_pct: Number(b.bank_discount_pct) || 0,
    bank_loan_pct: Number(b.bank_loan_pct) || 70,
    bank_grace_months: Number(b.bank_grace_months) || 18,
    bank_ref_rate_pct: Number(b.bank_ref_rate_pct) || 9.5,
    bank_term_years: Number(b.bank_term_years) || 20,
    is_active: true,
    updated_by: user.id
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await supabase.from('lot_events').insert({
    user_id: user.id,
    event_type: 'POLICY_UPDATED',
    metadata: { title: data.title, lock_duration_min: data.lock_duration_min, std_discount_pct: data.std_discount_pct, early_discount_pct: data.early_discount_pct }
  });

  return NextResponse.json({ ok: true, policy: data });
}
