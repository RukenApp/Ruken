package io.ruken.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.Test;

public class LinksTest {

    private final Links links = new Links("https://ruken.io");

    /** The cases of one kind, each an address and what comes of it. */
    private static List<String[]> cases(String kind) throws IOException {
        List<String[]> found = Files.readAllLines(Path.of("../../links.tsv"))
            .stream()
            .map(line -> line.split("\t", -1))
            .filter(line -> line[0].equals(kind))
            .toList();
        assertTrue(kind + " has cases", found.size() > 3);
        return found;
    }

    @Test
    public void aLinkOpensTheRightPage() throws IOException {
        for (String[] one : cases("page")) assertEquals(one[1], one[2].equals("-") ? null : one[2], links.page(one[1]));
        assertNull(links.page(null));
    }

    @Test
    public void aPageGoesWhereItMay() throws IOException {
        for (String[] one : cases("where")) assertEquals(one[1], one[2], links.where(one[1]).name().toLowerCase());
    }

    @Test
    public void onlyTheAgeCheckMayUseTheCamera() throws IOException {
        for (String[] one : cases("camera")) assertEquals(one[1], Boolean.parseBoolean(one[2]), Links.mayUseCamera(one[1]));
    }

    @Test
    public void onlyOurPagesKeepClearOfTheClock() {
        for (String ours : List.of("https://ruken.io/feed", "https://ruken.io/@fern?x=100%")) assertTrue(ours, links.isOwn(ours));
        for (String other : List.of("https://verify.didit.me/session/1", "https://github.com/login", "https://ruken.io.example.com/feed", "about:blank", "")) assertFalse(other, links.isOwn(other));
        assertFalse(links.isOwn(null));
    }

    @Test
    public void aGameFillsItsFrameWithPagesAlone() {
        for (String page : List.of("https", "HTTP", "about", "blob", "data")) assertTrue(page, Links.mayFillAFrame(page));
        for (String app : List.of("intent", "mailto", "tel", "market", "file", "content", "ruken-app")) assertFalse(app, Links.mayFillAFrame(app));
        assertFalse(Links.mayFillAFrame(null));
    }

    @Test
    public void aTestSiteHasItsOwnAddress() {
        Links test = new Links("http://localhost:4180");
        assertEquals("http://localhost:4180/feed", test.page("ruken://feed"));
        assertNull(test.page("https://ruken.io/feed"));
        assertNull(test.page("http://localhost:4181/feed"));
    }
}
