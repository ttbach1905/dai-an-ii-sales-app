import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!me || !['sales_director', 'developer'].includes(me.role)) {
    return NextResponse.json({ error: 'Chỉ GĐKD CĐT hoặc Chủ đầu tư được điều phối giỏ hàng' }, { status: 403 });
  }

  const { mode, block_code, lot_id, pool, exclusive_agency_id, exclusive_days } = await req.json();
  if (!['HOLD_DEV', 'COMMON', 'EXCLUSIVE'].includes(pool)) {
    return NextResponse.json({ error: 'Loại giỏ hàng không hợp lệ' }, { status: 400 });
  }
  if (pool === 'EXCLUSIVE' && !exclusive_agency_id) {
    return NextResponse.json({ error: 'Vui lòng chọn Sàn F1 nhận giỏ độc quyền' }, { status: 400 });
  }

  const expIso = pool === 'EXCLUSIVE'
    ? new Date(Date.now() + (Number(exclusive_days) || 14) * 86400000).toISOString()
    : null;

  const patch = {
    pool,
    exclusive_agency_id: pool === 'EXCLUSIVE' ? exclusive_agency_id : null,
    exclusive_expires_at: expIso,
    updated_at: new Date().toISOString()
  };

  let query = supabase.from('lots').update(patch).eq('status', 'AVAILABLE');
  if (mode === 'block' && block_code) {
    query = query.eq('block_code', block_code);
  } else if (lot_id) {
    query = query.eq('id', lot_id);
  } else {
    return NextResponse.json({ error: 'Thiếu block_code hoặc lot_id' }, { status: 400 });
  }

  const { data: updated, error } = await query.select('id, lot_code');
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await supabase.from('lot_events').insert({
    lot_id: lot_id || (updated && updated[0]?.id) || null,
    user_id: user.id,
    agency_id: pool === 'EXCLUSIVE' ? exclusive_agency_id : null,
    event_type: 'POOL_CHANGED',
    metadata: { mode, block_code, pool, count: updated?.length || 0, exclusive_days }
  });

  return NextResponse.json({ ok: true, count: updated?.length || 0 });
}
