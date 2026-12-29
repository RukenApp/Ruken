package io.ruken.app;

import android.net.Uri;
import android.webkit.WebView;

/** The No connection screen, which is kept inside the app (www/offline.html). */
final class NoConnection {

    private static final String SCREEN = "file:///android_asset/public/offline.html";

    private NoConnection() {}

    /** @param address the page that didn't come, which Try again asks for */
    static void show(WebView web, String address, boolean still) {
        web.loadUrl(SCREEN + "#network&" + (still ? "still&" : "") + "to=" + Uri.encode(address));
    }

    static boolean isShown(WebView web) {
        return isScreen(web.getUrl());
    }

    static boolean isScreen(String address) {
        return address != null && address.startsWith(SCREEN);
    }
}
