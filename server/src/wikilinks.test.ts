import { describe, it, expect } from "vitest";
import { extractWikilinks, updateWikilinks } from "./wikilinks.js";

describe("extractWikilinks", () => {
  it("extracts simple wikilinks", () => {
    const links = extractWikilinks("See [[My Note]] for details.");
    expect(links).toHaveLength(1);
    expect(links[0].target).toBe("My Note");
    expect(links[0].alias).toBeUndefined();
    expect(links[0].isEmbed).toBe(false);
  });

  it("extracts aliased wikilinks", () => {
    const links = extractWikilinks("See [[My Note|the note]].");
    expect(links).toHaveLength(1);
    expect(links[0].target).toBe("My Note");
    expect(links[0].alias).toBe("the note");
  });

  it("extracts embedded wikilinks", () => {
    const links = extractWikilinks("![[image.png]]");
    expect(links).toHaveLength(1);
    expect(links[0].target).toBe("image.png");
    expect(links[0].isEmbed).toBe(true);
  });

  it("extracts multiple mixed links", () => {
    const content = "See [[Note A]], [[Note B|alias]], and ![[embed.png]].";
    const links = extractWikilinks(content);
    expect(links).toHaveLength(3);
    expect(links[0].target).toBe("Note A");
    expect(links[1].alias).toBe("alias");
    expect(links[2].isEmbed).toBe(true);
  });

  it("returns empty array for no links", () => {
    expect(extractWikilinks("No links here.")).toEqual([]);
  });
});

describe("updateWikilinks", () => {
  it("replaces target in simple link", () => {
    const result = updateWikilinks("See [[Old Name]] here.", "Old Name", "New Name");
    expect(result).toBe("See [[New Name]] here.");
  });

  it("replaces target but preserves alias", () => {
    const result = updateWikilinks("See [[Old Name|display]] here.", "Old Name", "New Name");
    expect(result).toBe("See [[New Name|display]] here.");
  });

  it("replaces target in embeds", () => {
    const result = updateWikilinks("![[Old Name]]", "Old Name", "New Name");
    expect(result).toBe("![[New Name]]");
  });

  it("does not modify unrelated links", () => {
    const result = updateWikilinks("See [[Other Note]] and [[Old Name]].", "Old Name", "New Name");
    expect(result).toBe("See [[Other Note]] and [[New Name]].");
  });
});
