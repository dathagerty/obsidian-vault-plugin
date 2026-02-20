import { z } from "zod";
import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { type Vault } from "../vault.js";
import { parseNote, serializeNote, appendModifiedBy } from "../frontmatter.js";
import { findBacklinks, updateWikilinks } from "../wikilinks.js";
import { friendlyModelName } from "../model-names.js";
import { basename, join } from "node:path";

export function registerRenameTool(server: McpServer, vault: Vault, modelId?: string): void {
  server.registerTool("rename_note", {
    description: "Rename/move an Obsidian note, updating all backlinks across the vault",
    inputSchema: {
      path: z.string().describe("Current relative path to the note"),
      newName: z.string().describe("New note name (without .md extension)"),
      newFolder: z.string().optional().describe("Move to a different folder"),
    },
    annotations: {
      destructiveHint: true,
    },
  }, async (args) => {
    const oldFullPath = vault.resolvePath(args.path);

    if (!(await vault.exists(oldFullPath))) {
      return {
        content: [{ type: "text" as const, text: `Note not found: ${args.path}` }],
        isError: true,
      };
    }

    if (vault.isReadOnly(oldFullPath)) {
      return {
        content: [{ type: "text" as const, text: `Cannot rename from read-only folder: ${args.path}` }],
        isError: true,
      };
    }

    // Determine new path
    const oldRelPath = vault.relativePath(oldFullPath);
    const oldDir = oldRelPath.includes("/") ? oldRelPath.slice(0, oldRelPath.lastIndexOf("/")) : "";
    const newDir = args.newFolder !== undefined ? args.newFolder : oldDir;
    const newFileName = args.newName + ".md";
    const newRelPath = newDir ? join(newDir, newFileName) : newFileName;
    const newFullPath = vault.resolvePath(newRelPath);

    if (vault.isReadOnly(newFullPath)) {
      return {
        content: [{ type: "text" as const, text: `Cannot rename to read-only folder: ${newDir}` }],
        isError: true,
      };
    }

    // Read and update frontmatter
    const raw = await vault.readNote(oldFullPath);
    const { frontmatter, body } = parseNote(raw);
    let fm = { ...frontmatter };

    // Add old name to aliases
    const oldName = basename(oldRelPath, ".md");
    const aliases = Array.isArray(fm.aliases) ? [...fm.aliases] : [];
    if (!aliases.includes(oldName)) {
      aliases.push(oldName);
    }
    fm.aliases = aliases;

    // Audit trail
    const modelName = friendlyModelName(modelId);
    fm = appendModifiedBy(fm, modelName);

    // Write updated note to new location
    const updatedContent = serializeNote(fm, body);
    await vault.writeNote(newFullPath, updatedContent);

    // Remove old file (if paths differ) — read old, delete by writing new then removing
    if (oldFullPath !== newFullPath) {
      const { unlink } = await import("node:fs/promises");
      await unlink(oldFullPath);
    }

    // Update backlinks in other notes
    const backlinkFiles = await findBacklinks(vault, oldName);
    let backlinksUpdated = 0;
    for (const blFile of backlinkFiles) {
      if (blFile === oldFullPath) continue; // Skip the renamed note itself
      const blContent = await vault.readNote(blFile);
      const updated = updateWikilinks(blContent, oldName, args.newName);
      if (updated !== blContent) {
        await vault.writeNote(blFile, updated);
        backlinksUpdated++;
      }
    }

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            renamed: newRelPath,
            previousPath: oldRelPath,
            backlinksUpdated,
          }),
        },
      ],
    };
  });
}
