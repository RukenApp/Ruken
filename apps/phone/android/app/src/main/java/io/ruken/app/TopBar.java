package io.ruken.app;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.view.View;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewCompat;
import com.getcapacitor.Bridge;

/**
 * Ruken's pages run behind the clock and battery, and are told how high those are (`--window-top` in src/lib/ui/tokens.css).
 * The page stays clear of everything else: the camera, the keyboard, and the bar at the bottom. So does a page that isn't
 * ours, as the age check is, which knows nothing of the clock. This stands in for Capacitor's own handling, which hands a
 * page all four sides or none.
 */
final class TopBar {

    /** The first web view that tells a page how high the clock is and gets it right (https://issues.chromium.org/issues/40699457). */
    private static final int FIRST_WEB_VIEW = 140;

    private static final int BARS = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();

    private TopBar() {}

    static boolean canBeClear(Context context) {
        PackageInfo webView = WebViewCompat.getCurrentWebViewPackage(context);
        if (webView == null || webView.versionName == null) return false;
        try {
            return Integer.parseInt(webView.versionName.split("\\.", 2)[0]) >= FIRST_WEB_VIEW;
        } catch (NumberFormatException error) {
            return false;
        }
    }

    static void fit(Bridge bridge) {
        WebView web = bridge.getWebView();
        Links links = new Links(bridge.getServerUrl());
        boolean canBeClear = canBeClear(bridge.getContext());
        View window = bridge.getActivity().getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(window, (view, insets) -> {
            Insets bars = insets.getInsets(BARS);
            // Before the first page there is no address, and the first page is ours.
            String page = web.getUrl();
            boolean clear = canBeClear && (page == null || links.isOwn(page) || NoConnection.isScreen(page));
            int keyboard = insets.isVisible(WindowInsetsCompat.Type.ime()) ? insets.getInsets(WindowInsetsCompat.Type.ime()).bottom : 0;
            view.setPadding(bars.left, clear ? 0 : bars.top, bars.right, Math.max(keyboard, bars.bottom));
            // Set to nothing and not "consumed", or the web view keeps the last ones it heard (https://issues.chromium.org/issues/461332423).
            return new WindowInsetsCompat.Builder(insets).setInsets(BARS, Insets.of(0, clear ? bars.top : 0, 0, 0)).build();
        });
        window.requestApplyInsets();
    }
}
