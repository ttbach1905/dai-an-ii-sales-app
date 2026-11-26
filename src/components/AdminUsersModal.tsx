'use client';
import { useEffect, useState, useCallback } from 'react';

export default function AdminUsersModal({ onClose }: { onClose: () => void }) {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [agencies, setAgencies] = useState<any[]>([]);
  const [myRole, setMyRole] = useState('');
  const [myAg, setMyAg] = useState<string | null>(null);
  const [form, setForm] = useState({ email: '', password: '', full_name: '', phone: '', role: 'sales', agency_id: '' });
  const [agForm, setAgForm] = useState({ code: '', name: '' });
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/users');
    const data = await res.json();
    if (res.ok) {
      setProfiles(data.profiles || []);
      setAgencies(data.agencies || []);
      setMyRole(data.myRole);
      setMyAg(data.myAgencyId);
      setForm(f => ({ ...f, agency_id: f.agency_id || data.myAgencyId || data.agencies?.[0]?.id || '' }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const res = await fetch('/api/admin/users', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form)
    });
    const d = await res.json();
    if (!res.ok) return setMsg('Lỗi: ' + d.error);
    setMsg('✔ Đã tạo tài khoản thành công cho ' + form.full_name);
    setForm(f => ({ ...f, email: '', password: '', full_name: '', phone: '' }));
    load();
  }

  async function createAgency(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const res = await fetch('/api/admin/agencies', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(agForm)
    });
    const d = await res.json();
    if (!res.ok) return setMsg('Lỗi: ' + d.error);
    setMsg('✔ Đã thêm Sàn F1: ' + agForm.name);
    setAgForm({ code: '', name: '' });
    load();
  }

  const isMgr = myRole === 'sales_director' || myRole === 'developer';

  return (
    <div className="fixed inset-0 bg-slate-900/70 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-xs">
        <div className="bg-[#163d61] text-white px-5 py-3 flex justify-between items-center">
          <h2 className="font-bold text-sm">👥 Quản trị Tài khoản &amp; Sàn F1 (4 cấp phân quyền)</h2>
          <button onClick={onClose} className="text-lg">×</button>
        </div>
        <div className="p-4 overflow-y-auto space-y-4">
          <form onSubmit={createUser} className="bg-slate-50 p-3 rounded-lg border space-y-2">
            <div className="font-bold text-[#163d61]">1. Cấp tài khoản mới ({myRole === 'agency_admin' ? 'Sales thuộc sàn bạn' : 'Đủ 4 cấp'})</div>
            <div className="grid grid-cols-3 gap-2">
              <input required placeholder="Họ tên" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} className="border rounded px-2 py-1" />
              <input required type="email" placeholder="Email đăng nhập" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="border rounded px-2 py-1" />
              <input required type="password" minLength={6} placeholder="Mật khẩu (≥6 ký tự)" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="border rounded px-2 py-1" />
              <input placeholder="Số điện thoại" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="border rounded px-2 py-1" />
              <select value={form.role} disabled={myRole === 'agency_admin'} onChange={e => setForm({ ...form, role: e.target.value })} className="border rounded px-2 py-1">
                <option value="sales">Sales trực tiếp</option>
                {isMgr && <option value="agency_admin">Chủ Sàn F1</option>}
                {isMgr && <option value="sales_director">GĐKD CĐT</option>}
                {myRole === 'developer' && <option value="developer">Chủ đầu tư</option>}
              </select>
              <select value={form.agency_id} disabled={myRole === 'agency_admin' || ['sales_director', 'developer'].includes(form.role)} onChange={e => setForm({ ...form, agency_id: e.target.value })} className="border rounded px-2 py-1">
                {agencies.map(a => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
              </select>
            </div>
            <button type="submit" className="px-4 py-1.5 bg-emerald-600 text-white rounded font-bold">+ Tạo tài khoản ngay</button>
          </form>

          {isMgr && (
            <form onSubmit={createAgency} className="bg-blue-50 p-3 rounded-lg border border-blue-200 flex gap-2 items-center">
              <b className="text-blue-900 whitespace-nowrap">+ Thêm Sàn F1:</b>
              <input required placeholder="Mã (VD: F1D)" value={agForm.code} onChange={e => setAgForm({ ...agForm, code: e.target.value })} className="w-24 border rounded px-2 py-1 bg-white" />
              <input required placeholder="Tên đầy đủ sàn phân phối..." value={agForm.name} onChange={e => setAgForm({ ...agForm, name: e.target.value })} className="flex-1 border rounded px-2 py-1 bg-white" />
              <button type="submit" className="px-3 py-1.5 bg-[#163d61] text-white rounded font-bold">Thêm sàn</button>
            </form>
          )}

          {msg && <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">{msg}</div>}

          <div>
            <div className="font-bold text-[#163d61] mb-1">Danh sách tài khoản hiện có ({profiles.length})</div>
            <table className="w-full border-collapse text-xs">
              <thead><tr className="bg-slate-100"><th className="p-1.5 text-left">Họ tên</th><th className="p-1.5 text-left">Vai trò</th><th className="p-1.5 text-left">Đơn vị / Sàn</th><th className="p-1.5 text-left">SĐT</th></tr></thead>
              <tbody>
                {profiles.map(p => (
                  <tr key={p.id} className="border-b">
                    <td className="p-1.5 font-semibold">{p.full_name}</td>
                    <td className="p-1.5 uppercase text-emerald-700 font-bold">{p.role}</td>
                    <td className="p-1.5">{p.agency ? `${p.agency.code} · ${p.agency.name}` : 'Chủ đầu tư'}</td>
                    <td className="p-1.5">{p.phone || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="px-5 py-2.5 bg-slate-50 border-t flex justify-end"><button onClick={onClose} className="px-3 py-1.5 border rounded">Đóng</button></div>
      </div>
    </div>
  );
}
