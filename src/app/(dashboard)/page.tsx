'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface SuratJalan {
  id: string;
  nomor_sj: string;
  tanggal_cetak: string;
  status: string;
  tujuan: string;
  driver_name: string | null;
  item_count: number;
  doc_count: number;
  created_by_name: string;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    printed: { label: 'Belum Ada Sopir', className: 'bg-red-100 text-red-700' },
    assigned: { label: 'Sudah Ditugaskan', className: 'bg-yellow-100 text-yellow-700' },
    delivered: { label: 'Terkirim', className: 'bg-green-100 text-green-700' },
  };
  const s = map[status] || { label: status, className: 'bg-gray-100 text-gray-700' };
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.className}`}>{s.label}</span>;
}

export default function DashboardPage() {
  const [unassigned, setUnassigned] = useState<SuratJalan[]>([]);
  const [all, setAll] = useState<SuratJalan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [resAll, resUnassigned] = await Promise.all([
        fetch('/api/surat-jalan').then(r => r.json()),
        fetch('/api/surat-jalan?status=printed').then(r => r.json()),
      ]);
      setAll(Array.isArray(resAll) ? resAll : []);
      setUnassigned(Array.isArray(resUnassigned) ? resUnassigned : []);
      setLoading(false);
    }
    load();
  }, []);

  const stats = {
    total: all.length,
    printed: all.filter(s => s.status === 'printed').length,
    assigned: all.filter(s => s.status === 'assigned').length,
    delivered: all.filter(s => s.status === 'delivered').length,
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Memuat data...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-slate-500 text-sm">Monitoring surat jalan pengantaran</p>
        </div>
        <Link
          href="/surat-jalan/baru"
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
        >
          + Buat Surat Jalan
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Total SJ', value: stats.total, color: 'text-slate-800', bg: 'bg-white' },
          { label: 'Belum Ada Sopir', value: stats.printed, color: 'text-red-600', bg: 'bg-red-50' },
          { label: 'Sudah Ditugaskan', value: stats.assigned, color: 'text-yellow-600', bg: 'bg-yellow-50' },
          { label: 'Terkirim', value: stats.delivered, color: 'text-green-600', bg: 'bg-green-50' },
        ].map(stat => (
          <div key={stat.label} className={`${stat.bg} rounded-xl p-4 border border-slate-200`}>
            <p className="text-xs text-slate-500 mb-1">{stat.label}</p>
            <p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Unassigned SJ Alert */}
      {unassigned.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
            <h2 className="font-semibold text-slate-800">Surat Jalan Tanpa Sopir ({unassigned.length})</h2>
          </div>
          <div className="bg-white rounded-xl border border-red-200 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-red-50 border-b border-red-100">
                  <th className="text-left px-4 py-3 text-xs font-medium text-red-700 uppercase tracking-wider">No. SJ</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-red-700 uppercase tracking-wider">Tujuan</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-red-700 uppercase tracking-wider">Tanggal Cetak</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-red-700 uppercase tracking-wider">Items</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unassigned.map(sj => (
                  <tr key={sj.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-mono font-medium text-slate-800">{sj.nomor_sj}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{sj.tujuan}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{new Date(sj.tanggal_cetak).toLocaleDateString('id-ID')}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{sj.item_count} item</td>
                    <td className="px-4 py-3">
                      <Link href={`/surat-jalan/${sj.id}`} className="text-blue-600 hover:underline text-sm">Tugaskan Sopir →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent SJ */}
      <div>
        <h2 className="font-semibold text-slate-800 mb-3">Semua Surat Jalan Terbaru</h2>
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">No. SJ</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Tujuan</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Sopir</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Dokumen</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {all.slice(0, 10).map(sj => (
                <tr key={sj.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-mono font-medium text-slate-800">{sj.nomor_sj}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{sj.tujuan}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{sj.driver_name || <span className="text-red-500 italic">Belum ada</span>}</td>
                  <td className="px-4 py-3"><StatusBadge status={sj.status} /></td>
                  <td className="px-4 py-3 text-sm text-slate-500">{sj.doc_count} file</td>
                  <td className="px-4 py-3">
                    <Link href={`/surat-jalan/${sj.id}`} className="text-blue-600 hover:underline text-sm">Detail</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {all.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              <p>Belum ada surat jalan</p>
              <Link href="/surat-jalan/baru" className="text-blue-600 hover:underline text-sm mt-1 inline-block">Buat surat jalan pertama</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
