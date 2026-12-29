package io.ruken.app;

import android.net.Uri;
import android.webkit.WebBackForwardList;
import android.webkit.WebView;

/** The No connection screen, which is kept inside the app (www/offline.html). */
final class NoConnection {

    private static final String SCREEN = "file:///android_asset/public/offline.html";

    private NoConnection() {}

    /** @param address the page that didn't come, which Try again asks for */
    static void show(WebView web, String address, boolean still) {
        web.loadUrl(SCREEN + "#network&asks&" + (still ? "still&" : "") + "to=" + Uri.encode(address));
    }

    /** Try again. Back to the page where it is the one before this screen, as asking for it anew would keep it twice. */
    static void again(WebView web) {
        if (isAfterItsPage(web)) web.goBack();
        else web.evaluateJavascript("location.replace(says.get('to'))", null);
    }

    /**
     * Whether the page that didn't come is the one before this screen. Android's web view keeps it there, but only after it
     * has said the page failed, so this holds once the screen has come.
     */
    static boolean isAfterItsPage(WebView web) {
        WebBackForwardList been = web.copyBackForwardList();
        int now = been.getCurrentIndex();
        if (now < 1 || !isScreen(been.getItemAtIndex(now).getUrl())) return false;
        return been.getItemAtIndex(now).getUrl().endsWith("to=" + Uri.encode(been.getItemAtIndex(now - 1).getUrl()));
    }

    static boolean isShown(WebView web) {
        return isScreen(web.getUrl());
    }

    static boolean isScreen(String address) {
        return address != null && address.startsWith(SCREEN);
    }
}
