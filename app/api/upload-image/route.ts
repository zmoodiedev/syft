import { NextResponse } from 'next/server';
import { reportError } from '@/lib/error-log';
import { checkRateLimit, uploadLimit } from '@/lib/rate-limit';
import { PhotoError, savePhoto } from '@/lib/save-photo';
import { confirmedUser } from '@/lib/signed-in';

export const runtime = 'nodejs';

/** Checks an uploaded photo and stores it. Returns its address. */
export async function POST(request: Request) {
  const uid = await confirmedUser(request);
  if (typeof uid !== 'string') return uid;
  const limited = await checkRateLimit(uploadLimit, uid);
  if (limited) return limited;

  try {
    const file = (await request.formData()).get('file');
    if (!file || typeof file === 'string') return NextResponse.json({ error: 'Pick a photo first.' }, { status: 400 });
    if (file.size > 7 * 1024 * 1024) return NextResponse.json({ error: 'Pick a photo under 7 MB.' }, { status: 400 });
    return NextResponse.json({ imageUrl: await savePhoto(Buffer.from(await file.arrayBuffer()), uid) });
  } catch (error) {
    if (error instanceof PhotoError) return NextResponse.json({ error: error.message }, { status: error.status });
    await reportError('api/upload-image', error);
    return NextResponse.json({ error: "We couldn't add that photo. Try again in a minute." }, { status: 500 });
  }
}
