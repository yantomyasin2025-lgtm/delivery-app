import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { addDeliveryDoc } from '@/lib/db';
import { put } from '@vercel/blob';
import { randomUUID } from 'crypto';

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get('file') as File;
  const sjId = formData.get('sj_id') as string;
  const notes = formData.get('notes') as string;

  if (!file || !sjId) return NextResponse.json({ error: 'Data tidak lengkap' }, { status: 400 });

  const ext = file.name.split('.').pop();
  const fileName = `delivery-docs/${randomUUID()}.${ext}`;

  const blob = await put(fileName, file, { access: 'public' });

  await addDeliveryDoc({
    id: randomUUID(),
    surat_jalan_id: sjId,
    uploaded_by: session.user!.id!,
    file_url: blob.url,
    file_name: file.name,
    notes: notes || undefined,
  });

  return NextResponse.json({ success: true, file_url: blob.url });
}
