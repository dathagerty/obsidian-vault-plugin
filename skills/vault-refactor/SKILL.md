---
description: Rename and reorganize notes in an Obsidian vault
disable-model-invocation: true
---

# Vault Refactor

Rename, move, and reorganize notes in the connected Obsidian vault. This skill must be explicitly invoked because it performs destructive operations.

## Instructions

1. Use `list_notes` to understand the current vault structure — folder layout, naming conventions, tag usage.
2. If the user's request is broad (e.g., "reorganize my project notes"), present a plan before executing:
   - List each rename/move you intend to make
   - Note which backlinks will be updated
   - Ask for confirmation before proceeding
3. For each rename, use the `rename_note` tool. It will:
   - Rename/move the file on disk
   - Add the old name to the note's `aliases` frontmatter
   - Update all backlinks across the vault
   - Append a `modified_by` audit entry
4. After all renames, report a summary:
   - Notes renamed/moved
   - Total backlinks updated
   - Any notes that could not be renamed (e.g., read-only folders)
5. Never rename notes in read-only folders. If a note is in a read-only folder, inform the user and skip it.
