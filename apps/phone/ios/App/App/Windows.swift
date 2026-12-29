import Capacitor
import WebKit

/// Stands in front of one of Capacitor's own handlers, and hands it all that it doesn't answer itself.
class InFront: NSObject {
    private let behind: NSObject

    init(of behind: NSObject) {
        self.behind = behind
    }

    override func responds(to selector: Selector!) -> Bool {
        super.responds(to: selector) || behind.responds(to: selector)
    }

    override func forwardingTarget(for selector: Selector!) -> Any? {
        behind.responds(to: selector) ? behind : super.forwardingTarget(for: selector)
    }
}

/// What a page asks of its window: a second one, and the camera. Capacitor opens any address at all, and lets any page ask.
final class Windows: InFront, WKUIDelegate {
    private let links: Links

    init(before next: WKUIDelegate & NSObject, links: Links) {
        self.links = links
        super.init(of: next)
    }

    /// The app has one window, so what a page would open beside itself opens where any other address would.
    func webView(_ web: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        switch links.place(url.absoluteString) {
        case .here: web.load(action.request)
        case .outside: UIApplication.shared.open(url)
        case .nowhere: break
        }
        return nil
    }

    /// The iPhone asks the person too. The sound alone is never needed.
    func webView(_ web: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        let asker = frame.securityOrigin
        let address = "\(asker.protocol)://\(asker.host)" + (asker.port == 0 ? "" : ":\(asker.port)")
        decisionHandler(type != .microphone && Links.mayUseCamera(address) ? .prompt : .deny)
    }
}
