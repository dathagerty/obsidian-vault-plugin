import { parseArgs } from "node:util";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { Vault } from "./vault.js";
import { registerSearchTool } from "./tools/search.js";
import { registerReadTool } from "./tools/read.js";
import { registerCreateTool } from "./tools/create.js";
import { registerEditTool } from "./tools/edit.js";
import { registerRenameTool } from "./tools/rename.js";
import { registerListTool } from "./tools/list.js";

const { values } = parseArgs({
  options: {
    vault: { type: "string" },
    model: { type: "string" },
  },
  strict: false,
});

const rawVaultPath = values.vault as string | undefined;
if (!rawVaultPath) {
  console.error(
    "Usage: obsidian-vault-mcp --vault <path> [--model <model-id>]\n\n" +
      "Set the OBSIDIAN_VAULT_PATH environment variable to your vault's absolute path,\n" +
      "e.g.: export OBSIDIAN_VAULT_PATH=\"$HOME/my-vault\""
  );
  process.exit(1);
}
const vaultPath: string = rawVaultPath;

const modelId = (values.model as string | undefined) ?? process.env.CLAUDE_MODEL_ID;

const server = new McpServer({
  name: "obsidian-vault",
  version: "0.1.0",
});

async function main() {
  const config = await loadConfig(vaultPath);
  const vault = new Vault(vaultPath, config);

  // Register all 6 tools
  registerSearchTool(server, vault);
  registerReadTool(server, vault);
  registerCreateTool(server, vault, modelId);
  registerEditTool(server, vault, modelId);
  registerRenameTool(server, vault, modelId);
  registerListTool(server, vault);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`obsidian-vault MCP server started (vault: ${vaultPath})`);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});

export { server, vaultPath, modelId };
