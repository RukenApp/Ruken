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

    /** Always one step back, and from the first page out to the phone, with Ruken kept as it was. */
    private void back() {
        WebView web = bridge.getWebView();
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }
}
