import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!me || !['sales_director', 'developer'].includes(me.role)) {
    return NextResponse.json({ error: 'Chỉ GĐKD hoặc CĐT được thêm Sàn F1' }, { status: 403 });
  }

  const { code, name, brand_color, monthly_target_lots } = await req.json();
  if (!code || !name) return NextResponse.json({ error: 'Thiếu mã sàn hoặc tên sàn' }, { status: 400 });

  const admin = createAdminSupabase();
  const { data, error } = await admin.from('agencies').insert({
    code: String(code).trim().toUpperCase(),
    name: String(name).trim(),
    brand_color: brand_color || '#2563eb',
    monthly_target_lots: Number(monthly_target_lots) || 20
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, agency: data });
}
