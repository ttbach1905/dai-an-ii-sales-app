import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET() {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // RLS tự động giới hạn theo đúng vai trò (sales / agency_admin / sales_director / developer)
  const [{ data: deposits }, { data: locks }] = await Promise.all([
    supabase.from('deposits')
      .select('id, lot_id, agency_id, sales_id, customer_name, customer_phone, payment_plan, deposit_amount_tr, unc_code, agency_verified_at, status, created_at, lot:lots(lot_code, listed_total_price_ty), agency:agencies(code, name)')
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false }),
    supabase.from('lot_locks')
      .select('id, lot_id, agency_id, sales_id, customer_name, customer_phone, expires_at, lot:lots(lot_code, listed_total_price_ty), agency:agencies(code, name)')
      .eq('is_active', true)
      .order('expires_at', { ascending: true })
  ]);

  return NextResponse.json({ deposits: deposits || [], locks: locks || [] });
}

export async function POST(req: NextRequest) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { action, deposit_id, lot_id, note } = await req.json();

  if (action === 'agency_verify' && deposit_id) {
    const { data, error } = await supabase.rpc('rpc_agency_verify_deposit', { p_deposit_id: deposit_id });
    if (error || !data?.ok) return NextResponse.json({ error: data?.error || error?.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if ((action === 'approve' || action === 'reject') && deposit_id) {
    const { data, error } = await supabase.rpc('rpc_approve_deposit', {
      p_deposit_id: deposit_id, p_approve: action === 'approve', p_note: note || ''
    });
    if (error || !data?.ok) return NextResponse.json({ error: data?.error || error?.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (action === 'cancel_lock' && lot_id) {
    const { data, error } = await supabase.rpc('rpc_cancel_lock', { p_lot_id: lot_id });
    if (error || !data?.ok) return NextResponse.json({ error: data?.error || error?.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Action không hợp lệ' }, { status: 400 });
}
