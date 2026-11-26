import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function GET() {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: prof } = await supabase.from('profiles').select('role, full_name').eq('id', user.id).single();
  if (!prof || !['sales_director', 'developer'].includes(prof.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [{ data: lots }, { data: agencies }, { data: deposits }, { data: locks }, { data: events }] = await Promise.all([
    supabase.from('lots').select('id, lot_code, block_code, product_class, pool, status, exclusive_agency_id, listed_total_price_ty'),
    supabase.from('agencies').select('id, code, name'),
    supabase.from('deposits').select('id, lot_id, agency_id, customer_name, unc_code, status, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('lot_locks').select('id, lot_id, agency_id, customer_name, expires_at').eq('is_active', true),
    supabase.from('lot_events').select('id, event_type, agency_id, metadata, created_at').order('created_at', { ascending: false }).limit(50)
  ]);

  return NextResponse.json({
    generated_at: new Date().toISOString(),
    generated_by: prof.full_name,
    summary: {
      total_lots: lots?.length || 0,
      open_lots: (lots || []).filter(l => l.pool !== 'HOLD_DEV').length,
      deposited_lots: (lots || []).filter(l => l.status === 'DEPOSITED').length,
      pending_deposits: (deposits || []).filter(d => d.status === 'PENDING').length,
      active_locks: locks?.length || 0
    },
    agencies, deposits, locks, events
  });
}
