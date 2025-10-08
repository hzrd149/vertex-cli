#!/usr/bin/env bun

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { Vertex, type SortMethod } from "./vertex.js";
import { SimpleAccount } from "applesauce-accounts/accounts";

class ProfileLookupMCPServer {
  private server: Server;
  private vertex: Vertex | null = null;
  private nsec: string;

  constructor(nsec: string) {
    this.nsec = nsec;
    this.server = new Server(
      {
        name: "vertex-lookup",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      },
    );

    this.setupToolHandlers();
  }

  private setupToolHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: "lookup",
            description: "Look up Nostr profiles by search query",
            inputSchema: {
              type: "object",
              properties: {
                query: {
                  type: "string",
                  description: "Search query to find Nostr profiles",
                },
                sort: {
                  type: "string",
                  description:
                    "Sort method: global (default), personalized, or followers",
                  enum: ["global", "personalized", "followers"],
                  default: "global",
                },
                limit: {
                  type: "number",
                  description: "Maximum number of profiles to return",
                  minimum: 1,
                  maximum: 100,
                  default: 10,
                },
              },
              required: ["query"],
            },
            outputSchema: {
              type: "object",
              properties: {
                profiles: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      pubkey: {
                        type: "string",
                        description: "Nostr public key",
                      },
                      relays: {
                        type: "array",
                        items: {
                          type: "string",
                        },
                        description: "Array of relay URLs",
                      },
                    },
                    required: ["pubkey", "relays"],
                  },
                  description: "Array of found profiles",
                },
              },
              required: ["profiles"],
            },
          },
          {
            name: "credits",
            description: "Check your credit balance on the Vertex network",
            inputSchema: {
              type: "object",
              properties: {},
              required: [],
            },
            outputSchema: {
              type: "object",
              properties: {
                balance: {
                  type: "number",
                  description: "Current credit balance",
                },
              },
              required: ["balance"],
            },
          },
        ],
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case "lookup":
            return await this.handleLookup(args);
          case "credits":
            return await this.handleCredits(args);
          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: `Error: ${errorMessage}`,
            },
          ],
          isError: true,
        };
      }
    });
  }

  private async handleLookup(args: any) {
    const { query, sort = "global", limit = 10 } = args;

    if (!query) {
      throw new Error("Query is required for lookup");
    }

    // Validate limit parameter
    if (typeof limit !== "number" || limit < 1 || limit > 100) {
      throw new Error("Limit must be a number between 1 and 100");
    }

    // Validate and normalize sort method
    const sortMethod = this.validateSortMethod(sort);

    // Create signer and vertex instance using server-level nsec
    const signer = SimpleAccount.fromKey(this.nsec);
    this.vertex = new Vertex(signer);

    try {
      const profiles = await this.vertex.lookupProfiles(
        query,
        sortMethod,
        limit,
      );

      const result = { profiles };
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result),
          },
        ],
        structuredContent: result,
      };
    } finally {
      if (this.vertex) {
        this.vertex.close();
        this.vertex = null;
      }
    }
  }

  private async handleCredits(args: any) {
    // Create signer and vertex instance using server-level nsec
    const signer = SimpleAccount.fromKey(this.nsec);
    this.vertex = new Vertex(signer);

    try {
      const balance = await this.vertex.getCreditBalance();

      const result = { balance };
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result),
          },
        ],
        structuredContent: result,
      };
    } finally {
      if (this.vertex) {
        this.vertex.close();
        this.vertex = null;
      }
    }
  }

  private validateSortMethod(sort: string): SortMethod {
    const normalized = sort.toLowerCase();
    if (normalized === "global" || normalized === "globalpagerank") {
      return "globalPagerank";
    }
    if (
      normalized === "personalized" ||
      normalized === "personalizedpagerank"
    ) {
      return "personalizedPagerank";
    }
    if (normalized === "followers" || normalized === "followercount") {
      return "followerCount";
    }
    throw new Error(
      `Invalid sort method: ${sort}. Valid options are: global, personalized, followers`,
    );
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("Profile Lookup MCP Server running on stdio");
  }
}

// Start the server
function getNsecFromArgsOrEnv(): string {
  // Check for --nsec CLI argument first
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--nsec" && i + 1 < args.length) {
      const nsec = args[i + 1];
      if (nsec) {
        return nsec;
      }
    }
  }

  // Check for VERTEX_KEY environment variable
  const envNsec = process.env.VERTEX_KEY;
  if (envNsec) {
    return envNsec;
  }

  // If neither is provided, fail
  throw new Error(
    "Nostr private key (nsec) is required. Provide it via:\n" +
      "  - Environment variable: VERTEX_KEY=nsec1...\n" +
      "  - CLI argument: --nsec nsec1...",
  );
}

try {
  const nsec = getNsecFromArgsOrEnv();
  const server = new ProfileLookupMCPServer(nsec);
  server.run().catch((error) => {
    console.error("Failed to start MCP server:", error);
    process.exit(1);
  });
} catch (error) {
  console.error(
    "Error:",
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
}
