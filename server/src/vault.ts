import { readFile, writeFile, rename as fsRename, stat, readdir } from "node:fs/promises";
import { join, resolve, relative, extname, dirname } from "node:path";
import { mkdir } from "node:fs/promises";
import { type VaultConfig } from "./config.js";

export class Vault {
  constructor(
    public readonly rootPath: string,
    public readonly config: VaultConfig,
  ) {}

  resolvePath(name: string): string {
    let normalized = name;
    if (!normalized.endsWith(".md")) {
      normalized += ".md";
    }

    const full = resolve(this.rootPath, normalized);
    const rel = relative(this.rootPath, full);

    if (rel.startsWith("..") || resolve(this.rootPath, rel) !== full) {
      throw new Error(`Path traversal rejected: ${name}`);
    }

    return full;
  }

  relativePath(fullPath: string): string {
    return relative(this.rootPath, fullPath);
  }

  isReadOnly(fullPath: string): boolean {
    const rel = relative(this.rootPath, fullPath);
    return this.config.readOnlyFolders.some(
      (folder) => rel === folder || rel.startsWith(folder + "/"),
    );
  }

  async readNote(fullPath: string): Promise<string> {
    return readFile(fullPath, "utf-8");
  }

  async writeNote(fullPath: string, content: string): Promise<void> {
    if (this.isReadOnly(fullPath)) {
      throw new Error(`Cannot write to read-only folder: ${this.relativePath(fullPath)}`);
    }
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, content, "utf-8");
  }

  async exists(fullPath: string): Promise<boolean> {
    try {
      await stat(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async listFiles(folder?: string): Promise<string[]> {
    const base = folder ? join(this.rootPath, folder) : this.rootPath;
    const results: string[] = [];
    await this.walkDir(base, results);
    return results.sort();
  }

  private async walkDir(dir: string, results: string[]): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith(".")) continue;
        await this.walkDir(full, results);
      } else if (entry.isFile() && extname(entry.name) === ".md") {
        results.push(full);
      }
    }
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    if (this.isReadOnly(oldPath)) {
      throw new Error(`Cannot rename from read-only folder: ${this.relativePath(oldPath)}`);
    }
    if (this.isReadOnly(newPath)) {
      throw new Error(`Cannot rename to read-only folder: ${this.relativePath(newPath)}`);
    }
    await mkdir(dirname(newPath), { recursive: true });
    await fsRename(oldPath, newPath);
  }
}
