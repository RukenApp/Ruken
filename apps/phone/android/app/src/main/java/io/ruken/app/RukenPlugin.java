package io.ruken.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Set;
import org.json.JSONObject;

/** Everything the app adds to the site: it says it is the app, opens links, and sends the rest of the web elsewhere. */
@CapacitorPlugin(name = "Ruken")
public class RukenPlugin extends Plugin {

    /** What the No connection screen asks for. It is a page with no native parts, so it asks by going here. */
    private static final String OPEN_NETWORK_SETTINGS = "ruken-app://network-settings";
    private static final String TRY_AGAIN = "ruken-app://again";

    private Links links;

    @Override
    public void load() {
        String site = bridge.getServerUrl();
        links = new Links(site);
        bridge.setWebViewClient(new RukenWebViewClient(bridge));
        // Capacitor falls back to a way in that every frame can use, games included, where the phone's web view is too old
        // to tell frames apart. Then nobody gets one, and Ruken works as it does in a browser.
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) bridge.getWebView().removeJavascriptInterface("androidBridge");
        // Before the site's own code, on its own pages only. The computer app sets the same thing (apps/desktop).
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            String about = "{kind:'phone',system:'android',version:" + JSONObject.quote(BuildConfig.VERSION_NAME) +
                (TopBar.canBeClear(getContext()) ? ",behindClock:true}" : "}");
            WebViewCompat.addDocumentStartJavaScript(bridge.getWebView(), "window.rukenApp=Object.freeze(" + about + ")", Set.of(site));
        }
    }

    /** Capacitor asks this about every page the window goes to: false opens it here, true means it was dealt with. */
    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        String address = url.toString();
        // Only our own screen may ask: a page on the web can't open the phone's settings, or go back.
        if (OPEN_NETWORK_SETTINGS.equals(address)) {
            if (NoConnection.isShown(bridge.getWebView())) open(new Intent(Settings.ACTION_WIRELESS_SETTINGS));
            return true;
        }
        if (TRY_AGAIN.equals(address)) {
            if (NoConnection.isShown(bridge.getWebView())) NoConnection.again(bridge.getWebView());
            return true;
        }
        return switch (links.where(address)) {
            case HERE -> false;
            case OUTSIDE -> {
                open(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
                yield true;
            }
            case NOWHERE -> true;
        };
    }

    /** A link someone pressed elsewhere on the phone. Capacitor calls this for the one that started the app too. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        // Android hands the old link over again when the app is opened from the list of recent apps.
        boolean again = (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (again || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        String page = links.page(intent.getDataString());
        if (page == null) return;
        WebView web = bridge.getWebView();
        if (!page.equals(web.getUrl())) web.loadUrl(page);
    }

    private void open(Intent intent) {
        try {
            getActivity().startActivity(intent);
        } catch (ActivityNotFoundException error) {
            // Nothing on this phone opens it, and the page they are on is still there.
        }
    }
}
