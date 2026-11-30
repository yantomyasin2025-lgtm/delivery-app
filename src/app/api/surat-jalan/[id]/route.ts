import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getSuratJalanById, assignDriver, markDelivered } from '@/lib/db';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const data = await getSuratJalanById(id);
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  if (body.action === 'assign_driver' && body.driver_id) {
    await assignDriver(id, body.driver_id);
    return NextResponse.json({ success: true });
  }

  if (body.action === 'mark_delivered') {
    await markDelivered(id);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
