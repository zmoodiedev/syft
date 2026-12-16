package syft.cooking.app;

import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends BridgeActivity {

    private static final Pattern URL = Pattern.compile("https?://\\S+", Pattern.CASE_INSENSITIVE);
    // Video sites don't publish recipe data. The server knows how to handle these.
    private static final Pattern SERVER_HANDLED = Pattern.compile(
        "^https?://([^/]*\\.)?(tiktok\\.com|instagram\\.com|youtube\\.com|youtu\\.be|facebook\\.com|fb\\.watch)(/|$)",
        Pattern.CASE_INSENSITIVE);

    private ShareReader reader;
    /** Vercel's bypass secret for a protected staging build (see capacitor.config.ts), or null. */
    private String bypass;
    private View overlay;
    // The loading screen stays up until the page we sent the user to has loaded.
    private String hideOverlayOnLoad;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(GoogleSignInPlugin.class);
        super.onCreate(savedInstanceState);
        bypass = getBridge().getConfig().getPluginConfiguration("SyftApp").getString("vercelBypass", null);
        if (bypass != null && bypass.isEmpty()) bypass = null;
        ShareReader.bypassSecret = bypass;
        // Syft is always light: dark status and navigation bar icons, even in the phone's dark mode.
        EdgeToEdge.enable(this,
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT));

        // Back goes back a page, like a browser. Only on the first page does it leave the app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (overlay != null) return; // reading a shared recipe; let it finish
                WebView web = getBridge().getWebView();
                if (web.canGoBack()) {
                    web.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        });
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                String url = webView.getUrl();
                if (hideOverlayOnLoad != null && url != null && url.startsWith(hideOverlayOnLoad)) {
                    hideOverlayOnLoad = null;
                    // The page has loaded. Give React a moment to draw before uncovering it.
                    webView.postDelayed(MainActivity.this::hideOverlay, 600);
                }
            }
        });
        handleShare(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShare(intent);
    }

    /** "Share > Save to Syft" from another app. */
    private void handleShare(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String type = intent.getType();
        if (type == null || !type.startsWith("text/")) return;

        String text = orEmpty(intent.getStringExtra(Intent.EXTRA_TEXT)).trim();
        String subject = orEmpty(intent.getStringExtra(Intent.EXTRA_SUBJECT)).trim();
        // Handled once. Rotating the screen shouldn't share it again.
        intent.setAction(null);
        if (text.isEmpty()) return;

        String origin = origin();
        Matcher m = URL.matcher(text);
        if (!m.find()) {
            // Plain text, like a recipe copied from a note. The add page sorts it out.
            go(origin + "/add-recipe?text=" + Uri.encode(text) + "&title=" + Uri.encode(subject));
            return;
        }
        String url = m.group().replaceAll("[.,;!?)\\]]+$", "");

        if (SERVER_HANDLED.matcher(url).find()) {
            go(origin + "/add-recipe?url=" + Uri.encode(url));
            return;
        }

        if (reader != null) return; // one at a time
        showOverlay(Uri.parse(url).getHost());
        reader = new ShareReader(this);
        reader.read(origin, url, new ShareReader.Callback() {
            @Override
            public void onResult(String payloadJson) {
                reader = null;
                // A full load, not a hash change on whatever page is showing: a navigation
                // still in flight (common on a cold start) would otherwise replace it.
                String target = origin + "/add-recipe/clip";
                String hash = Uri.encode(payloadJson);
                WebView web = getBridge().getWebView();
                String current = web.getUrl();
                if (current != null && current.split("[?#]")[0].equals(target) && web.getProgress() == 100) {
                    // Already on the clip page and settled: a hash change is enough, and the
                    // page doesn't reload, so there's no load event to wait for.
                    web.evaluateJavascript("location.hash=" + JSONObject.quote(hash), null);
                    web.postDelayed(MainActivity.this::hideOverlay, 700);
                } else {
                    hideOverlayOnLoad = target;
                    go(target + "#" + hash);
                }
            }

            @Override
            public void onFail() {
                reader = null;
                // Fall back to the server import. It explains what to do if the site blocks it.
                String target = origin + "/add-recipe";
                hideOverlayOnLoad = target;
                go(target + "?url=" + Uri.encode(url));
            }
        });
    }

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    /**
     * Native "Reading the recipe" screen. Shows the instant a link is shared, before the web page
     * (or the whole app, on a cold start) has loaded, so it's clear something is happening.
     */
    private void showOverlay(String host) {
        if (overlay != null) return;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(32), dp(32), dp(32), dp(32));
        box.setBackgroundColor(Color.parseColor("#FAF6EE"));
        box.setClickable(true); // swallow taps meant for the page underneath

        ImageView ollie = new ImageView(this);
        ollie.setImageResource(R.drawable.ollie_chef);
        ollie.setContentDescription(null);
        box.addView(ollie, new LinearLayout.LayoutParams(dp(120), dp(140)));

        TextView title = new TextView(this);
        title.setText("Reading the recipe.");
        title.setTextColor(Color.parseColor("#2C1A0E"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 26);
        title.setTypeface(Typeface.create("serif", Typeface.BOLD));
        title.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tp.topMargin = dp(20);
        box.addView(title, tp);

        TextView note = new TextView(this);
        String from = host == null ? "" : host.replaceFirst("^www\\.", "");
        note.setText(from.isEmpty() ? "This takes a few seconds." : "Pulling it from " + from + ". This takes a few seconds.");
        note.setTextColor(Color.parseColor("#7A6860"));
        note.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        note.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        np.topMargin = dp(8);
        box.addView(note, np);

        ProgressBar spinner = new ProgressBar(this);
        spinner.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#D4883A")));
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(dp(32), dp(32));
        sp.topMargin = dp(24);
        box.addView(spinner, sp);

        box.setAlpha(0f);
        ((ViewGroup) findViewById(android.R.id.content)).addView(box,
            new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        box.animate().alpha(1f).setDuration(150).start();
        overlay = box;
        // Safety net, in case the page never reports that it loaded.
        box.postDelayed(() -> { if (overlay == box) hideOverlay(); }, 45_000);
    }

    private void hideOverlay() {
        View v = overlay;
        if (v == null) return;
        overlay = null;
        v.animate().alpha(0f).setDuration(250).withEndAction(() -> {
            ViewGroup parent = (ViewGroup) v.getParent();
            if (parent != null) parent.removeView(v);
        }).start();
    }

    private void go(String address) {
        WebView web = getBridge().getWebView();
        if (bypass != null && address.startsWith(origin())) {
            // Pages we open ourselves carry the secret too, in case Vercel's cookie isn't set yet.
            Map<String, String> headers = new HashMap<>();
            headers.put("x-vercel-protection-bypass", bypass);
            headers.put("x-vercel-set-bypass-cookie", "true");
            web.post(() -> web.loadUrl(address, headers));
        } else {
            web.post(() -> web.loadUrl(address));
        }
    }

    private String origin() {
        String s = getBridge().getServerUrl();
        if (s == null || s.isEmpty()) s = getBridge().getAppUrl();
        Uri u = Uri.parse(s);
        String port = u.getPort() == -1 ? "" : ":" + u.getPort();
        return u.getScheme() + "://" + u.getHost() + port;
    }

    private static String orEmpty(String s) {
        return s == null ? "" : s;
    }
}
