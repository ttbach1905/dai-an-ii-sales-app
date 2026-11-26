'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const router = useRouter();
  const supabase = createClient();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return setErr('Sai email hoặc mật khẩu: ' + error.message);
    router.push('/');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#163d61] to-[#0f172a] p-4">
      <form onSubmit={onSubmit} className="bg-white rounded-2xl shadow-2xl p-7 w-full max-w-sm space-y-4">
        <div>
          <div className="text-xs font-bold uppercase text-emerald-700">KĐT Đại An II · 37,78 ha</div>
          <h1 className="text-xl font-bold text-[#163d61]">Đăng nhập Bán hàng 3D</h1>
        </div>
        <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email công việc" className="w-full border rounded-lg px-3 py-2 text-sm" />
        <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Mật khẩu" className="w-full border rounded-lg px-3 py-2 text-sm" />
        {err && <div className="text-xs text-red-600 font-semibold">{err}</div>}
        <button type="submit" className="w-full bg-[#163d61] hover:bg-[#1f5b8f] text-white font-bold py-2.5 rounded-lg text-sm">Đăng nhập hệ thống</button>
      </form>
    </div>
  );
}
