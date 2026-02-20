import matter from "gray-matter";

export interface ParsedNote {
  frontmatter: Record<string, unknown>;
  body: string;
  raw: string;
}

export function parseNote(content: string): ParsedNote {
  const { data, content: body } = matter(content);
  return {
    frontmatter: data as Record<string, unknown>,
    body,
    raw: content,
  };
}

export function serializeNote(frontmatter: Record<string, unknown>, body: string): string {
  return matter.stringify(body, frontmatter);
}

export function expandDefaults(
  defaults: Record<string, unknown>,
  modelName: string,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const today = new Date().toISOString().split("T")[0];

  for (const [key, value] of Object.entries(defaults)) {
    if (typeof value === "string") {
      result[key] = value.replace(/\$DATE/g, today).replace(/\$MODEL/g, modelName);
    } else {
      result[key] = value;
    }
  }

  return result;
}

export function applyDefaults(
  existing: Record<string, unknown>,
  defaults: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...existing };
  for (const [key, value] of Object.entries(defaults)) {
    if (!(key in result)) {
      result[key] = value;
    }
  }
  return result;
}

export interface ModifiedByEntry {
  agent: string;
  date: string;
}

export function appendModifiedBy(
  frontmatter: Record<string, unknown>,
  agent: string,
  date?: string,
): Record<string, unknown> {
  const result = { ...frontmatter };
  const entry: ModifiedByEntry = {
    agent,
    date: date ?? new Date().toISOString().split("T")[0],
  };

  if (!Array.isArray(result.modified_by)) {
    result.modified_by = [];
  }
  (result.modified_by as ModifiedByEntry[]).push(entry);

  return result;
}
