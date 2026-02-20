import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadConfig } from "./config.js";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

describe("loadConfig", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), "vault-config-"));
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true });
  });

  it("returns defaults when config file is missing", async () => {
    const config = await loadConfig(tmpDir);
    expect(config.readOnlyFolders).toEqual([]);
    expect(config.defaultCreateFolder).toBe("");
    expect(config.dailyNotesFolder).toBe("daily");
    expect(config.dailyNotesFormat).toBe("YYYY-MM-DD");
    expect(config.frontmatterDefaults).toEqual({});
  });

  it("loads a valid config file", async () => {
    await writeFile(
      join(tmpDir, ".claude-vault.json"),
      JSON.stringify({
        readOnlyFolders: ["archive", "templates"],
        defaultCreateFolder: "inbox",
        dailyNotesFolder: "journal",
        dailyNotesFormat: "DD-MM-YYYY",
        frontmatterDefaults: { status: "draft" },
      }),
    );

    const config = await loadConfig(tmpDir);
    expect(config.readOnlyFolders).toEqual(["archive", "templates"]);
    expect(config.defaultCreateFolder).toBe("inbox");
    expect(config.dailyNotesFolder).toBe("journal");
    expect(config.frontmatterDefaults).toEqual({ status: "draft" });
  });

  it("applies defaults for partial config", async () => {
    await writeFile(
      join(tmpDir, ".claude-vault.json"),
      JSON.stringify({ readOnlyFolders: ["archive"] }),
    );

    const config = await loadConfig(tmpDir);
    expect(config.readOnlyFolders).toEqual(["archive"]);
    expect(config.defaultCreateFolder).toBe("");
    expect(config.dailyNotesFolder).toBe("daily");
  });

  it("returns defaults for invalid JSON", async () => {
    await writeFile(join(tmpDir, ".claude-vault.json"), "not json {{{");

    const config = await loadConfig(tmpDir);
    expect(config.readOnlyFolders).toEqual([]);
    expect(config.defaultCreateFolder).toBe("");
  });
});
