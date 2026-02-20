import { parseArgs } from "node:util";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const { values } = parseArgs({
  options: {
    vault: { type: "string" },
    model: { type: "string" },
  },
  strict: false,
});

const vaultPath = values.vault;
if (!vaultPath) {
  console.error("Usage: obsidian-vault-mcp --vault <path> [--model <model-id>]");
  process.exit(1);
}

const modelId = values.model ?? process.env.CLAUDE_MODEL_ID;

const server = new McpServer({
  name: "obsidian-vault",
  version: "0.1.0",
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`obsidian-vault MCP server started (vault: ${vaultPath})`);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});

export { server, vaultPath, modelId };
