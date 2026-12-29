package io.ruken.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/** The app's one window: ruken.io, with the parts in RukenPlugin around it. */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RukenPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // A phone whose web view is missing or too old has no bridge, and Capacitor says so on the screen.
        if (bridge == null) return;
        // Asked last, so full screen's own Back (RukenChromeClient) comes first.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                back();
            }
        });
        bridge.getWebView().setWebChromeClient(new RukenChromeClient(bridge));
    }

    /**
     * Asks the sheet on top to close, as Chrome's own Back and the site's gamepad layer do (src/lib/pad/pad-focus.ts), and says
     * whether there was one to ask. A sheet may stay, as the cookie one does, so each is asked once and the next Back leaves.
     */
    private static final String CLOSE_SHEET =
        "(() => { const sheet = [...document.querySelectorAll('dialog:modal')].at(-1);" +
        " if (!sheet || sheet.rukenAsked) return false;" +
        " sheet.rukenAsked = true; sheet.addEventListener('close', () => { sheet.rukenAsked = false; }, { once: true });" +
        " if (sheet.dispatchEvent(new Event('cancel', { cancelable: true }))) sheet.close();" +
        " return true; })()";

    /** A page that is stuck, or just leaving, never answers. Back works all the same. */
    private static final long ANSWER_MS = 500;

    private void back() {
        WebView web = bridge.getWebView();
        boolean[] answered = { false };
        web.evaluateJavascript(CLOSE_SHEET, closed -> {
            if (answered[0]) return;
            answered[0] = true;
            if (!"true".equals(closed)) leave(web);
        });
        web.postDelayed(() -> {
            if (answered[0]) return;
            answered[0] = true;
            leave(web);
        }, ANSWER_MS);
    }

    /** Always one step back, and from the first page out to the phone, with Ruken kept as it was. */
    private void leave(WebView web) {
        // The page before No connection is the one that failed, and would only lead here again.
        int steps = NoConnection.isAfterItsPage(web) ? -2 : -1;
        if (web.canGoBackOrForward(steps)) web.goBackOrForward(steps);
        else moveTaskToBack(true);
    }
}
