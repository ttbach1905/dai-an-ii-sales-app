import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export async function GET() {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: me } = await supabase.from('profiles').select('role, agency_id').eq('id', user.id).single();
  if (!me || !['agency_admin', 'sales_director', 'developer'].includes(me.role)) {
    return NextResponse.json({ error: 'Không có quyền xem danh sách tài khoản' }, { status: 403 });
  }

  const admin = createAdminSupabase();
  let q = admin.from('profiles').select('id, full_name, phone, role, agency_id, is_active, created_at, agency:agencies(id, code, name)').order('created_at', { ascending: false });
  if (me.role === 'agency_admin') q = q.eq('agency_id', me.agency_id);

  const [{ data: profiles }, { data: agencies }] = await Promise.all([
    q,
    admin.from('agencies').select('id, code, name, brand_color, monthly_target_lots, is_active').order('code')
  ]);

  return NextResponse.json({ profiles: profiles || [], agencies: agencies || [], myRole: me.role, myAgencyId: me.agency_id });
}

export async function POST(req: NextRequest) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: me } = await supabase.from('profiles').select('role, agency_id').eq('id', user.id).single();
  if (!me || !['agency_admin', 'sales_director', 'developer'].includes(me.role)) {
    return NextResponse.json({ error: 'Không có quyền tạo tài khoản' }, { status: 403 });
  }

  const body = await req.json();
  const { email, password, full_name, phone, role, agency_id } = body;
  if (!email || !password || !full_name || !role) {
    return NextResponse.json({ error: 'Thiếu email, mật khẩu, họ tên hoặc vai trò' }, { status: 400 });
  }

  // Kiểm soát phân cấp tạo tài khoản
  let finalRole = role;
  let finalAgencyId = agency_id || null;
  if (me.role === 'agency_admin') {
    finalRole = 'sales';
    finalAgencyId = me.agency_id;
  } else if (me.role === 'sales_director' && role === 'developer') {
    return NextResponse.json({ error: 'GĐKD không được tạo tài khoản cấp Chủ đầu tư' }, { status: 403 });
  }

  if (['sales', 'agency_admin'].includes(finalRole) && !finalAgencyId) {
    return NextResponse.json({ error: 'Sales và Chủ sàn bắt buộc phải gắn với 1 Sàn F1' }, { status: 400 });
  }
  if (['sales_director', 'developer'].includes(finalRole)) {
    finalAgencyId = null;
  }

  const admin = createAdminSupabase();
  const { data: created, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  });
  if (authErr || !created.user) {
    return NextResponse.json({ error: authErr?.message || 'Lỗi tạo Auth User' }, { status: 400 });
  }

  const { error: profErr } = await admin.from('profiles').insert({
    id: created.user.id,
    full_name,
    phone: phone || null,
    role: finalRole,
    agency_id: finalAgencyId,
    is_active: true
  });
  if (profErr) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, id: created.user.id });
}
