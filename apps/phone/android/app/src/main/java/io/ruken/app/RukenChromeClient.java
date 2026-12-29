package io.ruken.app;

import android.Manifest;
import android.os.Message;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import java.util.Arrays;
import java.util.List;

/** What a page asks of its window: full screen, which Capacitor turns down, a second window, and the camera. */
final class RukenChromeClient extends BridgeWebChromeClient {

    private final Bridge bridge;
    private WebView unseen;
    private View full;
    private CustomViewCallback leaving;
    private final ActivityResultLauncher<String> camera;
    private PermissionRequest asking;

    /** Back leaves full screen before it leaves the page. */
    private final OnBackPressedCallback back = new OnBackPressedCallback(false) {
        @Override
        public void handleOnBackPressed() {
            onHideCustomView();
        }
    };

    RukenChromeClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
        camera = bridge.registerForActivityResult(new ActivityResultContracts.RequestPermission(), this::onCamera);
        bridge.getWebView().getSettings().setSupportMultipleWindows(true);
        bridge.getActivity().getOnBackPressedDispatcher().addCallback(bridge.getActivity(), back);
    }

    @Override
    public void onShowCustomView(View view, CustomViewCallback callback) {
        if (full != null) {
            callback.onCustomViewHidden();
            return;
        }
        full = view;
        leaving = callback;
        // Over the whole window, bars and camera notch included.
        decor().addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        bars().setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars().hide(WindowInsetsCompat.Type.systemBars());
        back.setEnabled(true);
    }

    @Override
    public void onHideCustomView() {
        if (full == null) return;
        decor().removeView(full);
        full = null;
        bars().show(WindowInsetsCompat.Type.systemBars());
        back.setEnabled(false);
        leaving.onCustomViewHidden();
        leaving = null;
    }

    /**
     * The app has one window, so a page that asks for another (a Share button, a link that opens beside the page) gets one
     * nobody sees. It stays until the page says where it should go, and that opens where any other address would.
     */
    @Override
    public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message answer) {
        if (!isUserGesture) return false;
        closeUnseen();
        unseen = new WebView(view.getContext());
        unseen.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView window, WebResourceRequest request) {
                if (!bridge.launchIntent(request.getUrl())) view.loadUrl(request.getUrl().toString());
                view.post(RukenChromeClient.this::closeUnseen);
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView window, RenderProcessGoneDetail detail) {
                closeUnseen();
                return true;
            }
        });
        ((WebView.WebViewTransport) answer.obj).setWebView(unseen);
        answer.sendToTarget();
        return true;
    }

    @Override
    public void onCloseWindow(WebView window) {
        if (window == unseen) closeUnseen();
    }

    private void closeUnseen() {
        if (unseen != null) unseen.destroy();
        unseen = null;
    }

    @Override
    public void onPermissionRequest(PermissionRequest request) {
        List<String> wanted = Arrays.asList(request.getResources());
        boolean picture = wanted.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
        if (!picture && !wanted.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
            super.onPermissionRequest(request);
        } else if (picture && Links.mayUseCamera(request.getOrigin().toString())) {
            if (asking != null) asking.deny();
            asking = request;
            camera.launch(Manifest.permission.CAMERA);
        } else {
            request.deny();
        }
    }

    private void onCamera(boolean allowed) {
        if (asking == null) return;
        // The picture and never the sound, whatever else was asked for.
        if (allowed) asking.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
        else asking.deny();
        asking = null;
    }

    private ViewGroup decor() {
        return (ViewGroup) bridge.getActivity().getWindow().getDecorView();
    }

    private WindowInsetsControllerCompat bars() {
        return WindowCompat.getInsetsController(bridge.getActivity().getWindow(), decor());
    }
}
