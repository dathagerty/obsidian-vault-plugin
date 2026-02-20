import { z } from "zod";
import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { type Vault } from "../vault.js";
import { parseNote } from "../frontmatter.js";
import { extractWikilinks } from "../wikilinks.js";
import { basename } from "node:path";
import { stat } from "node:fs/promises";

interface ListEntry {
  path: string;
  title: string;
  tags: string[];
  modified: string;
}

export function registerListTool(server: McpServer, vault: Vault): void {
  server.registerTool("list_notes", {
    description: "List notes in the Obsidian vault with optional filtering by folder, tag, or orphan status",
    inputSchema: {
      folder: z.string().optional().describe("Filter to a specific folder"),
      tag: z.string().optional().describe("Filter by tag"),
      orphans: z.boolean().optional().describe("Only show orphaned notes (no incoming or outgoing links)"),
      sortBy: z.enum(["name", "modified"]).default("name").describe("Sort by name or modification date"),
      limit: z.number().default(50).describe("Maximum results"),
    },
    annotations: {
      readOnlyHint: true,
    },
  }, async (args) => {
    const files = await vault.listFiles(args.folder);
    const entries: ListEntry[] = [];

    // If orphans filter, pre-collect all link targets
    let allLinkTargets: Set<string> | null = null;
    let allLinkSources: Map<string, string[]> | null = null;
    if (args.orphans) {
      allLinkTargets = new Set<string>();
      allLinkSources = new Map<string, string[]>();
      for (const file of files) {
        const content = await vault.readNote(file);
        const links = extractWikilinks(content);
        const noteName = basename(file, ".md");
        const targets = links.map((l) => l.target);
        allLinkSources.set(noteName, targets);
        for (const t of targets) {
          allLinkTargets.add(t);
        }
      }
    }

    for (const file of files) {
      const content = await vault.readNote(file);
      const { frontmatter } = parseNote(content);
      const relPath = vault.relativePath(file);
      const title = typeof frontmatter.title === "string" ? frontmatter.title : basename(file, ".md");
      const tags: string[] = Array.isArray(frontmatter.tags)
        ? frontmatter.tags.filter((t): t is string => typeof t === "string")
        : [];

      // Tag filter
      if (args.tag) {
        if (!tags.some((t) => t.toLowerCase() === args.tag!.toLowerCase())) {
          continue;
        }
      }

      // Orphan filter
      if (args.orphans && allLinkTargets && allLinkSources) {
        const noteName = basename(file, ".md");
        const hasIncoming = allLinkTargets.has(noteName);
        const outgoing = allLinkSources.get(noteName) || [];
        if (hasIncoming || outgoing.length > 0) continue;
      }

      const fileStat = await stat(file);
      entries.push({
        path: relPath,
        title,
        tags,
        modified: fileStat.mtime.toISOString(),
      });
    }

    // Sort
    if (args.sortBy === "modified") {
      entries.sort((a, b) => b.modified.localeCompare(a.modified));
    } else {
      entries.sort((a, b) => a.path.localeCompare(b.path));
    }

    const limited = entries.slice(0, args.limit);

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(limited, null, 2),
        },
      ],
    };
  });
}
