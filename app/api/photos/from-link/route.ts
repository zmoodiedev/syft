import { NextResponse } from 'next/server';
import { reportError } from '@/lib/error-log';
import { checkRateLimit, uploadLimit } from '@/lib/rate-limit';
import { PhotoError, savePhotoFromWeb } from '@/lib/save-photo';
import { confirmedUser } from '@/lib/signed-in';

export const runtime = 'nodejs';

/** Checks a photo from another website and keeps a copy. Returns the copy's address. */
export async function POST(request: Request) {
  const uid = await confirmedUser(request);
  if (typeof uid !== 'string') return uid;
  const limited = await checkRateLimit(uploadLimit, uid);
  if (limited) return limited;

  const { url } = await request.json().catch(() => ({}));
  if (typeof url !== 'string' || url.length > 4000) return NextResponse.json({ error: "That doesn't look like a link." }, { status: 400 });

  try {
    return NextResponse.json({ imageUrl: await savePhotoFromWeb(url, uid) });
  } catch (error) {
    if (error instanceof PhotoError) return NextResponse.json({ error: error.message }, { status: error.status });
    await reportError('api/photos/from-link', error);
    return NextResponse.json({ error: "We couldn't add that photo. Try again in a minute." }, { status: 500 });
  }
}
