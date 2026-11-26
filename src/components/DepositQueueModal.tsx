'use client';
import { useEffect, useState, useCallback } from 'react';
import type { UserProfile } from '@/lib/types';

export default function DepositQueueModal({ profile, onDone, onClose }: {
  profile: UserProfile; onDone: () => void; onClose: () => void;
}) {
  const [deposits, setDeposits] = useState<any[]>([]);
  const [locks, setLocks] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/deposits');
    const data = await res.json();
    if (res.ok) { setDeposits(data.deposits || []); setLocks(data.locks || []); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(payload: Record<string, unknown>) {
    setMsg('');
    const res = await fetch('/api/deposits', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const d = await res.json();
    if (!res.ok) return setMsg('Lỗi: ' + d.error);
    setMsg('✔ Đã xử lý thành công!');
    load();
    onDone();
  }

  const isMgr = profile.role === 'sales_director' || profile.role === 'developer';

  return (
    <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-xs">
        <div className="bg-[#163d61] text-white px-5 py-3 flex justify-between items-center">
          <h2 className="font-bold text-sm">🔔 Hàng đợi Duyệt Cọc ({deposits.length}) &amp; Lock đang chạy ({locks.length})</h2>
          <button onClick={onClose} className="text-lg">×</button>
        </div>
        <div className="p-4 overflow-y-auto space-y-4">
          {msg && <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{msg}</div>}

          <div>
            <div className="font-bold text-purple-800 mb-1.5">1. Hồ sơ Chờ duyệt cọc ({deposits.length})</div>
            {deposits.length === 0 ? <div className="text-slate-500">Không có hồ sơ chờ duyệt.</div> : (
              <div className="space-y-2">
                {deposits.map(d => (
                  <div key={d.id} className="border rounded-lg p-2.5 flex justify-between items-center gap-3 bg-purple-50/40">
                    <div>
                      <b className="text-slate-900">Lô {d.lot?.lot_code}</b> · {d.agency?.code} · KH: <b>{d.customer_name}</b> ({d.customer_phone})
                      <div className="text-slate-600">UNC: <b>{d.unc_code}</b> · PA: <b>{d.payment_plan}</b> · Chủ sàn: {d.agency_verified_at ? <b className="text-emerald-700">Đã XN ✔</b> : <span className="text-amber-600">Chờ XN</span>}</div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      {profile.role === 'agency_admin' && !d.agency_verified_at && (
                        <button onClick={() => act({ action: 'agency_verify', deposit_id: d.id })} className="px-2.5 py-1 bg-amber-600 text-white rounded font-bold">✔ XN UNC</button>
                      )}
                      {isMgr && (
                        <>
                          <button onClick={() => act({ action: 'approve', deposit_id: d.id })} className="px-2.5 py-1 bg-emerald-600 text-white rounded font-bold">✅ Duyệt</button>
                          <button onClick={() => act({ action: 'reject', deposit_id: d.id, note: 'Chưa nhận được tiền' })} className="px-2.5 py-1 bg-red-100 text-red-700 border border-red-300 rounded font-bold">✕ Từ chối</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="font-bold text-amber-800 mb-1.5">2. Căn đang Lock giữ chỗ ({locks.length})</div>
            {locks.length === 0 ? <div className="text-slate-500">Không có căn đang Lock.</div> : (
              <div className="space-y-1.5">
                {locks.map(l => (
                  <div key={l.id} className="border rounded-lg p-2.5 flex justify-between items-center bg-amber-50/40">
                    <div>
                      <b>Lô {l.lot?.lot_code}</b> · {l.agency?.code} · KH: <b>{l.customer_name}</b> · Hết hạn: <b>{new Date(l.expires_at).toLocaleTimeString('vi-VN')}</b>
                    </div>
                    <button onClick={() => act({ action: 'cancel_lock', lot_id: l.lot_id })} className="px-2.5 py-1 bg-red-100 text-red-700 border border-red-300 rounded font-semibold">🔓 Nhả Lock</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="px-5 py-2.5 bg-slate-50 border-t flex justify-end"><button onClick={onClose} className="px-3 py-1.5 border rounded">Đóng</button></div>
      </div>
    </div>
  );
}
