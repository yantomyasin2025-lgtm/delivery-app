'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Item {
  nama_barang: string;
  qty: number;
  satuan: string;
}

export default function BuatSuratJalanPage() {
  const router = useRouter();
  const [form, setForm] = useState({ nomor_sj: '', tujuan: '', keterangan: '' });
  const [items, setItems] = useState<Item[]>([{ nama_barang: '', qty: 1, satuan: 'pcs' }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function addItem() {
    setItems([...items, { nama_barang: '', qty: 1, satuan: 'pcs' }]);
  }

  function removeItem(i: number) {
    setItems(items.filter((_, idx) => idx !== i));
  }

  function updateItem(i: number, field: keyof Item, value: string | number) {
    const updated = [...items];
    (updated[i] as any)[field] = value;
    setItems(updated);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (!form.nomor_sj || !form.tujuan) { setError('Nomor SJ dan tujuan wajib diisi'); setLoading(false); return; }
    if (items.some(i => !i.nama_barang)) { setError('Nama barang wajib diisi'); setLoading(false); return; }

    const res = await fetch('/api/surat-jalan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, items }),
    });

    if (res.ok) {
      router.push('/surat-jalan');
    } else {
      const data = await res.json();
      setError(data.error || 'Gagal membuat surat jalan');
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Buat Surat Jalan</h1>
        <p className="text-slate-500 text-sm">Tambah surat jalan pengantaran baru</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-semibold text-slate-700">Informasi Pengantaran</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nomor SJ *</label>
              <input
                value={form.nomor_sj}
                onChange={e => setForm({ ...form, nomor_sj: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="SJ-001"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tujuan *</label>
              <input
                value={form.tujuan}
                onChange={e => setForm({ ...form, tujuan: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Nama toko / alamat"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Keterangan</label>
            <textarea
              value={form.keterangan}
              onChange={e => setForm({ ...form, keterangan: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={2}
              placeholder="Catatan tambahan (opsional)"
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-700">Daftar Barang</h2>
            <button type="button" onClick={addItem} className="text-blue-600 hover:text-blue-700 text-sm font-medium">+ Tambah Barang</button>
          </div>
          <div className="space-y-3">
            {items.map((item, i) => (
              <div key={i} className="flex gap-3 items-start">
                <div className="flex-1">
                  <input
                    value={item.nama_barang}
                    onChange={e => updateItem(i, 'nama_barang', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Nama barang"
                  />
                </div>
                <div className="w-20">
                  <input
                    type="number"
                    value={item.qty}
                    min={1}
                    onChange={e => updateItem(i, 'qty', parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="w-24">
                  <input
                    value={item.satuan}
                    onChange={e => updateItem(i, 'satuan', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="pcs"
                  />
                </div>
                {items.length > 1 && (
                  <button type="button" onClick={() => removeItem(i)} className="text-red-500 hover:text-red-600 p-2">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-red-500 text-sm">{error}</p>}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition disabled:opacity-50"
          >
            {loading ? 'Menyimpan...' : 'Simpan Surat Jalan'}
          </button>
        </div>
      </form>
    </div>
  );
}
