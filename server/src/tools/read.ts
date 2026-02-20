import { z } from "zod";
import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { type Vault } from "../vault.js";
import { parseNote } from "../frontmatter.js";
import { extractWikilinks, findBacklinks } from "../wikilinks.js";
import { basename } from "node:path";

export function registerReadTool(server: McpServer, vault: Vault): void {
  server.registerTool("read_note", {
    description: "Read an Obsidian note with frontmatter, body, outgoing links, and incoming backlinks",
    inputSchema: {
      path: z.string().describe("Relative path to the note (e.g. 'folder/note.md' or 'note')"),
    },
    annotations: {
      readOnlyHint: true,
    },
  }, async (args) => {
    const fullPath = vault.resolvePath(args.path);
    if (!(await vault.exists(fullPath))) {
      return {
        content: [{ type: "text" as const, text: `Note not found: ${args.path}` }],
        isError: true,
      };
    }

    const content = await vault.readNote(fullPath);
    const { frontmatter, body } = parseNote(content);
    const relPath = vault.relativePath(fullPath);
    const noteName = basename(relPath, ".md");

    const outgoingLinks = extractWikilinks(body);
    const backlinkFiles = await findBacklinks(vault, noteName);
    const incomingLinks = backlinkFiles.map((f) => vault.relativePath(f));

    const result = {
      path: relPath,
      frontmatter,
      body,
      outgoingLinks: outgoingLinks.map((l) => ({
        target: l.target,
        alias: l.alias,
        isEmbed: l.isEmbed,
      })),
      incomingLinks,
    };

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  });
}
