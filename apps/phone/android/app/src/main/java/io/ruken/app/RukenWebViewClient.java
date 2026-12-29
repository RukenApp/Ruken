package io.ruken.app;

import android.graphics.Bitmap;
import android.webkit.RenderProcessGoneDetail;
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

    private final Bridge bridge;

    RukenWebViewClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    /** A game took more memory than the phone has. Android would close the whole app: this opens Ruken afresh. */
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        super.onRenderProcessGone(view, detail);
        bridge.getActivity().recreate();
        return true;
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (request.isForMainFrame()) return super.shouldOverrideUrlLoading(view, request);
        // A frame holds a game: it may move about inside itself, and opens nothing on the phone.
        return !Links.mayFillAFrame(request.getUrl().getScheme());
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap favicon) {
        super.onPageStarted(view, url, favicon);
        coming = !NoConnection.isScreen(url);
    }

    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        super.onReceivedError(view, request, error);
        if (!request.isForMainFrame()) return;
        coming = false;
        NoConnection.show(view, request.getUrl().toString(), lost);
        lost = true;
    }

    @Override
    public void onPageFinished(WebView view, String url) {
        super.onPageFinished(view, url);
        if (coming) lost = false;
    }
}
