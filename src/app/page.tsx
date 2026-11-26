'use client';
import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';
import QuotationModal from '@/components/QuotationModal';
import ExcelImportModal from '@/components/ExcelImportModal';
import PolicyModal from '@/components/PolicyModal';
import AllocationModal from '@/components/AllocationModal';
import AdminUsersModal from '@/components/AdminUsersModal';
import DepositQueueModal from '@/components/DepositQueueModal';
import DailyReportModal from '@/components/DailyReportModal';
import type { LotPublic, SalesPolicy, UserProfile } from '@/lib/types';

const Scene3D = dynamic(() => import('@/components/Scene3D'), { ssr: false });

export default function SalesPlatformPage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [lots, setLots] = useState<LotPublic[]>([]);
  const [agencies, setAgencies] = useState<{ id: string; code: string; name: string }[]>([]);
  const [policy, setPolicy] = useState<SalesPolicy | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [uncCode, setUncCode] = useState('');
  const [modal, setModal] = useState<null | 'quote' | 'import' | 'policy' | 'alloc' | 'users' | 'queue' | 'report'>(null);

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [{ data: p }, { data: ls }, { data: pol }, { data: ags }] = await Promise.all([
      supabase.from('profiles').select('*, agency:agencies(id,code,name,brand_color)').eq('id', user.id).single(),
      supabase.from('lots').select('*').order('lot_code'),
      supabase.from('sales_policies').select('*').eq('is_active', true).order('updated_at', { ascending: false }).limit(1).single(),
      supabase.from('agencies').select('id, code, name').order('code')
    ]);
    if (p) setProfile(p as UserProfile);
    if (ls) setLots(ls as LotPublic[]);
    if (pol) setPolicy(pol as SalesPolicy);
    if (ags) setAgencies(ags);
  }, [supabase]);

  useEffect(() => {
    loadData();
    const ch = supabase.channel('daian2-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lots' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lot_locks' }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales_policies' }, () => loadData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [loadData, supabase]);

  const selLot = lots.find(l => l.lot_key === selectedKey) || null;

  async function handleLock() {
    if (!selLot) return;
    const { data, error } = await supabase.rpc('rpc_lock_lot', {
      p_lot_id: selLot.id,
      p_customer_name: custName || 'Khách hàng tiềm năng',
      p_customer_phone: custPhone || ''
    });
    if (error || !data?.ok) alert(data?.error || error?.message || 'Lock thất bại');
    else { alert(`🔒 Đã Lock thành công ${selLot.lot_code} trong ${policy?.lock_duration_min || 30} phút!`); loadData(); }
  }

  async function handleSubmitDeposit() {
    if (!selLot) return;
    const { data, error } = await supabase.rpc('rpc_submit_deposit', {
      p_lot_id: selLot.id, p_unc_code: uncCode || 'UNC-MANUAL', p_plan: 'STD'
    });
    if (error || !data?.ok) alert(data?.error || error?.message || 'Gửi cọc thất bại');
    else { alert('💳 Đã gửi hồ sơ cọc chờ duyệt!'); loadData(); }
  }

  if (!profile || !policy) {
    return <div className="h-screen flex items-center justify-center text-sm text-slate-600">Đang tải Sa bàn 3D &amp; Phân quyền Đại An II...</div>;
  }

  const isMgr = profile.role === 'sales_director' || profile.role === 'developer';
  const isAdminOrMgr = profile.role === 'agency_admin' || isMgr;
  const availLots = lots.filter(l => l.status === 'AVAILABLE' && l.pool !== 'HOLD_DEV');
  const filteredLots = search
    ? availLots.filter(l => l.lot_code.toLowerCase().includes(search.toLowerCase())).slice(0, 12)
    : [];

  return (
    <div className="h-screen w-screen relative overflow-hidden">
      <Scene3D lots={lots} profile={profile} onSelectLot={setSelectedKey} />

      {/* Left Command Sidebar */}
      <div className="fixed top-3 left-3 w-80 max-h-[calc(100vh-24px)] overflow-y-auto bg-white/95 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 space-y-2.5 z-10 text-xs">
        <div className="flex justify-between items-center border-b pb-2">
          <div>
            <div className="font-bold text-sm text-[#163d61]">Đại An II · 3D Sales v2.0</div>
            <div className="text-[11px] text-slate-500">{profile.full_name} · <b className="uppercase text-emerald-700">{profile.role}</b></div>
          </div>
          <button onClick={() => supabase.auth.signOut().then(() => { location.href = '/login'; })} className="text-[11px] px-2 py-1 border rounded">Thoát</button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="bg-emerald-50 border border-emerald-200 rounded p-1.5"><div className="text-[9.5px] text-slate-500">Khả dụng</div><b className="text-emerald-700">{availLots.length}</b></div>
          <div className="bg-amber-50 border border-amber-200 rounded p-1.5"><div className="text-[9.5px] text-slate-500">Đang Lock</div><b className="text-amber-700">{lots.filter(l => l.status === 'LOCKED').length}</b></div>
          <div className="bg-red-50 border border-red-200 rounded p-1.5"><div className="text-[9.5px] text-slate-500">Đã cọc</div><b className="text-red-700">{lots.filter(l => l.status === 'DEPOSITED').length}</b></div>
        </div>

        {/* Role Action Toolbar */}
        <div className="grid grid-cols-2 gap-1.5">
          <button onClick={() => setModal('queue')} className="bg-purple-600 text-white font-bold py-1.5 rounded-md">🔔 Hàng đợi Lock/Cọc</button>
          {isAdminOrMgr && <button onClick={() => setModal('users')} className="bg-slate-700 text-white font-bold py-1.5 rounded-md">👥 Tài khoản / Sàn</button>}
          {isMgr && <button onClick={() => setModal('alloc')} className="bg-[#163d61] text-white font-bold py-1.5 rounded-md">📦 Chia giỏ Block</button>}
          {isMgr && <button onClick={() => setModal('policy')} className="bg-amber-600 text-white font-bold py-1.5 rounded-md">⚙ Sửa CSBH (3 PA)</button>}
          {isMgr && <button onClick={() => setModal('import')} className="bg-sky-600 text-white font-bold py-1.5 rounded-md">📥 Import Excel Giá</button>}
          {isMgr && <button onClick={() => setModal('report')} className="bg-emerald-600 text-white font-bold py-1.5 rounded-md">📊 Chốt ca / A4</button>}
        </div>

        <div className="text-[10.5px] bg-slate-50 border rounded p-2 text-slate-600">
          <b>CSBH:</b> {policy.title} · Lock <b>{policy.lock_duration_min}&apos;</b> · CK <b>{policy.std_discount_pct}%/{policy.early_discount_pct}%</b> · HTLS <b>{policy.bank_grace_months}T</b>
        </div>

        <div>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm nhanh mã lô khả dụng (VD: OTM-3)..." className="w-full border rounded px-2 py-1.5" />
          {filteredLots.length > 0 && (
            <div className="mt-1 border rounded divide-y max-h-40 overflow-y-auto bg-white">
              {filteredLots.map(l => (
                <button key={l.id} onClick={() => setSelectedKey(l.lot_key)} className="w-full px-2 py-1.5 text-left hover:bg-sky-50 flex justify-between">
                  <b>{l.lot_code}</b>
                  <span className="text-emerald-700 font-semibold">{l.listed_total_price_ty.toFixed(2)} tỷ</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Selected Lot Drawer */}
      {selLot && (
        <div className="fixed bottom-4 right-4 w-80 bg-white/95 backdrop-blur rounded-xl border border-slate-300 shadow-2xl p-4 space-y-2.5 z-20 text-xs">
          <div className="flex justify-between items-center">
            <b className="text-sm text-[#163d61]">Lô {selLot.lot_code} ({selLot.product_class})</b>
            <button onClick={() => setSelectedKey(null)} className="text-base px-1">×</button>
          </div>
          <div className="text-slate-600">DT: <b>{selLot.land_area_m2} m²</b> · Hướng: <b>{selLot.facing_dir}</b> ({selLot.feng_shui})</div>
          <div className="text-slate-600">Giỏ: <b>{selLot.pool}</b> · Trạng thái: <b>{selLot.status}</b></div>
          <div className="bg-emerald-50 border border-emerald-200 rounded p-2 flex justify-between items-center">
            <span>Giá niêm yết</span>
            <b className="text-emerald-800 text-sm">{selLot.listed_total_price_ty.toFixed(2)} tỷ ({selLot.listed_unit_price_tr} tr/m²)</b>
          </div>
          <button onClick={() => setModal('quote')} className="w-full bg-sky-600 text-white font-bold py-2 rounded-md">📄 Xuất Phiếu tính giá (3 PA)</button>
          {selLot.status === 'AVAILABLE' && ['sales', 'agency_admin'].includes(profile.role) && (
            <div className="space-y-1.5 border-t pt-2">
              <input value={custName} onChange={e => setCustName(e.target.value)} placeholder="Tên khách hàng..." className="w-full border rounded px-2 py-1" />
              <input value={custPhone} onChange={e => setCustPhone(e.target.value)} placeholder="SĐT khách..." className="w-full border rounded px-2 py-1" />
              <button onClick={handleLock} className="w-full bg-emerald-600 text-white font-bold py-2 rounded-md">🔒 Lock căn ({policy.lock_duration_min} phút)</button>
            </div>
          )}
          {selLot.status === 'LOCKED' && ['sales', 'agency_admin'].includes(profile.role) && (
            <div className="flex gap-1.5 border-t pt-2">
              <input value={uncCode} onChange={e => setUncCode(e.target.value)} placeholder="Mã UNC..." className="flex-1 border rounded px-2 py-1" />
              <button onClick={handleSubmitDeposit} className="bg-purple-600 text-white font-bold px-3 rounded-md">💳 Gửi cọc</button>
            </div>
          )}
        </div>
      )}

      {modal === 'quote' && selLot && <QuotationModal lot={selLot} policy={policy} profile={profile} onClose={() => setModal(null)} />}
      {modal === 'import' && <ExcelImportModal onDone={loadData} onClose={() => setModal(null)} />}
      {modal === 'policy' && <PolicyModal policy={policy} onDone={loadData} onClose={() => setModal(null)} />}
      {modal === 'alloc' && <AllocationModal lots={lots} agencies={agencies} onDone={loadData} onClose={() => setModal(null)} />}
      {modal === 'users' && <AdminUsersModal onClose={() => setModal(null)} />}
      {modal === 'queue' && <DepositQueueModal profile={profile} onDone={loadData} onClose={() => setModal(null)} />}
      {modal === 'report' && <DailyReportModal onClose={() => setModal(null)} />}
    </div>
  );
}
