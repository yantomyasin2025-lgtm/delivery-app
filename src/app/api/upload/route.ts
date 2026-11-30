import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { addDeliveryDoc } from '@/lib/db';
import { randomUUID } from 'crypto';
import path from 'path';
import fs from 'fs';

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const formData = await req.formData();
  const file = formData.get('file') as File;
  const sjId = formData.get('sj_id') as string;
  const notes = formData.get('notes') as string;

  if (!file || !sjId) return NextResponse.json({ error: 'Data tidak lengkap' }, { status: 400 });

  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const ext = file.name.split('.').pop();
  const fileName = `${randomUUID()}.${ext}`;
  const filePath = path.join(uploadDir, fileName);

  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(filePath, buffer);

  addDeliveryDoc({
    id: randomUUID(),
    surat_jalan_id: sjId,
    uploaded_by: session.user.id!,
    file_url: `/uploads/${fileName}`,
    file_name: file.name,
    notes: notes || undefined,
  });

  return NextResponse.json({ success: true, file_url: `/uploads/${fileName}` });
}
