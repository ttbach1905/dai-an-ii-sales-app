'use client';
import { useState } from 'react';
import type { LotPublic } from '@/lib/types';

interface Agency { id: string; code: string; name: string; }

export default function AllocationModal({ lots, agencies, onDone, onClose }: {
  lots: LotPublic[]; agencies: Agency[]; onDone: () => void; onClose: () => void;
}) {
  const blocks = Array.from(new Set(lots.map(l => l.block_code))).sort();
  const [blockCode, setBlockCode] = useState(blocks[0] || 'OTM-3');
  const [pool, setPool] = useState<'COMMON' | 'EXCLUSIVE' | 'HOLD_DEV'>('COMMON');
  const [agencyId, setAgencyId] = useState(agencies[0]?.id || '');
  const [days, setDays] = useState(14);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const blkLots = lots.filter(l => l.block_code === blockCode);
  const availCnt = blkLots.filter(l => l.status === 'AVAILABLE').length;

  async function applyBlock() {
    setBusy(true); setMsg('');
    const res = await fetch('/api/lots/allocate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'block', block_code: blockCode, pool, exclusive_agency_id: agencyId, exclusive_days: days })
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg('Lỗi: ' + (data.error || 'Thất bại'));
    setMsg(`✔ Đã cập nhật ${data.count} lô khả dụng của Block ${blockCode} → ${pool}.`);
    onDone();
  }

  return (
    <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3 shadow-2xl text-xs">
        <div className="flex justify-between items-center border-b pb-2">
          <h2 className="font-bold text-sm text-[#163d61]">📦 Điều phối Giỏ hàng theo Block (GĐKD / CĐT)</h2>
          <button onClick={onClose} className="text-lg">×</button>
        </div>
        <div className="space-y-2.5">
          <div>
            <label className="text-slate-500">Chọn Block cần điều phối</label>
            <select value={blockCode} onChange={e => setBlockCode(e.target.value)} className="w-full border rounded px-2 py-1.5 mt-0.5 font-semibold">
              {blocks.map(bk => <option key={bk} value={bk}>{bk} ({lots.filter(l => l.block_code === bk).length} lô)</option>)}
            </select>
            <div className="text-[11px] text-slate-500 mt-1">Hiện có <b>{availCnt}/{blkLots.length} lô</b> ở trạng thái khả dụng sẽ được chuyển giỏ (các lô đang Lock/Cọc giữ nguyên).</div>
          </div>
          <div>
            <label className="text-slate-500">Chuyển sang Giỏ hàng</label>
            <select value={pool} onChange={e => setPool(e.target.value as any)} className="w-full border rounded px-2 py-1.5 mt-0.5 font-semibold">
              <option value="COMMON">🟢 Bảng hàng chung (Tất cả Sàn F1 bán)</option>
              <option value="EXCLUSIVE">🔵 Giỏ Độc quyền cho 1 Sàn F1</option>
              <option value="HOLD_DEV">⚪ Thu hồi về Kho CĐT (Đóng giỏ)</option>
            </select>
          </div>
          {pool === 'EXCLUSIVE' && (
            <div className="grid grid-cols-2 gap-2 bg-blue-50 p-2.5 rounded border border-blue-200">
              <div>
                <label className="text-blue-900">Sàn F1 nhận độc quyền</label>
                <select value={agencyId} onChange={e => setAgencyId(e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5">
                  {agencies.map(a => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-blue-900">Thời hạn độc quyền (ngày)</label>
                <input type="number" min={1} max={90} value={days} onChange={e => setDays(+e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" />
              </div>
            </div>
          )}
          {msg && <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{msg}</div>}
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t">
          <button onClick={onClose} className="px-3 py-1.5 border rounded">Đóng</button>
          <button disabled={busy || availCnt === 0} onClick={applyBlock} className="px-4 py-1.5 bg-[#163d61] text-white rounded font-bold disabled:opacity-50">
            {busy ? 'Đang cập nhật...' : `⚡ Cập nhật ${availCnt} lô Block ${blockCode}`}
          </button>
        </div>
      </div>
    </div>
  );
}
