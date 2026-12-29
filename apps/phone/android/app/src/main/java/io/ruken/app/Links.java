package io.ruken.app;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** What the app does with an address. `apps/phone/links.tsv` holds the cases, for this and for its twin on iPhone. */
final class Links {

    /**
     * Places Ruken sends a person to and gets them back from, still signed in: the age check, and a maker's GitHub. They open
     * in the app's own window, where the way back leads. They are never given the native parts.
     */
    private static final Set<String> TRIPS = Set.of("verify.didit.me", "github.com");

    /** The age check looks at a face. Nobody else is let near the camera. */
    private static final String AGE_CHECK = "verify.didit.me";

    enum Where {
        HERE,
        OUTSIDE,
        NOWHERE,
    }

    private final URI site;
    /** What comes before the page in a `ruken:` link: the slashes, and the site's name when it's there. */
    private final Pattern ownSite;

    Links(String site) {
        this.site = URI.create(site);
        ownSite = Pattern.compile("^/*(" + Pattern.quote(this.site.getRawAuthority()) + "(?=[/?#]|$)/*)?", Pattern.CASE_INSENSITIVE);
    }

    /**
     * The page a link opens, or null when it isn't one of Ruken's. A page's own address with `ruken` for `https` is that page,
     * and so is one without the site: `ruken://ruken.io/g/moss-runner` and `ruken://g/moss-runner`. The front page is for the
     * web, so a link to it opens the feed.
     */
    String page(String link) {
        if (link == null) return null;
        String at = link;
        if (link.regionMatches(true, 0, "ruken:", 0, 6)) at = site + "/" + ownSite.matcher(link.substring(6)).replaceFirst("");
        URI uri = parse(at);
        if (uri == null || !isSite(uri)) return null;
        return uri.getRawPath().isEmpty() || uri.getRawPath().equals("/") ? site + "/feed" : uri.toString();
    }

    /** Where an address opens when the page itself goes there. */
    Where where(String address) {
        URI uri = parse(address);
        if (uri == null || uri.getScheme() == null) return Where.NOWHERE;
        if (isSite(uri) || isTrip(uri)) return Where.HERE;
        return switch (uri.getScheme().toLowerCase(Locale.ROOT)) {
            case "https", "http", "mailto", "sms", "tel" -> Where.OUTSIDE;
            default -> Where.NOWHERE;
        };
    }

    /** What a game may open in its own frame, by how the address starts: the web, and pages it makes itself. */
    static boolean mayFillAFrame(String scheme) {
        return scheme != null && Set.of("https", "http", "about", "blob", "data").contains(scheme.toLowerCase(Locale.ROOT));
    }

    static boolean mayUseCamera(String origin) {
        URI uri = parse(origin);
        return uri != null && "https".equalsIgnoreCase(uri.getScheme()) && AGE_CHECK.equalsIgnoreCase(uri.getHost()) && uri.getPort() == -1;
    }

    /** One of Ruken's own pages, which keep clear of the clock themselves. */
    boolean isOwn(String address) {
        URI uri = address == null ? null : parse(address);
        return uri != null && uri.getScheme() != null && isSite(uri);
    }

    private boolean isSite(URI uri) {
        return (
            site.getScheme().equalsIgnoreCase(uri.getScheme()) &&
            site.getHost().equalsIgnoreCase(uri.getHost()) &&
            site.getPort() == uri.getPort() &&
            uri.getRawUserInfo() == null
        );
    }

    private static boolean isTrip(URI uri) {
        return (
            "https".equalsIgnoreCase(uri.getScheme()) &&
            uri.getHost() != null &&
            TRIPS.contains(uri.getHost().toLowerCase(Locale.ROOT)) &&
            uri.getPort() == -1 &&
            uri.getRawUserInfo() == null
        );
    }

    /** Pages may leave these bare in an address, and `URI` takes none of them. A backslash that hides a second site is caught this way too. */
    private static final Pattern BARE = Pattern.compile("[|^`{}\"<>\\[\\]\\\\]");

    /** A percent sign that starts no letter's code, as in `?off=100%`. */
    private static final Pattern STRAY = Pattern.compile("%(?![0-9A-Fa-f]{2})");

    private static URI parse(String address) {
        try {
            String whole = STRAY.matcher(address).replaceAll("%25");
            // Every # after the first is part of what the first one starts.
            int first = whole.indexOf('#') + 1;
            if (first > 0) whole = whole.substring(0, first) + whole.substring(first).replace("#", "%23");
            // Letter by letter, as Android only learned `replaceAll` with a function in 14.
            Matcher bare = BARE.matcher(whole);
            StringBuffer clean = new StringBuffer();
            while (bare.find()) bare.appendReplacement(clean, String.format("%%%02X", (int) bare.group().charAt(0)));
            return new URI(bare.appendTail(clean).toString());
        } catch (URISyntaxException error) {
            return null;
        }
    }
}
