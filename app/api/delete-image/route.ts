import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { auth, db } from '@/lib/firebase-admin';
import { photoId } from '@/lib/photos';

// Specify Node.js runtime for Cloudinary compatibility
export const runtime = 'nodejs';

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export async function POST(request: NextRequest) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  let uid: string;
  try {
    uid = (await auth.verifyIdToken(token)).uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { imageUrl } = await request.json();

    if (!imageUrl) {
      return NextResponse.json(
        { error: 'No image URL provided' },
        { status: 400 }
      );
    }

    const publicId = photoId(imageUrl);

    if (!publicId) {
      return NextResponse.json({
        success: true,
        message: 'No valid Cloudinary image to delete',
        imageUrl
      });
    }

    // Only the person who uploaded an image may delete it. Uploads carry a uid_<account> tag;
    // images from before tagging can't be deleted here (they're left in place, which is harmless).
    let tags: string[] = [];
    try {
      const resource = await cloudinary.api.resource(publicId, { resource_type: 'image', tags: true });
      tags = (resource.tags as string[] | undefined) ?? [];
    } catch (error) {
      const code = (error as { error?: { http_code?: number } })?.error?.http_code;
      if (code === 404) return NextResponse.json({ success: true, message: 'Already gone' });
      throw error;
    }
    const owners = tags.filter(t => t.startsWith('uid_'));
    if (owners.length === 0) {
      // Uploaded before images were tagged, so we can't tell whose it is. Leave it alone, quietly:
      // this is the normal case when replacing an older profile or recipe photo.
      return NextResponse.json({ success: true, deleted: false, message: 'Older image, kept' });
    }
    if (!owners.includes(`uid_${uid}`)) {
      return NextResponse.json({ error: 'You can only delete your own images' }, { status: 403 });
    }

    // Keep it if a recipe (say, a friend's saved copy) or a profile still uses it.
    const [recipeRefs, userRefs] = await Promise.all([
      db.collection('recipes').where('imageUrl', '==', imageUrl).limit(1).get(),
      db.collection('users').where('photoURL', '==', imageUrl).limit(1).get(),
    ]);
    if (!recipeRefs.empty || !userRefs.empty) {
      return NextResponse.json({ success: true, message: 'Still in use, kept' });
    }

    const result = await new Promise<{ result: string }>((resolve, reject) => {
      cloudinary.uploader.destroy(
        publicId,
        { resource_type: 'image', invalidate: true }, // also clear cached copies
        (error, result) => {
          if (error) reject(error);
          else resolve(result as { result: string });
        }
      );
    });

    if (result.result !== 'ok' && result.result !== 'not found') {
      return NextResponse.json(
        { error: `Cloudinary deletion failed: ${result.result}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ 
      success: true,
      message: 'Image deleted successfully',
      publicId
    });
  } catch (error) {
    console.error('Error deleting image:', error);
    const errorMessage = error instanceof Error
      ? error.message
      : (typeof error === 'object' && error !== null && 'message' in error)
        ? String((error as { message: unknown }).message)
        : JSON.stringify(error);
    return NextResponse.json(
      { error: `Failed to delete image: ${errorMessage}` },
      { status: 500 }
    );
  }
} 