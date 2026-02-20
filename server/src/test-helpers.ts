import { mkdtemp, writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Vault } from "./vault.js";
import { type VaultConfig } from "./config.js";

const DEFAULT_CONFIG: VaultConfig = {
  readOnlyFolders: [],
  defaultCreateFolder: "",
  dailyNotesFolder: "daily",
  dailyNotesFormat: "YYYY-MM-DD",
  frontmatterDefaults: {},
};

export async function createTestVault(
  configOverrides?: Partial<VaultConfig>,
): Promise<{ vault: Vault; cleanup: () => Promise<void> }> {
  const tmpDir = await mkdtemp(join(tmpdir(), "vault-test-"));
  const config: VaultConfig = { ...DEFAULT_CONFIG, ...configOverrides };
  const vault = new Vault(tmpDir, config);
  return {
    vault,
    cleanup: () => rm(tmpDir, { recursive: true }),
  };
}

export async function addNote(
  vault: Vault,
  relPath: string,
  content: string,
): Promise<void> {
  const fullPath = vault.resolvePath(relPath);
  const dir = fullPath.slice(0, fullPath.lastIndexOf("/"));
  await mkdir(dir, { recursive: true });
  await writeFile(fullPath, content, "utf-8");
}
