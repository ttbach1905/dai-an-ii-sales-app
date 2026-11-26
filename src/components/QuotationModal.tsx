'use client';
import { useState } from 'react';
import { computePaymentSchedule } from '@/lib/pricing';
import type { LotPublic, PaymentPlanCode, SalesPolicy, UserProfile } from '@/lib/types';

export default function QuotationModal({ lot, policy, profile, onClose }: {
  lot: LotPublic; policy: SalesPolicy; profile: UserProfile; onClose: () => void;
}) {
  const [plan, setPlan] = useState<PaymentPlanCode>('STD');
  const [cust, setCust] = useState('');
  const sc = computePaymentSchedule(lot.listed_total_price_ty, plan, policy);

  return (
    <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-[#163d61] text-white px-5 py-3 flex justify-between items-center">
          <div>
            <h2 className="font-bold text-base">PHIẾU TÍNH GIÁ &amp; TIẾN ĐỘ — LÔ {lot.lot_code}</h2>
            <p className="text-xs text-slate-300">{policy.title} · KĐT Đại An II</p>
          </div>
          <button onClick={onClose} className="text-xl px-2">×</button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          <input value={cust} onChange={e => setCust(e.target.value)} placeholder="Nhập tên khách hàng..." className="w-full border rounded-md px-3 py-1.5" />
          <div className="grid grid-cols-3 gap-2">
            {([['STD', `PA 1 · CK ${policy.std_discount_pct}%`, `Tiến độ ${policy.std_months} tháng`],
               ['EARLY', `PA 2 · CK ${policy.early_discount_pct}%`, `Trả sớm ${policy.early_first_pct}%`],
               ['BANK', `PA 3 · HTLS 0%`, `Vay ${policy.bank_loan_pct}% · ${policy.bank_grace_months}T`]] as const).map(([code, tag, nm]) => (
              <button key={code} onClick={() => setPlan(code)} className={`text-left p-2.5 rounded-lg border-2 ${plan === code ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200'}`}>
                <div className="text-xs font-bold text-emerald-700">{tag}</div>
                <div className="font-semibold text-slate-900">{nm}</div>
              </button>
            ))}
          </div>
          <div className="flex justify-between bg-slate-50 border rounded-lg p-3">
            <div>DT Đất: <b>{lot.land_area_m2} m²</b> · Hướng: <b>{lot.facing_dir}</b> ({lot.feng_shui})</div>
            <div className="text-right">Giá sau CK: <b className="text-emerald-700 text-base">{(sc.netTr / 1000).toFixed(2)} tỷ VNĐ</b></div>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead><tr className="bg-[#163d61] text-white"><th className="p-2 text-left">Đợt</th><th className="p-2 text-left">Nội dung</th><th className="p-2">Ngày dự kiến</th><th className="p-2">Tỷ lệ</th><th className="p-2 text-right">Số tiền (tr)</th></tr></thead>
            <tbody>
              {sc.rows.map((r, i) => (
                <tr key={i} className="border-b"><td className="p-2 font-semibold">{r.stage}</td><td className="p-2">{r.desc}</td><td className="p-2 text-center">{r.dueDate}</td><td className="p-2 text-center">{r.pctLabel}</td><td className="p-2 text-right font-semibold">{Math.round(r.amountTr).toLocaleString('vi-VN')}</td></tr>
              ))}
            </tbody>
          </table>
          {sc.emiTr > 0 && <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">Vay {policy.bank_loan_pct}% ({Math.round(sc.loanTr).toLocaleString('vi-VN')} tr): <b>0đ/tháng</b> trong {policy.bank_grace_months} tháng đầu; sau đó ước tính <b>{sc.emiTr.toFixed(1)} tr/tháng</b>.</div>}
          <div className="text-xs text-slate-500 flex justify-between"><span>Khách hàng: <b>{cust || 'Quý Khách'}</b></span><span>Chuyên viên: <b>{profile.full_name}</b></span></div>
        </div>
        <div className="px-5 py-3 bg-slate-50 border-t flex justify-end gap-2">
          <button onClick={() => window.print()} className="px-4 py-1.5 bg-emerald-600 text-white rounded-md font-semibold text-xs">🖨 In / Lưu PDF</button>
          <button onClick={onClose} className="px-4 py-1.5 border rounded-md text-xs">Đóng</button>
        </div>
      </div>
    </div>
  );
}
