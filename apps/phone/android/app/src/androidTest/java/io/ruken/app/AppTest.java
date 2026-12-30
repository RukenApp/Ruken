package io.ruken.app;

import static org.junit.Assert.assertEquals;

import android.app.Instrumentation;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.webkit.WebView;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;

/** The app on a phone, against the small site in apps/phone/tests/site.ts. scripts/android-tests.sh runs these. */
@RunWith(AndroidJUnit4.class)
public class AppTest {

    /** How long any one thing may take. An emulated phone without help from its computer is slow, so it says more. */
    private static final long WAIT_MS = Long.parseLong(InstrumentationRegistry.getArguments().getString("waitMs", "15000"));

    private final Instrumentation phone = InstrumentationRegistry.getInstrumentation();
    private ActivityScenario<MainActivity> app;
    private Instrumentation.ActivityMonitor watching;

    @After
    public void close() {
        if (app != null) app.close();
        // Android tells only the first that matches, so one left behind would take what the next test counts.
        if (watching != null) phone.removeMonitor(watching);
    }

    @Test
    public void opensTheFeedAndSaysItIsTheApp() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        waitFor("[rukenApp.kind, rukenApp.system, rukenApp.version].join()", "\"phone,android," + BuildConfig.VERSION_NAME + "\"");
    }

    /** The page knows how much of it is behind the clock. On a web view older than 140 this proves only that it stays under it. */
    @Test
    public void runsBehindTheClock() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        boolean clear = TopBar.canBeClear(phone.getTargetContext());
        waitFor("!!rukenApp.behindClock", String.valueOf(clear));
        waitFor("parseFloat(getComputedStyle(document.body).paddingTop) > 0", String.valueOf(clear));
    }

    @Test
    public void linksOpenTheirPageAndBackGoesBack() {
        start("ruken://g/moss-runner?from=abc");
        waitFor("location.pathname + location.search", "\"/g/moss-runner?from=abc\"");
        link("ruken://inbox");
        waitFor("location.pathname", "\"/inbox\"");
        // Not one of Ruken's, so the page stays.
        link("ruken-app://network-settings");
        link("https://evil.example/");
        back();
        waitFor("location.pathname", "\"/g/moss-runner\"");
    }

    @Test
    public void backFromTheFirstPageLeavesTheAppAsItWas() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        back();
        until("the app is behind the home screen", () -> app.getState() == Lifecycle.State.CREATED);
    }

    @Test
    public void aMissingPageIsTheSitesOwn() {
        start("ruken://missing");
        waitFor("document.querySelector('h1').textContent", "\"Not found\"");
    }

    @Test
    public void noConnectionShowsUntilThePageComes() {
        String run = "?run=" + SystemClock.elapsedRealtime();
        start("ruken://drops" + run);
        waitFor("document.querySelector('main')?.dataset.state", "\"off\"");
        waitFor("document.querySelector('h1').textContent", "\"No connection\"");
        waitFor("document.querySelector('#network').hidden", "false");
        waitFor("'Capacitor' in window || 'androidBridge' in window", "false");
        run("document.querySelector('#again').click()");
        waitFor("document.querySelector('main')?.dataset.state", "\"still\"");
        answer(run);
        run("document.querySelector('#again').click()");
        waitFor("document.querySelector('h1').textContent", "\"Here at last\"");
    }

    @Test
    public void backNeverLeadsToNoConnection() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        String run = "?run=" + SystemClock.elapsedRealtime();
        link("ruken://drops" + run);
        waitFor("document.querySelector('main')?.dataset.state", "\"off\"");
        answer(run);
        run("document.querySelector('#again').click()");
        waitFor("document.querySelector('h1').textContent", "\"Here at last\"");
        back();
        waitFor("location.pathname", "\"/feed\"");
    }

    /** In airplane mode a page fails at once, and Android's own error page comes at the same moment as ours. */
    @Test
    public void noConnectionShowsEveryTimeWhenThePhoneIsOffline() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        for (int time = 1; time <= 8; time++) {
            offline(true);
            link("ruken://g/" + time);
            waitFor("!!document.querySelector('main')?.dataset.state && location.hash.endsWith('" + time + "')", "true");
            offline(false);
            run("document.querySelector('#again').click()");
            waitFor("location.pathname", "\"/g/" + time + "\"");
        }
    }

    @Test
    public void backLeavesNoConnectionForThePageBefore() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        link("ruken://drops?run=" + SystemClock.elapsedRealtime());
        waitFor("document.querySelector('main')?.dataset.state", "\"off\"");
        run("document.querySelector('#again').click()");
        waitFor("document.querySelector('main')?.dataset.state", "\"still\"");
        // And past the one before it, for someone who tried a second link.
        link("ruken://drops?second=" + SystemClock.elapsedRealtime());
        waitFor("!!document.querySelector('main')?.dataset.state && location.hash.includes('second')", "true");
        back();
        waitFor("location.pathname", "\"/feed\"");
    }

    @Test
    public void backClosesAnOpenSheetBeforeItLeavesThePage() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        link("ruken://sheet");
        waitFor("document.querySelector('dialog')?.open", "true");
        back();
        waitFor("document.querySelector('dialog')?.open", "false");
        waitFor("location.pathname", "\"/sheet\"");
        back();
        waitFor("location.pathname", "\"/feed\"");
    }

    @Test
    public void aSheetThatStaysKeepsNobodyIn() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        link("ruken://sheet?stays");
        waitFor("document.querySelector('dialog')?.open", "true");
        back();
        waitFor("document.title", "\"asked\"");
        waitFor("document.querySelector('dialog')?.open", "true");
        back();
        waitFor("location.pathname", "\"/feed\"");
    }

    @Test
    public void backNeverLeavesASheetThatDidSomethingWithIt() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        link("ruken://sheet?typed");
        waitFor("document.querySelector('dialog')?.open", "true");
        for (String next : new String[] { "asking", "typing", "asking" }) {
            back();
            waitFor("document.querySelector('dialog')?.dataset.state", "\"" + next + "\"");
        }
        waitFor("location.pathname", "\"/sheet\"");
    }

    @Test
    public void aGameThatTakesTheWholeMemoryOnlyStartsRukenAfresh() {
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        run("window.before = true");
        // As if the game's own link had started the app, which would only bring the same game back. Said here and not to
        // start(), as ActivityScenario loses a window whose link is no longer the one it opened.
        app.onActivity(activity -> {
            activity.setIntent(new Intent(Intent.ACTION_VIEW, Uri.parse("ruken://play")));
            activity.getBridge().getWebView().loadUrl("chrome://crash");
        });
        waitFor("location.pathname + window.before", "\"/feedundefined\"");
    }

    @Test
    public void aGameGetsNoneOfTheNativeParts() {
        Instrumentation.ActivityMonitor others = watchForOtherApps();
        start("ruken://play");
        waitFor("document.title", "\"game has: nothing\"");
        SystemClock.sleep(1000);
        assertEquals(0, others.getHits());
        waitFor("document.querySelector('h1').textContent", "\"Play\"");
        // The same address from the page itself does open, so the count above means something.
        run("location.href = 'mailto:someone@example.com'");
        until("the phone's mail was asked", () -> others.getHits() == 1);
    }

    @Test
    public void otherSitesOpenOutsideTheApp() {
        Instrumentation.ActivityMonitor others = watchForOtherApps();
        start(null);
        waitFor("location.pathname", "\"/feed\"");
        run("location.assign('https://example.com/')");
        until("the phone's browser was asked", () -> others.getHits() == 1);
        waitFor("location.pathname", "\"/feed\"");
    }

    @Test
    public void aSecondWindowOpensOutsideAndThePageStays() {
        Instrumentation.ActivityMonitor others = watchForOtherApps();
        start("ruken://windows");
        waitFor("document.querySelector('button').textContent", "\"Share\"");
        tapTheMiddle();
        until("the phone's browser was asked", () -> others.getHits() == 1);
        waitFor("location.pathname", "\"/windows\"");
    }

    @Test
    public void rukensOwnPageBesideThisOneOpensHere() {
        start("ruken://beside");
        waitFor("document.querySelector('button').textContent", "\"Terms\"");
        tapTheMiddle();
        waitFor("location.pathname", "\"/terms\"");
        back();
        waitFor("location.pathname", "\"/beside\"");
    }

    @Test
    public void fullScreenOpensAndBackLeavesIt() {
        start("ruken://full");
        waitFor("document.querySelector('button').textContent", "\"Full screen\"");
        tapTheMiddle();
        waitFor("document.title", "\"full\"");
        back();
        waitFor("document.title", "\"left\"");
        waitFor("location.pathname", "\"/full\"");
    }

    private void start(String link) {
        Intent intent = new Intent(phone.getTargetContext(), MainActivity.class);
        if (link != null) intent.setAction(Intent.ACTION_VIEW).setData(Uri.parse(link));
        app = ActivityScenario.launch(intent);
    }

    /** Someone presses a link in another app while Ruken is open. */
    private void link(String address) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(address));
        app.onActivity(activity -> phone.callActivityOnNewIntent(activity, intent));
    }

    /** From now on the site answers what it dropped (tests/site.ts). */
    private static void answer(String run) {
        try {
            HttpURLConnection site = (HttpURLConnection) new URL("http://localhost:4180/answer" + run).openConnection();
            assertEquals(200, site.getResponseCode());
            site.disconnect();
        } catch (IOException error) {
            throw new AssertionError(error);
        }
    }

    private void offline(boolean on) {
        app.onActivity(activity -> activity.getBridge().getWebView().getSettings().setBlockNetworkLoads(on));
    }

    private void back() {
        app.onActivity(activity -> activity.getOnBackPressedDispatcher().onBackPressed());
    }

    /** Counts what the app opens in other apps, and opens none of it. */
    private Instrumentation.ActivityMonitor watchForOtherApps() {
        IntentFilter web = new IntentFilter(Intent.ACTION_VIEW);
        for (String scheme : new String[] { "https", "mailto" }) web.addDataScheme(scheme);
        web.addCategory(Intent.CATEGORY_BROWSABLE);
        watching = new Instrumentation.ActivityMonitor(web, null, true);
        phone.addMonitor(watching);
        return watching;
    }

    /** A finger, as a page may only go full screen after a real press. */
    private void tapTheMiddle() {
        // A page can be read before it's drawn, and the web view drops a press on what nobody can see yet.
        waitFor("performance.getEntriesByName('first-contentful-paint').length", "1");
        int[] middle = new int[2];
        app.onActivity(activity -> {
            WebView web = activity.getBridge().getWebView();
            web.getLocationOnScreen(middle);
            middle[0] += web.getWidth() / 2;
            middle[1] += web.getHeight() / 3;
        });
        long[] pressed = { 0 };
        // A slow phone may still be moving the app's window in when its page has come. The press goes to whatever is on top
        // there, and Android turns it down if that isn't ours, so nothing has been pressed yet.
        until("the app's window was in front", () -> {
            try {
                pressed[0] = SystemClock.uptimeMillis();
                touch(pressed[0], MotionEvent.ACTION_DOWN, middle);
                return true;
            } catch (IllegalArgumentException notOurs) {
                return false;
            }
        });
        touch(pressed[0], MotionEvent.ACTION_UP, middle);
    }

    private void touch(long since, int action, int[] at) {
        MotionEvent event = MotionEvent.obtain(since, SystemClock.uptimeMillis(), action, at[0], at[1], 0);
        phone.sendPointerSync(event);
        event.recycle();
    }

    private void run(String script) {
        app.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(script, null));
    }

    /** Asks the page until it answers this. A page that is just leaving never answers, so each question waits a second and no more. */
    private void waitFor(String script, String wanted) {
        String[] last = { null };
        until(script + " is " + wanted + ", not " + "%s", () -> {
            BlockingQueue<String> answer = new LinkedBlockingQueue<>();
            app.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(script, answer::add));
            last[0] = answer.poll(1, TimeUnit.SECONDS);
            return wanted.equals(last[0]);
        }, last);
    }

    private interface Check {
        boolean holds() throws Exception;
    }

    private static void until(String what, Check check, String... last) {
        long end = SystemClock.elapsedRealtime() + WAIT_MS;
        try {
            while (!check.holds()) {
                if (SystemClock.elapsedRealtime() > end) throw new AssertionError("Waited too long: " + (last.length > 0 ? String.format(what, last[0]) : what));
                SystemClock.sleep(100);
            }
        } catch (AssertionError late) {
            throw late;
        } catch (Exception error) {
            throw new AssertionError(what, error);
        }
    }
}
