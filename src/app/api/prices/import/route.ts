import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { createServerSupabase } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: prof } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!prof || !['sales_director', 'developer'].includes(prof.role)) {
    return NextResponse.json({ error: 'Chỉ GĐKD hoặc Chủ đầu tư được Import bảng giá' }, { status: 403 });
  }

  const form = await req.formData();
  const file = form.get('file') as File | null;
  const note = String(form.get('note') || 'Import bảng giá Excel');
  if (!file) return NextResponse.json({ error: 'Thiếu file Excel/CSV' }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  const wb = XLSX.read(buf, { type: 'buffer' });
  const sheetName = wb.SheetNames.includes('3_Bang_Gia_849_Lo') ? '3_Bang_Gia_849_Lo' : wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: '' });

  const { data: existingLots } = await supabase.from('lots').select('id, lot_code, lot_key, land_area_m2, listed_total_price_ty');
  const lotMap = new Map<string, { id: string; land_area_m2: number; listed_total_price_ty: number }>();
  (existingLots || []).forEach(l => {
    lotMap.set(l.lot_code.toUpperCase(), l);
    lotMap.set(l.lot_key.toUpperCase(), l);
  });

  let updated = 0;
  let deltaTy = 0;

  for (const r of rows) {
    const code = String(r['Mã lô'] || r['Ma_Lo'] || r['lot_code'] || '').trim().toUpperCase();
    const rawUnit = Number(r['Đơn giá đất (tr/m²)'] || r['Don_Gia_Dat_tr_m2'] || r['unit_price_tr'] || 0);
    const hit = lotMap.get(code);
    if (!hit || !rawUnit || Number.isNaN(rawUnit) || rawUnit <= 0) continue;

    const newTotalTy = Number(((hit.land_area_m2 * rawUnit) / 1000).toFixed(4));
    deltaTy += newTotalTy - Number(hit.listed_total_price_ty);

    await supabase.from('lots').update({
      listed_unit_price_tr: Number(rawUnit.toFixed(2)),
      listed_total_price_ty: newTotalTy,
      updated_at: new Date().toISOString()
    }).eq('id', hit.id);
    updated++;
  }

  if (updated > 0) {
    await supabase.from('price_versions').insert({
      note, lots_updated: updated, delta_revenue_ty: Number(deltaTy.toFixed(4)), imported_by: user.id
    });
    await supabase.from('lot_events').insert({
      user_id: user.id, event_type: 'PRICE_IMPORTED', metadata: { note, updated, deltaTy }
    });
  }

  return NextResponse.json({ ok: true, updated, deltaTy: Number(deltaTy.toFixed(2)) });
}
