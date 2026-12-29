package io.ruken.app;

import android.graphics.Bitmap;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;

/** Shows the No connection screen when a page can't be fetched at all. A page that answers "not found" is still the site's own. */
final class RukenWebViewClient extends BridgeWebViewClient {

    /** No page has come since the last one that failed, so the next failure says "Still no connection". */
    private boolean lost;

    /** The page now loading hasn't failed. Android says a page "finished" even when it never came. */
    private boolean coming;

    /** The page that failed and hasn't "finished" yet. */
    private String failed;

    RukenWebViewClient(Bridge bridge) {
        super(bridge);
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (request.isForMainFrame()) return super.shouldOverrideUrlLoading(view, request);
        // A frame holds a game: it may move about the web inside itself, and opens nothing on the phone.
        return !Links.isWeb(request.getUrl().toString());
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap favicon) {
        super.onPageStarted(view, url, favicon);
        coming = !NoConnection.isScreen(url);
        failed = null;
    }

    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        super.onReceivedError(view, request, error);
        if (!request.isForMainFrame()) return;
        coming = false;
        failed = request.getUrl().toString();
    }

    @Override
    public void onPageFinished(WebView view, String url) {
        super.onPageFinished(view, url);
        if (coming) lost = false;
        if (failed == null) return;
        // Only now: Android puts an error page of its own up first, which would take the place of a screen asked for before it.
        NoConnection.show(view, failed, lost);
        failed = null;
        lost = true;
    }
}
