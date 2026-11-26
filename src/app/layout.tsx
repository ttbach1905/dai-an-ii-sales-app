import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Đại An II · 3D PropTech Sales Platform',
  description: 'Phần mềm Bán hàng 3D Đa phân quyền · KĐT Đại An II (37,78 ha · 849 lô)'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi"><body className="bg-slate-100 text-slate-900">{children}</body></html>;
}
