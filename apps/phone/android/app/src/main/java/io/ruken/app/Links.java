package io.ruken.app;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Set;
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

    Links(String site) {
        this.site = URI.create(site);
    }

    /** The page a link opens, or null when it isn't one of Ruken's: `ruken://g/moss-runner` and `https://ruken.io/g/moss-runner` are the same page. */
    String page(String link) {
        if (link == null) return null;
        String at = link;
        if (link.regionMatches(true, 0, "ruken:", 0, 6)) at = site + "/" + link.substring(6).replaceFirst("^/+", "");
        URI uri = parse(at);
        return uri != null && isSite(uri) ? uri.toString() : null;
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

    static boolean isWeb(String address) {
        URI uri = parse(address);
        return uri != null && ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()));
    }

    static boolean mayUseCamera(String origin) {
        URI uri = parse(origin);
        return uri != null && "https".equalsIgnoreCase(uri.getScheme()) && AGE_CHECK.equalsIgnoreCase(uri.getHost()) && uri.getPort() == -1;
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

    private static URI parse(String address) {
        try {
            return new URI(BARE.matcher(address).replaceAll(bare -> String.format("%%%02X", (int) bare.group().charAt(0))));
        } catch (URISyntaxException error) {
            return null;
        }
    }
}
