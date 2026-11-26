'use client';
import { useState } from 'react';

export default function ExcelImportModal({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function handleUpload() {
    if (!file) return;
    setBusy(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('note', note || 'Cập nhật bảng giá PA 1');
    const res = await fetch('/api/prices/import', { method: 'POST', body: fd });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setMsg('Lỗi: ' + (data.error || 'Import thất bại'));
    setMsg(`Thành công! Đã cập nhật ${data.updated} lô (chênh lệch ${data.deltaTy >= 0 ? '+' : ''}${data.deltaTy} tỷ VNĐ).`);
    onDone();
  }

  return (
    <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3 shadow-2xl">
        <div className="flex justify-between items-center">
          <h2 className="font-bold text-[#163d61]">📥 Import Bảng giá Excel (.xlsx / .csv)</h2>
          <button onClick={onClose} className="text-lg">×</button>
        </div>
        <p className="text-xs text-slate-600">Hỗ trợ nạp thẳng file <b>2026-11-25_dai-an-ii_bang-gia-thap-tang-849-lo_PA1.xlsx</b> (tự đọc Sheet <code>3_Bang_Gia_849_Lo</code>).</p>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={e => setFile(e.target.files?.[0] || null)} className="w-full text-xs border p-2 rounded" />
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="Ghi chú phiên bản bảng giá..." className="w-full text-xs border p-2 rounded" />
        {msg && <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">{msg}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-3 py-1.5 border rounded text-xs">Đóng</button>
          <button disabled={!file || busy} onClick={handleUpload} className="px-4 py-1.5 bg-emerald-600 text-white rounded text-xs font-bold disabled:opacity-50">
            {busy ? 'Đang xử lý...' : '✔ Import lên Database'}
          </button>
        </div>
      </div>
    </div>
  );
}
