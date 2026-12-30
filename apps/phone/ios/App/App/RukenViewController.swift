import Capacitor

/// The app's one window: ruken.io, with the parts in RukenPlugin around it.
final class RukenViewController: CAPBridgeViewController {
    private var noConnection: NoConnection?
    private var windows: Windows?

    private var saidTop = false

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(RukenPlugin())
        guard let web = webView, let site = bridge?.config.serverURL,
              let handler = web.navigationDelegate as? WKNavigationDelegate & NSObject else { return }
        let links = Links(site: site)
        let noConnection = NoConnection(before: handler, links: links)
        // A web view doesn't keep its delegate.
        self.noConnection = noConnection
        web.navigationDelegate = noConnection
        if let handler = web.uiDelegate as? WKUIDelegate & NSObject {
            let windows = Windows(before: handler, links: links)
            self.windows = windows
            web.uiDelegate = windows
        }
        // An iPhone has no Back button: a swipe from the edge is how people go back in Safari too.
        web.allowsBackForwardNavigationGestures = true
        statusBarStyle = .lightContent
        sayTop(TopBar.windowTop())
    }

    /// The first time the app is opened its window has no size yet when the page is asked for. It has one before the page comes.
    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        sayTop(view.safeAreaInsets.top)
    }

    private func sayTop(_ top: CGFloat) {
        guard !saidTop, top > 0, let web = webView, let site = bridge?.config.serverURL else { return }
        saidTop = true
        web.configuration.userContentController.addUserScript(TopBar.firstPage(origin: site.absoluteString, top: top))
    }
}
