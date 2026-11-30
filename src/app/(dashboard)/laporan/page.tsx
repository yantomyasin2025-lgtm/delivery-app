'use client';
import { useEffect, useState } from 'react';

interface ReportData {
  summary: { total: number; printed: number; assigned: number; delivered: number };
  byDriver: { driver_name: string; total: number; delivered: number }[];
  list: { id: string; nomor_sj: string; tujuan: string; status: string; driver_name: string | null; tanggal_cetak: string }[];
  startDate: string;
  endDate: string;
}

export default function LaporanPage() {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/reports?period=${period}&date=${date}`);
    if (res.ok) setData(await res.json());
    setLoading(false);
  }

  useEffect(() => { load(); }, [period, date]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Laporan Pengiriman</h1>
          <p className="text-slate-500 text-sm">Rangkuman aktivitas pengantaran</p>
        </div>
      </div>

      <div className="flex gap-3 mb-6 items-center flex-wrap">
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
          {(['day', 'week', 'month'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${period === p ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              {p === 'day' ? 'Harian' : p === 'week' ? 'Mingguan' : 'Bulanan'}
            </button>
          ))}
        </div>
        <input type="date" value={date} onChange={e => setDate(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Memuat laporan...</div>
      ) : data ? (
        <>
          {data.startDate && (
            <p className="text-xs text-slate-400 mb-4">
              Periode: {new Date(data.startDate).toLocaleDateString('id-ID')} – {new Date(data.endDate).toLocaleDateString('id-ID')}
            </p>
          )}

          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              { label: 'Total SJ', value: data.summary.total, color: 'text-slate-800' },
              { label: 'Belum Ada Sopir', value: data.summary.printed, color: 'text-red-600' },
              { label: 'Ditugaskan', value: data.summary.assigned, color: 'text-yellow-600' },
              { label: 'Terkirim', value: data.summary.delivered, color: 'text-green-600' },
            ].map(s => (
              <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500 mb-1">{s.label}</p>
                <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {data.byDriver.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 mb-4">
              <h2 className="font-semibold text-slate-700 mb-3">Per Sopir</h2>
              <div className="space-y-3">
                {data.byDriver.map(d => (
                  <div key={d.driver_name} className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-xs font-medium text-slate-600">
                      {d.driver_name?.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-slate-700">{d.driver_name}</span>
                        <span className="text-slate-500">{d.delivered}/{d.total} terkirim</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${d.total ? (d.delivered / d.total) * 100 : 0}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100">
              <h2 className="font-semibold text-slate-700">Detail Surat Jalan ({data.list.length})</h2>
            </div>
            {data.list.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-sm">Tidak ada data pada periode ini</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">No. SJ</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Tujuan</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Sopir</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Tanggal</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.list.map(sj => (
                    <tr key={sj.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm font-mono text-slate-800">{sj.nomor_sj}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{sj.tujuan}</td>
                      <td className="px-4 py-3 text-sm text-slate-500">{sj.driver_name || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-500">{new Date(sj.tanggal_cetak).toLocaleDateString('id-ID')}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          sj.status === 'delivered' ? 'bg-green-100 text-green-700' :
                          sj.status === 'assigned' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {sj.status === 'delivered' ? 'Terkirim' : sj.status === 'assigned' ? 'Ditugaskan' : 'Belum Ada Sopir'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
