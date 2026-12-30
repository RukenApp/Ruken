import Foundation

/// What the app does with an address. `apps/phone/links.tsv` holds the cases, for this and for its twin on Android.
struct Links {
    /// Places Ruken sends a person to and gets them back from, still signed in: the age check, and a maker's GitHub. They
    /// open in the app's own window, where the way back leads. They are never given the native parts.
    private static let trips: Set<String> = ["verify.didit.me", "github.com"]

    enum Place: String {
        case here, outside, nowhere
    }

    let site: URL

    /// The page a link opens, or nil when it isn't one of Ruken's. A page's own address with `ruken` for `https` is that
    /// page, and so is one without the site: `ruken://ruken.io/g/moss-runner` and `ruken://g/moss-runner`.
    /// The front page is for the web, so a link to it opens the feed.
    func page(_ link: String) -> URL? {
        var address = link
        if link.lowercased().hasPrefix("ruken:") {
            let name = site.absoluteString.components(separatedBy: "://").last ?? ""
            var rest = link.dropFirst(6).drop { $0 == "/" }
            if rest.lowercased().hasPrefix(name.lowercased()) {
                let after = rest.dropFirst(name.count)
                if after.isEmpty || "/?#".contains(after.first!) { rest = after.drop { $0 == "/" } }
            }
            address = site.absoluteString + "/" + rest
        }
        guard let url = Links.parse(address), isSite(url) else { return nil }
        return url.path.isEmpty || url.path == "/" ? URL(string: site.absoluteString + "/feed") : url
    }

    /// Where an address opens when the page itself goes there.
    func place(_ address: String) -> Place {
        guard let url = Links.parse(address), let scheme = url.scheme?.lowercased() else { return .nowhere }
        if isSite(url) || Links.isTrip(url) { return .here }
        return ["https", "http", "mailto", "sms", "tel"].contains(scheme) ? .outside : .nowhere
    }

    /// The age check looks at a face. Nobody else is let near the camera.
    static func mayUseCamera(_ origin: String) -> Bool {
        guard let url = parse(origin) else { return false }
        return url.scheme?.lowercased() == "https" && url.host?.lowercased() == "verify.didit.me" && url.port == nil
    }

    /// One of Ruken's own pages, which keep clear of the clock themselves.
    func isOwn(_ url: URL?) -> Bool {
        url.map(isSite) ?? false
    }

    private func isSite(_ url: URL) -> Bool {
        url.scheme?.lowercased() == site.scheme?.lowercased() && url.host?.lowercased() == site.host?.lowercased()
            && url.port == site.port && url.user == nil && url.password == nil
    }

    private static func isTrip(_ url: URL) -> Bool {
        url.scheme?.lowercased() == "https" && trips.contains(url.host?.lowercased() ?? "") && url.port == nil
            && url.user == nil && url.password == nil
    }

    /// A page may leave these bare in an address. A backslash that hides a second site is caught this way too.
    private static func parse(_ address: String) -> URL? {
        let bare = CharacterSet(charactersIn: "|^`{}\"<>[]\\")
        var whole = address.addingPercentEncoding(withAllowedCharacters: bare.inverted) ?? address
        // A percent sign that starts no letter's code, as in `?off=100%`, and every # after the first.
        whole = whole.replacingOccurrences(of: "%(?![0-9A-Fa-f]{2})", with: "%25", options: .regularExpression)
        if let first = whole.firstIndex(of: "#") {
            let after = whole.index(after: first)
            whole = whole[..<after] + whole[after...].replacingOccurrences(of: "#", with: "%23")
        }
        return whole.isEmpty || whole.contains(" ") ? nil : URL(string: whole)
    }
}
