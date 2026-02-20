import { z } from "zod";
import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { type Vault } from "../vault.js";
import { parseNote } from "../frontmatter.js";
import { basename } from "node:path";

interface SearchResult {
  path: string;
  title: string;
  snippet: string;
  tags: string[];
  score: number;
}

export function registerSearchTool(server: McpServer, vault: Vault): void {
  server.registerTool("search_vault", {
    description: "Search notes in the Obsidian vault by text, tags, or folder",
    inputSchema: {
      query: z.string().describe("Search query text"),
      tags: z.array(z.string()).optional().describe("Filter by tags"),
      folder: z.string().optional().describe("Limit search to a folder"),
      limit: z.number().default(20).describe("Maximum results to return"),
    },
    annotations: {
      readOnlyHint: true,
    },
  }, async (args) => {
    const files = await vault.listFiles(args.folder);
    const results: SearchResult[] = [];
    const queryLower = args.query.toLowerCase();

    for (const file of files) {
      const content = await vault.readNote(file);
      const { frontmatter, body } = parseNote(content);
      const relPath = vault.relativePath(file);
      const title = typeof frontmatter.title === "string" ? frontmatter.title : basename(file, ".md");
      const tags: string[] = Array.isArray(frontmatter.tags)
        ? frontmatter.tags.filter((t): t is string => typeof t === "string")
        : [];

      let score = 0;

      // Title match (highest weight)
      if (title.toLowerCase().includes(queryLower)) {
        score += 10;
      }

      // Tag match
      if (tags.some((t) => t.toLowerCase().includes(queryLower))) {
        score += 5;
      }

      // Tag filter
      if (args.tags && args.tags.length > 0) {
        const hasMatchingTag = args.tags.some((filterTag) =>
          tags.some((t) => t.toLowerCase() === filterTag.toLowerCase()),
        );
        if (!hasMatchingTag) continue;
        score += 3;
      }

      // Body match
      const bodyLower = body.toLowerCase();
      const bodyIdx = bodyLower.indexOf(queryLower);
      if (bodyIdx !== -1) {
        score += 1;
      }

      if (score === 0) continue;

      // Extract snippet
      let snippet = "";
      const idx = bodyLower.indexOf(queryLower);
      if (idx !== -1) {
        const start = Math.max(0, idx - 60);
        const end = Math.min(body.length, idx + args.query.length + 60);
        snippet = (start > 0 ? "..." : "") + body.slice(start, end).trim() + (end < body.length ? "..." : "");
      } else {
        snippet = body.slice(0, 120).trim() + (body.length > 120 ? "..." : "");
      }

      results.push({ path: relPath, title, snippet, tags, score });
    }

    results.sort((a, b) => b.score - a.score);
    const limited = results.slice(0, args.limit);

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
