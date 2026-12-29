import Capacitor

/// The app's one window: ruken.io, with the parts in RukenPlugin around it.
final class RukenViewController: CAPBridgeViewController {
    private var noConnection: NoConnection?
    private var windows: Windows?

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(RukenPlugin())
        guard let web = webView, let handler = web.navigationDelegate as? WKNavigationDelegate & NSObject else { return }
        let noConnection = NoConnection(before: handler)
        // A web view doesn't keep its delegate.
        self.noConnection = noConnection
        web.navigationDelegate = noConnection
        if let site = bridge?.config.serverURL, let handler = web.uiDelegate as? WKUIDelegate & NSObject {
            let windows = Windows(before: handler, links: Links(site: site))
            self.windows = windows
            web.uiDelegate = windows
        }
        // An iPhone has no Back button: a swipe from the edge is how people go back in Safari too.
        web.allowsBackForwardNavigationGestures = true
        statusBarStyle = .lightContent
    }
}
