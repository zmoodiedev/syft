package syft.cooking.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Reads a recipe from a shared link, on the phone. Loads the page in an invisible WebView, like a
 * normal browser visit, then runs the same extractor the Save to Syft bookmarklet uses. Sites that
 * block Syft's server still work, because the request comes from the user's own phone.
 */
class ShareReader {
    /** Vercel's bypass secret for a protected staging build, set by MainActivity. Null otherwise. */
    static volatile String bypassSecret;

    interface Callback {
        /** The extractor's payload, as JSON. */
        void onResult(String payloadJson);
        /** Couldn't read the page. */
        void onFail();
    }

    private static final String TAG = "SyftShare";
    // Logged when no recipe data turns up, to see what the page looked like to us.
    private static final String DIAG = "JSON.stringify({u:location.href,t:document.title,ld:document.querySelectorAll('script[type=\"application/ld+json\"]').length,len:document.body?document.body.innerText.length:0,head:document.body?document.body.innerText.slice(0,200):''})";

    private static final long TIMEOUT_MS = 25_000;
    private static final long FIRST_TRY_DELAY_MS = 600;
    private static final long RETRY_DELAY_MS = 1_500;
    private static final int MAX_TRIES = 5;

    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView webView;
    private String script;
    private String lastText; // best "page text" result so far, used if no recipe data shows up
    private int tries = 0;
    private boolean tryScheduled = false;
    private boolean finished = false;
    private Callback callback;

    ShareReader(Activity activity) {
        this.activity = activity;
    }

    void read(String origin, String pageUrl, Callback callback) {
        this.callback = callback;
        main.postDelayed(this::timeout, TIMEOUT_MS);
        new Thread(() -> {
            String s = fetchText(origin + "/api/clip/extractor");
            main.post(() -> {
                if (finished) return;
                if (s == null) { fail(); return; }
                script = s;
                load(pageUrl);
            });
        }).start();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void load(String pageUrl) {
        webView = new WebView(activity);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setLoadsImagesAutomatically(false); // the recipe photo's address is in the data, no need to download it
        settings.setMediaPlaybackRequiresUserGesture(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Stay on the web. Don't let the page open other apps.
                String scheme = request.getUrl().getScheme();
                return !"http".equals(scheme) && !"https".equals(scheme);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                Log.i(TAG, "page finished: " + url);
                scheduleTry(FIRST_TRY_DELAY_MS);
            }
        });
        // Attached but invisible: some WebViews pause pages that aren't in a window.
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(1, 1);
        webView.setAlpha(0f);
        ((ViewGroup) activity.findViewById(android.R.id.content)).addView(webView, params);
        webView.loadUrl(pageUrl);
    }

    private void scheduleTry(long delay) {
        if (finished || tryScheduled) return;
        tryScheduled = true;
        main.postDelayed(() -> {
            tryScheduled = false;
            attempt();
        }, delay);
    }

    private void attempt() {
        if (finished || webView == null) return;
        tries++;
        webView.evaluateJavascript(script, raw -> {
            if (finished) return;
            String json = unwrap(raw);
            String kind = kindOf(json);
            Log.i(TAG, "try " + tries + ": " + kind);
            if ("recipe".equals(kind)) {
                finish(json);
                return;
            }
            if ("text".equals(kind)) lastText = json;
            if (webView != null) webView.evaluateJavascript(DIAG, d -> Log.i(TAG, "page: " + d));
            // Some pages add their recipe data after loading. Give them a few more chances.
            if (tries < MAX_TRIES) scheduleTry(RETRY_DELAY_MS);
            else if (lastText != null) finish(lastText);
            else fail();
        });
    }

    private void timeout() {
        if (finished) return;
        Log.i(TAG, "timed out, text " + (lastText != null));
        if (lastText != null) finish(lastText);
        else fail();
    }

    private void finish(String json) {
        if (finished) return;
        finished = true;
        cleanUp();
        callback.onResult(json);
    }

    private void fail() {
        if (finished) return;
        Log.i(TAG, "failed");
        finished = true;
        cleanUp();
        callback.onFail();
    }

    private void cleanUp() {
        main.removeCallbacksAndMessages(null);
        if (webView != null) {
            webView.stopLoading();
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
            webView = null;
        }
    }

    /** evaluateJavascript hands back a JSON value. The extractor returns a string of JSON. */
    private static String unwrap(String raw) {
        try {
            Object v = new JSONTokener(raw).nextValue();
            return v instanceof String ? (String) v : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static String kindOf(String json) {
        if (json == null) return null;
        try {
            JSONObject o = new JSONObject(json);
            if ("text".equals(o.optString("kind")) && o.optString("text").trim().length() < 40) return null;
            return o.optString("kind", null);
        } catch (Exception e) {
            return null;
        }
    }

    private static String fetchText(String address) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(address).openConnection();
            if (bypassSecret != null) conn.setRequestProperty("x-vercel-protection-bypass", bypassSecret);
            conn.setConnectTimeout(8_000);
            conn.setReadTimeout(8_000);
            if (conn.getResponseCode() != 200) return null;
            try (InputStream in = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return out.toString(StandardCharsets.UTF_8.name());
            }
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
