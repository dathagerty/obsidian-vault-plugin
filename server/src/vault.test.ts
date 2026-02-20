import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createTestVault, addNote } from "./test-helpers.js";
import { type Vault } from "./vault.js";

describe("Vault", () => {
  let vault: Vault;
  let cleanup: () => Promise<void>;

  beforeEach(async () => {
    ({ vault, cleanup } = await createTestVault({
      readOnlyFolders: ["archive"],
    }));
  });

  afterEach(async () => {
    await cleanup();
  });

  describe("resolvePath", () => {
    it("appends .md if missing", () => {
      const path = vault.resolvePath("my-note");
      expect(path).toMatch(/my-note\.md$/);
    });

    it("does not double-append .md", () => {
      const path = vault.resolvePath("my-note.md");
      expect(path).toMatch(/my-note\.md$/);
      expect(path).not.toMatch(/\.md\.md$/);
    });

    it("rejects path traversal", () => {
      expect(() => vault.resolvePath("../outside")).toThrow("Path traversal rejected");
      expect(() => vault.resolvePath("../../etc/passwd")).toThrow("Path traversal rejected");
    });

    it("allows nested paths", () => {
      const path = vault.resolvePath("folder/subfolder/note");
      expect(path).toContain("folder/subfolder/note.md");
    });
  });

  describe("isReadOnly", () => {
    it("marks files in read-only folders", () => {
      const path = vault.resolvePath("archive/old-note");
      expect(vault.isReadOnly(path)).toBe(true);
    });

    it("marks files in nested read-only paths", () => {
      const path = vault.resolvePath("archive/2024/note");
      expect(vault.isReadOnly(path)).toBe(true);
    });

    it("allows files outside read-only folders", () => {
      const path = vault.resolvePath("inbox/new-note");
      expect(vault.isReadOnly(path)).toBe(false);
    });
  });

  describe("file operations", () => {
    it("writes and reads notes", async () => {
      await addNote(vault, "test-note", "# Hello\nWorld");
      const fullPath = vault.resolvePath("test-note");
      const content = await vault.readNote(fullPath);
      expect(content).toBe("# Hello\nWorld");
    });

    it("rejects writes to read-only folders", async () => {
      const fullPath = vault.resolvePath("archive/locked");
      await expect(vault.writeNote(fullPath, "nope")).rejects.toThrow("read-only");
    });

    it("checks existence", async () => {
      await addNote(vault, "exists", "content");
      const fullPath = vault.resolvePath("exists");
      expect(await vault.exists(fullPath)).toBe(true);
      expect(await vault.exists(vault.resolvePath("missing"))).toBe(false);
    });

    it("lists .md files recursively", async () => {
      await addNote(vault, "a", "a");
      await addNote(vault, "folder/b", "b");
      await addNote(vault, "folder/sub/c", "c");

      const files = await vault.listFiles();
      const rels = files.map((f) => vault.relativePath(f));
      expect(rels).toContain("a.md");
      expect(rels).toContain("folder/b.md");
      expect(rels).toContain("folder/sub/c.md");
    });

    it("lists files within a specific folder", async () => {
      await addNote(vault, "root-note", "r");
      await addNote(vault, "folder/note", "f");

      const files = await vault.listFiles("folder");
      const rels = files.map((f) => vault.relativePath(f));
      expect(rels).toContain("folder/note.md");
      expect(rels).not.toContain("root-note.md");
    });

    it("renames files", async () => {
      await addNote(vault, "old-name", "content");
      const oldPath = vault.resolvePath("old-name");
      const newPath = vault.resolvePath("new-name");
      await vault.rename(oldPath, newPath);
      expect(await vault.exists(newPath)).toBe(true);
      expect(await vault.exists(oldPath)).toBe(false);
    });

    it("rejects rename from read-only folder", async () => {
      const oldPath = vault.resolvePath("archive/locked");
      const newPath = vault.resolvePath("inbox/unlocked");
      await expect(vault.rename(oldPath, newPath)).rejects.toThrow("read-only");
    });

    it("rejects rename to read-only folder", async () => {
      await addNote(vault, "note", "content");
      const oldPath = vault.resolvePath("note");
      const newPath = vault.resolvePath("archive/note");
      await expect(vault.rename(oldPath, newPath)).rejects.toThrow("read-only");
    });
  });
});
