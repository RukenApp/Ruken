import Capacitor
import WebKit

/// Everything the app adds to the site: it says it is the app, opens links, and sends the rest of the web elsewhere.
@objc(RukenPlugin)
final class RukenPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    let identifier = "RukenPlugin"
    let jsName = "Ruken"
    let pluginMethods: [CAPPluginMethod] = []

    private var links: Links!

    override func load() {
        guard let bridge = bridge, let web = bridge.webView else { return }
        links = Links(site: bridge.config.serverURL)

        // Before the site's own code, and on its own pages only. The computer app sets the same thing (apps/desktop).
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
        let origin = bridge.config.serverURL.absoluteString
        web.configuration.userContentController.addUserScript(WKUserScript(
            source: "if (location.origin === '\(origin)') window.rukenApp = Object.freeze({ kind: 'phone', system: 'ios', version: '\(version)', behindClock: true })",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let script = TopBar.firstPage(origin: origin) { web.configuration.userContentController.addUserScript(script) }

        for name in [Notification.Name.capacitorOpenURL, .capacitorOpenUniversalLink] {
            NotificationCenter.default.addObserver(self, selector: #selector(opened(_:)), name: name, object: nil)
        }
    }

    /// A link someone pressed elsewhere on the phone. Capacitor calls this for the one that started the app too.
    @objc private func opened(_ notification: Notification) {
        guard let link = (notification.object as? [String: Any])?["url"] as? URL, let page = links.page(link.absoluteString) else { return }
        DispatchQueue.main.async { [weak self] in
            guard let web = self?.bridge?.webView, web.url != page else { return }
            NoConnection.open(page, in: web)
        }
    }

    /// Capacitor asks this about every page the window goes to: false opens it here, true means it was dealt with.
    override func shouldOverrideLoad(_ action: WKNavigationAction) -> NSNumber? {
        guard let url = action.request.url else { return true }
        // A frame holds a game: it may move about the web inside itself, and opens nothing on the phone.
        if let frame = action.targetFrame, !frame.isMainFrame {
            return ["https", "http", "about", "blob", "data"].contains(url.scheme?.lowercased() ?? "") ? false : true
        }
        if NoConnection.isOurs(url) { return false }
        switch links.place(url.absoluteString) {
        case .here:
            // The app has one window, so a page that would open beside this one opens in its place.
            if action.targetFrame != nil { return false }
            bridge?.webView?.load(action.request)
            return true
        case .outside:
            UIApplication.shared.open(url)
            return true
        case .nowhere:
            return true
        }
    }
}
