---
description: Create new notes in an Obsidian vault
model-invocation-triggers:
  - create note
  - new note
  - add note to vault
  - write note in obsidian
---

# Vault Create

Create new notes in the connected Obsidian vault.

## Instructions

1. Before creating, use `search_vault` to check if a similar note already exists. Inform the user if duplicates are found and ask how to proceed.
2. Infer an appropriate folder based on the note's topic and existing vault structure. Use `list_notes` to understand the folder layout if needed.
3. Infer relevant tags from the content and existing tag conventions in the vault.
4. Write the note body in markdown. Include `[[wikilinks]]` to existing notes where relevant — use search results to identify linkable notes.
5. Use the `create_note` tool with:
   - A clear, concise title
   - The markdown body
   - Appropriate folder, tags, and any extra frontmatter
6. After creation, inform the user of the new note's path and any wikilinks you added.
