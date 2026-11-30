import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getDrivers, createUser } from '@/lib/db';
import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json(await getDrivers());
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session || (session.user as any).role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { username, name, password } = await req.json();
  if (!username || !name || !password) return NextResponse.json({ error: 'Data tidak lengkap' }, { status: 400 });

  const hashedPw = await bcrypt.hash(password, 10);
  await createUser(randomUUID(), username, hashedPw, name, 'driver');
  return NextResponse.json({ success: true }, { status: 201 });
}
