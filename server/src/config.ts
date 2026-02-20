import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

export const ConfigSchema = z.object({
  readOnlyFolders: z.array(z.string()).default([]),
  defaultCreateFolder: z.string().default(""),
  dailyNotesFolder: z.string().default("daily"),
  dailyNotesFormat: z.string().default("YYYY-MM-DD"),
  frontmatterDefaults: z.record(z.unknown()).default({}),
});

export type VaultConfig = z.infer<typeof ConfigSchema>;

const DEFAULT_CONFIG: VaultConfig = {
  readOnlyFolders: [],
  defaultCreateFolder: "",
  dailyNotesFolder: "daily",
  dailyNotesFormat: "YYYY-MM-DD",
  frontmatterDefaults: {},
};

export async function loadConfig(vaultPath: string): Promise<VaultConfig> {
  const configPath = join(vaultPath, ".claude-vault.json");
  try {
    const raw = await readFile(configPath, "utf-8");
    const parsed = JSON.parse(raw);
    return ConfigSchema.parse(parsed);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}
