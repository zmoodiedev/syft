import { extractorSource } from '@/app/lib/clip';

// The Android app's share target fetches this and runs it on the shared page, in a WebView on
// the phone. Serving it from here keeps one copy of the extractor, and fixes reach the app
// without an app update. It evaluates to a JSON string so the WebView can hand it back.
export const dynamic = 'force-static';

export function GET() {
  return new Response(`JSON.stringify(${extractorSource()})`, {
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
