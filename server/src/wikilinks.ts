import { type Vault } from "./vault.js";

export interface WikiLink {
  target: string;
  alias?: string;
  isEmbed: boolean;
  raw: string;
}

const WIKILINK_RE = /(!)?\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g;

export function extractWikilinks(content: string): WikiLink[] {
  const links: WikiLink[] = [];
  let match: RegExpExecArray | null;
  const re = new RegExp(WIKILINK_RE.source, WIKILINK_RE.flags);
  while ((match = re.exec(content)) !== null) {
    links.push({
      target: match[2],
      alias: match[3] || undefined,
      isEmbed: match[1] === "!",
      raw: match[0],
    });
  }
  return links;
}

export function updateWikilinks(content: string, oldName: string, newName: string): string {
  const re = new RegExp(WIKILINK_RE.source, WIKILINK_RE.flags);
  return content.replace(re, (match, embed, target, alias) => {
    if (target !== oldName) return match;
    const prefix = embed || "";
    if (alias) {
      return `${prefix}[[${newName}|${alias}]]`;
    }
    return `${prefix}[[${newName}]]`;
  });
}

export async function findBacklinks(vault: Vault, noteName: string): Promise<string[]> {
  const files = await vault.listFiles();
  const backlinks: string[] = [];

  for (const file of files) {
    const content = await vault.readNote(file);
    const links = extractWikilinks(content);
    if (links.some((link) => link.target === noteName)) {
      backlinks.push(file);
    }
  }

  return backlinks;
}
