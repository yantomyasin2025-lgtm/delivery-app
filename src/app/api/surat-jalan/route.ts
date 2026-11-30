import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getSuratJalanList, createSuratJalan } from '@/lib/db';
import { randomUUID } from 'crypto';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || undefined;
  const user = session.user!;
  const driverId = (user as any).role === 'driver' ? user.id : (searchParams.get('driverId') || undefined);

  const data = await getSuratJalanList({ status, driverId });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { nomor_sj, tujuan, keterangan, items } = body;

  if (!nomor_sj || !tujuan || !items?.length) {
    return NextResponse.json({ error: 'Data tidak lengkap' }, { status: 400 });
  }

  const id = randomUUID();
  await createSuratJalan({
    id,
    nomor_sj,
    tujuan,
    keterangan,
    created_by: session.user!.id!,
    items: items.map((item: any) => ({ ...item, id: randomUUID() })),
  });

  return NextResponse.json({ id }, { status: 201 });
}
