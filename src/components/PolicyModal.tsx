'use client';
import { useState } from 'react';
import type { SalesPolicy } from '@/lib/types';

export default function PolicyModal({ policy, onDone, onClose }: {
  policy: SalesPolicy; onDone: () => void; onClose: () => void;
}) {
  const [f, setF] = useState({
    title: policy.title,
    deposit_amount_tr: policy.deposit_amount_tr,
    lock_duration_min: policy.lock_duration_min,
    std_discount_pct: policy.std_discount_pct,
    std_months: policy.std_months,
    std_sched: (policy.std_schedule_pcts || [20, 15, 20, 20, 20, 5]).join(','),
    early_discount_pct: policy.early_discount_pct,
    early_first_pct: policy.early_first_pct,
    early_due_days: policy.early_due_days,
    bank_discount_pct: policy.bank_discount_pct,
    bank_loan_pct: policy.bank_loan_pct,
    bank_grace_months: policy.bank_grace_months,
    bank_ref_rate_pct: policy.bank_ref_rate_pct,
    bank_term_years: policy.bank_term_years
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setErr('');
    const sched = f.std_sched.split(/[,;\s]+/).map(Number).filter(n => !Number.isNaN(n) && n > 0);
    setBusy(true);
    const res = await fetch('/api/policy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...f, std_schedule_pcts: sched })
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(data.error || 'Lỗi lưu CSBH');
    onDone();
    onClose();
  }

  const upd = (k: keyof typeof f, v: string | number) => setF(prev => ({ ...prev, [k]: v }));

  return (
    <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-xs">
        <div className="bg-[#163d61] text-white px-5 py-3 flex justify-between items-center">
          <h2 className="font-bold text-sm">⚙ Cấu hình Chính sách Bán hàng (CSBH · 3 PA)</h2>
          <button onClick={onClose} className="text-lg">×</button>
        </div>
        <div className="p-4 overflow-y-auto space-y-3">
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border">
            <div><label className="text-slate-500">Tên gói CSBH</label><input value={f.title} onChange={e => upd('title', e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5 font-semibold" /></div>
            <div><label className="text-slate-500">Tiền cọc chuẩn (tr)</label><input type="number" value={f.deposit_amount_tr} onChange={e => upd('deposit_amount_tr', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5 font-semibold" /></div>
            <div><label className="text-slate-500">Thời gian Lock (phút)</label><input type="number" value={f.lock_duration_min} onChange={e => upd('lock_duration_min', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5 font-semibold" /></div>
          </div>
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border">
            <div className="col-span-3 font-bold text-[#163d61]">PA 1 · Tiến độ chuẩn</div>
            <div><label className="text-slate-500">Chiết khấu (%)</label><input type="number" step="0.5" value={f.std_discount_pct} onChange={e => upd('std_discount_pct', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">Tổng số tháng</label><input type="number" value={f.std_months} onChange={e => upd('std_months', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">Tỷ lệ các đợt (=100%)</label><input value={f.std_sched} onChange={e => upd('std_sched', e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
          </div>
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border">
            <div className="col-span-3 font-bold text-[#163d61]">PA 2 · Thanh toán sớm</div>
            <div><label className="text-slate-500">Chiết khấu (%)</label><input type="number" step="0.5" value={f.early_discount_pct} onChange={e => upd('early_discount_pct', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">Đóng đợt 1 (%)</label><input type="number" value={f.early_first_pct} onChange={e => upd('early_first_pct', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">Hạn đóng (ngày)</label><input type="number" value={f.early_due_days} onChange={e => upd('early_due_days', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
          </div>
          <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border">
            <div className="col-span-3 font-bold text-[#163d61]">PA 3 · Vay Ngân hàng HTLS 0%</div>
            <div><label className="text-slate-500">Chiết khấu thêm (%)</label><input type="number" step="0.5" value={f.bank_discount_pct} onChange={e => upd('bank_discount_pct', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">Tỷ lệ vay (%)</label><input type="number" value={f.bank_loan_pct} onChange={e => upd('bank_loan_pct', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">HTLS 0% (tháng)</label><input type="number" value={f.bank_grace_months} onChange={e => upd('bank_grace_months', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">LS tham khảo (%/năm)</label><input type="number" step="0.25" value={f.bank_ref_rate_pct} onChange={e => upd('bank_ref_rate_pct', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
            <div><label className="text-slate-500">Kỳ hạn vay (năm)</label><input type="number" value={f.bank_term_years} onChange={e => upd('bank_term_years', +e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" /></div>
          </div>
          {err && <div className="text-red-600 font-semibold">{err}</div>}
        </div>
        <div className="px-5 py-3 bg-slate-50 border-t flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 border rounded">Hủy</button>
          <button disabled={busy} onClick={save} className="px-4 py-1.5 bg-emerald-600 text-white rounded font-bold">{busy ? 'Đang lưu...' : '✔ Ban hành CSBH Realtime'}</button>
        </div>
      </div>
    </div>
  );
}
