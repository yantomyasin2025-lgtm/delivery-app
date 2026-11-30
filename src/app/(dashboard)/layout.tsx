import { Suspense } from 'react';
import Sidebar from '@/components/Sidebar';

export const instant = false;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Suspense fallback={<div className="w-60 bg-slate-900" />}>
        <Sidebar />
      </Suspense>
      <main className="flex-1 p-6 overflow-auto">
        <Suspense fallback={<div className="flex items-center justify-center h-64 text-slate-500">Memuat...</div>}>
          {children}
        </Suspense>
      </main>
    </div>
  );
}
