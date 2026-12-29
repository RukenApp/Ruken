package io.ruken.app;

import android.content.Intent;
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

    /** The page that failed, until the No connection screen for it has come. */
    private String failed;

    private final Bridge bridge;

    RukenWebViewClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    /** A game took more memory than the phone has. Android would close the whole app: this opens Ruken afresh. */
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        super.onRenderProcessGone(view, detail);
        // Without the link that started the app, which may be the game that did this.
        bridge.getActivity().setIntent(new Intent(bridge.getContext(), MainActivity.class));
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
        if (failed != null && !coming) lost = true;
        failed = null;
    }

    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        super.onReceivedError(view, request, error);
        if (!request.isForMainFrame()) return;
        coming = false;
        failed = request.getUrl().toString();
    }

    /** The new page is about to be seen in place of the last one. */
    @Override
    public void onPageCommitVisible(WebView view, String url) {
        super.onPageCommitVisible(view, url);
        view.requestApplyInsets();
    }

    @Override
    public void onPageFinished(WebView view, String url) {
        super.onPageFinished(view, url);
        if (coming) lost = false;
    }

    /**
     * A page took the place of the last one. Android puts an error page of its own up some time after it says a page failed and
     * "finished", and that would cancel a screen asked for before it. So this asks each time, until the screen has come.
     */
    @Override
    public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
        super.doUpdateVisitedHistory(view, url, isReload);
        if (failed != null && !NoConnection.isScreen(url)) NoConnection.show(view, failed, lost);
    }
}
