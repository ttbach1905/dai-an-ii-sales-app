'use client';
import { useEffect, useState } from 'react';

export default function DailyReportModal({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch('/api/reports/daily').then(r => r.json()).then(setData);
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-xs">
        <div className="bg-[#163d61] text-white px-5 py-3 flex justify-between items-center">
          <h2 className="font-bold text-sm">📊 Báo cáo Chốt ca Bán hàng (Dữ liệu thực PostgreSQL)</h2>
          <button onClick={onClose} className="text-lg">×</button>
        </div>
        <div className="p-4 overflow-y-auto space-y-3">
          {!data ? <div className="text-slate-500">Đang tổng hợp dữ liệu...</div> : (
            <>
              <div className="grid grid-cols-5 gap-2">
                <div className="p-2.5 bg-slate-50 border rounded"><div className="text-[10px] text-slate-500">TỔNG LÔ</div><b className="text-sm">{data.summary.total_lots}</b></div>
                <div className="p-2.5 bg-sky-50 border border-sky-200 rounded"><div className="text-[10px] text-sky-700">ĐÃ MỞ BÁN</div><b className="text-sm text-sky-900">{data.summary.open_lots}</b></div>
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded"><div className="text-[10px] text-emerald-700">ĐÃ CỌC</div><b className="text-sm text-emerald-900">{data.summary.deposited_lots}</b></div>
                <div className="p-2.5 bg-purple-50 border border-purple-200 rounded"><div className="text-[10px] text-purple-700">CHỜ DUYỆT</div><b className="text-sm text-purple-900">{data.summary.pending_deposits}</b></div>
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded"><div className="text-[10px] text-amber-700">ĐANG LOCK</div><b className="text-sm text-amber-900">{data.summary.active_locks}</b></div>
              </div>
              <div className="text-[11px] text-slate-500">Xuất bởi: <b>{data.generated_by}</b> lúc <b>{new Date(data.generated_at).toLocaleString('vi-VN')}</b></div>
              <div className="font-bold text-[#163d61]">Hồ sơ Cọc gần nhất ({(data.deposits || []).length})</div>
              <table className="w-full border-collapse text-xs">
                <thead><tr className="bg-[#163d61] text-white"><th className="p-1.5 text-left">Khách hàng</th><th className="p-1.5 text-left">Mã UNC</th><th className="p-1.5 text-left">Trạng thái</th><th className="p-1.5 text-left">Thời gian</th></tr></thead>
                <tbody>
                  {(data.deposits || []).slice(0, 20).map((d: any) => (
                    <tr key={d.id} className="border-b">
                      <td className="p-1.5 font-semibold">{d.customer_name}</td>
                      <td className="p-1.5">{d.unc_code}</td>
                      <td className="p-1.5 font-bold">{d.status}</td>
                      <td className="p-1.5">{new Date(d.created_at).toLocaleString('vi-VN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
        <div className="px-5 py-2.5 bg-slate-50 border-t flex justify-end gap-2">
          <button onClick={() => window.print()} className="px-4 py-1.5 bg-emerald-600 text-white rounded font-bold">🖨 In / Lưu PDF</button>
          <button onClick={onClose} className="px-3 py-1.5 border rounded">Đóng</button>
        </div>
      </div>
    </div>
  );
}
