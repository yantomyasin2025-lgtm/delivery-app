'use client';
import { useEffect, useState, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

interface SJDetail {
  id: string;
  nomor_sj: string;
  tanggal_cetak: string;
  status: string;
  tujuan: string;
  keterangan: string | null;
  driver_name: string | null;
  created_by_name: string;
  delivered_at: string | null;
  items: { id: string; nama_barang: string; qty: number; satuan: string }[];
  docs: { id: string; file_url: string; file_name: string; notes: string | null; uploader_name: string; created_at: string }[];
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    printed: { label: 'Belum Ada Sopir', className: 'bg-red-100 text-red-700' },
    assigned: { label: 'Sudah Ditugaskan', className: 'bg-yellow-100 text-yellow-700' },
    delivered: { label: 'Terkirim', className: 'bg-green-100 text-green-700' },
  };
  const s = map[status] || { label: status, className: 'bg-gray-100 text-gray-700' };
  return <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${s.className}`}>{s.label}</span>;
}

function SJDetailContent() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === 'admin';

  const [sj, setSj] = useState<SJDetail | null>(null);
  const [drivers, setDrivers] = useState<{ id: string; name: string }[]>([]);
  const [selectedDriver, setSelectedDriver] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  async function load() {
    const [resSJ, resDrivers] = await Promise.all([
      fetch(`/api/surat-jalan/${params.id}`).then(r => r.json()),
      fetch('/api/drivers').then(r => r.json()),
    ]);
    setSj(resSJ);
    setDrivers(Array.isArray(resDrivers) ? resDrivers : []);
    setLoading(false);
  }

  useEffect(() => { load(); }, [params.id]);

  async function assignDriver() {
    if (!selectedDriver) return;
    setActionLoading(true);
    await fetch(`/api/surat-jalan/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'assign_driver', driver_id: selectedDriver }),
    });
    await load();
    setActionLoading(false);
  }

  async function markDelivered() {
    setActionLoading(true);
    await fetch(`/api/surat-jalan/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'mark_delivered' }),
    });
    await load();
    setActionLoading(false);
  }

  async function uploadDoc() {
    if (!uploadFile) return;
    setActionLoading(true);
    const fd = new FormData();
    fd.append('file', uploadFile);
    fd.append('sj_id', params.id as string);
    if (uploadNotes) fd.append('notes', uploadNotes);
    await fetch('/api/upload', { method: 'POST', body: fd });
    setUploadFile(null);
    setUploadNotes('');
    await load();
    setActionLoading(false);
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Memuat data...</div>;
  if (!sj) return <div className="text-center py-12">Surat jalan tidak ditemukan</div>;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="text-slate-400 hover:text-slate-600">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{sj.nomor_sj}</h1>
          <p className="text-slate-500 text-sm">Detail surat jalan</p>
        </div>
        <div className="ml-auto"><StatusBadge status={sj.status} /></div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        {/* Info Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-700 mb-3">Informasi</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Tujuan</dt><dd className="text-slate-800 font-medium">{sj.tujuan}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Tanggal Cetak</dt><dd className="text-slate-800">{new Date(sj.tanggal_cetak).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Dibuat Oleh</dt><dd className="text-slate-800">{sj.created_by_name}</dd></div>
            {sj.driver_name && <div className="flex justify-between"><dt className="text-slate-500">Sopir</dt><dd className="text-slate-800 font-medium">{sj.driver_name}</dd></div>}
            {sj.delivered_at && <div className="flex justify-between"><dt className="text-slate-500">Tgl Terkirim</dt><dd className="text-slate-800">{new Date(sj.delivered_at).toLocaleDateString('id-ID')}</dd></div>}
            {sj.keterangan && <div className="pt-2 border-t border-slate-100"><dt className="text-slate-500 mb-1">Keterangan</dt><dd className="text-slate-700">{sj.keterangan}</dd></div>}
          </dl>
        </div>

        {/* Actions Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-700 mb-3">Aksi</h2>

          {isAdmin && sj.status === 'printed' && (
            <div className="space-y-2">
              <p className="text-sm text-slate-500">Tugaskan sopir:</p>
              <select
                value={selectedDriver}
                onChange={e => setSelectedDriver(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Pilih sopir...</option>
                {drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <button
                onClick={assignDriver}
                disabled={!selectedDriver || actionLoading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg text-sm font-medium transition disabled:opacity-50"
              >
                {actionLoading ? 'Memproses...' : 'Tugaskan Sopir'}
              </button>
            </div>
          )}

          {sj.status === 'assigned' && (
            <div className="space-y-3">
              {isAdmin && (
                <div className="space-y-2">
                  <p className="text-sm text-slate-500">Sopir ditugaskan: <strong>{sj.driver_name}</strong></p>
                  <button
                    onClick={markDelivered}
                    disabled={actionLoading}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-2 rounded-lg text-sm font-medium transition disabled:opacity-50"
                  >
                    Tandai Terkirim
                  </button>
                </div>
              )}
              <div className="border-t border-slate-100 pt-3">
                <p className="text-sm font-medium text-slate-700 mb-2">Upload Bukti Serah Terima:</p>
                <input type="file" accept="image/*,.pdf" onChange={e => setUploadFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-600 mb-2" />
                <input value={uploadNotes} onChange={e => setUploadNotes(e.target.value)} placeholder="Catatan (opsional)" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 mb-2" />
                <button onClick={uploadDoc} disabled={!uploadFile || actionLoading} className="w-full bg-slate-700 hover:bg-slate-800 text-white py-2 rounded-lg text-sm font-medium transition disabled:opacity-50">
                  {actionLoading ? 'Mengupload...' : 'Upload Dokumen'}
                </button>
              </div>
            </div>
          )}

          {sj.status === 'delivered' && (
            <div className="text-center py-4">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              </div>
              <p className="text-sm text-green-700 font-medium">Pengantaran selesai</p>
              <p className="text-xs text-slate-500 mt-1">{sj.delivered_at && new Date(sj.delivered_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
              <div className="mt-3 border-t border-slate-100 pt-3">
                <p className="text-sm font-medium text-slate-700 mb-2">Upload Tambahan:</p>
                <input type="file" accept="image/*,.pdf" onChange={e => setUploadFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-600 mb-2" />
                <button onClick={uploadDoc} disabled={!uploadFile || actionLoading} className="w-full bg-slate-700 hover:bg-slate-800 text-white py-2 rounded-lg text-sm font-medium transition disabled:opacity-50">
                  {actionLoading ? 'Mengupload...' : 'Upload Dokumen'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Items */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-4">
        <h2 className="font-semibold text-slate-700 mb-3">Daftar Barang ({sj.items.length})</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b border-slate-100"><th className="pb-2 text-slate-500 font-medium">Nama Barang</th><th className="pb-2 text-slate-500 font-medium text-right">Qty</th><th className="pb-2 text-slate-500 font-medium text-right">Satuan</th></tr></thead>
          <tbody className="divide-y divide-slate-50">
            {sj.items.map(item => (
              <tr key={item.id}><td className="py-2 text-slate-700">{item.nama_barang}</td><td className="py-2 text-right text-slate-600">{item.qty}</td><td className="py-2 text-right text-slate-500">{item.satuan}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Documents */}
      {sj.docs.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-700 mb-3">Dokumen Serah Terima ({sj.docs.length})</h2>
          <div className="space-y-2">
            {sj.docs.map(doc => (
              <div key={doc.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 truncate">{doc.file_name}</p>
                  <p className="text-xs text-slate-400">{doc.uploader_name} · {new Date(doc.created_at).toLocaleDateString('id-ID')}</p>
                  {doc.notes && <p className="text-xs text-slate-500 mt-0.5">{doc.notes}</p>}
                </div>
                <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 text-sm">Lihat</a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SJDetailPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64 text-slate-500">Memuat data...</div>}>
      <SJDetailContent />
    </Suspense>
  );
}
