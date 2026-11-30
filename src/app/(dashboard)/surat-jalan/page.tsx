'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';

interface SuratJalan {
  id: string;
  nomor_sj: string;
  tanggal_cetak: string;
  status: string;
  tujuan: string;
  driver_name: string | null;
  item_count: number;
  doc_count: number;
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

export default function SuratJalanPage() {
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === 'admin';
  const [list, setList] = useState<SuratJalan[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const url = filter ? `/api/surat-jalan?status=${filter}` : '/api/surat-jalan';
    fetch(url).then(r => r.json()).then(d => { setList(Array.isArray(d) ? d : []); setLoading(false); });
  }, [filter]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Surat Jalan</h1>
          <p className="text-slate-500 text-sm">Daftar semua surat jalan pengantaran</p>
        </div>
        {isAdmin && (
          <Link href="/surat-jalan/baru" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            + Buat Surat Jalan
          </Link>
        )}
      </div>

      <div className="flex gap-2 mb-4">
        {[
          { value: '', label: 'Semua' },
          { value: 'printed', label: 'Belum Ada Sopir' },
          { value: 'assigned', label: 'Sudah Ditugaskan' },
          { value: 'delivered', label: 'Terkirim' },
        ].map(opt => (
          <button
            key={opt.value}
            onClick={() => setFilter(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              filter === opt.value ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="text-center py-12 text-slate-500">Memuat data...</div>
        ) : list.length === 0 ? (
          <div className="text-center py-12 text-slate-500">Tidak ada data</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">No. SJ</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Tujuan</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Tanggal</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Sopir</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Status</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Dokumen</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map(sj => (
                <tr key={sj.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-mono font-medium text-slate-800">{sj.nomor_sj}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{sj.tujuan}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{new Date(sj.tanggal_cetak).toLocaleDateString('id-ID')}</td>
                  <td className="px-4 py-3 text-sm text-slate-500">{sj.driver_name || <span className="text-red-500 italic">Belum ada</span>}</td>
                  <td className="px-4 py-3"><StatusBadge status={sj.status} /></td>
                  <td className="px-4 py-3 text-sm text-slate-500">{sj.doc_count} file</td>
                  <td className="px-4 py-3">
                    <Link href={`/surat-jalan/${sj.id}`} className="text-blue-600 hover:underline text-sm">Detail →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
