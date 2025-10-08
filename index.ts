#!/usr/bin/env bun

import { Vertex, type SortMethod } from "./common/vertex.js";
import { SimpleAccount } from "applesauce-accounts/accounts";
import * as readline from "readline";

interface CLIArgs {
  command: string;
  nsec?: string;
  query?: string;
  sort?: string;
}

function parseArgs(): CLIArgs | null {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    return null; // Signal for interactive mode
  }

  const command = args[0]!;
  const parsed: CLIArgs = { command };

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (!arg) continue;

    if (arg === "--nsec" && i + 1 < args.length) {
      parsed.nsec = args[i + 1];
      i++; // Skip next arg as it's the value
    } else if (arg === "--query" && i + 1 < args.length) {
      parsed.query = args[i + 1];
      i++; // Skip next arg as it's the value
    } else if (arg === "--sort" && i + 1 < args.length) {
      parsed.sort = args[i + 1];
      i++; // Skip next arg as it's the value
    } else if (!arg.startsWith("--")) {
      // If it's not a flag and we don't have a query yet, treat it as the query
      if (!parsed.query) {
        parsed.query = arg;
      }
    }
  }

  return parsed;
}

function promptForInput(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

function validateSortMethod(sort: string): SortMethod {
  const normalized = sort.toLowerCase();
  if (normalized === "global" || normalized === "globalpagerank") {
    return "globalPagerank";
  }
  if (normalized === "personalized" || normalized === "personalizedpagerank") {
    return "personalizedPagerank";
  }
  if (normalized === "followers" || normalized === "followercount") {
    return "followerCount";
  }
  throw new Error(
    `Invalid sort method: ${sort}. Valid options are: global, personalized, followers`,
  );
}

async function interactiveMode(vertex: Vertex) {
  let currentSortMethod = "globalPagerank";

  console.log("\n=== Interactive Mode ===");
  console.log("Available commands:");
  console.log("1. lookup <query> - Look up Nostr profiles");
  console.log("2. credits - Check credit balance");
  console.log("3. mcp - Start MCP server for external clients");
  console.log("4. sort global - Set sort method to global pagerank");
  console.log(
    "5. sort personalized - Set sort method to personalized pagerank",
  );
  console.log("6. sort followers - Set sort method to follower count");
  console.log("7. help - Show this help");
  console.log("8. exit - Exit interactive mode");
  console.log(
    `Current sort method: ${currentSortMethod === "globalPagerank" ? "global" : currentSortMethod === "personalizedPagerank" ? "personalized" : "followers"}`,
  );
  console.log("");

  while (true) {
    const input = await promptForInput("nostr> ");
    const parts = input.trim().split(" ");
    const command = parts[0];

    switch (command) {
      case "lookup":
        if (parts.length < 2) {
          console.log("Usage: lookup <query>");
          break;
        }
        const query = parts.slice(1).join(" ");
        try {
          console.log(`Looking up profiles for: "${query}"`);
          const profiles = await vertex.lookupProfiles(
            query,
            currentSortMethod as any,
          );

          if (profiles.length === 0) {
            console.log("No profiles found");
          } else {
            console.log(`\nFound ${profiles.length} profiles:`);
            profiles.forEach((profile, index) => {
              console.log(`${index + 1}. ${profile.pubkey}`);
              if (profile.relays && profile.relays.length > 0) {
                console.log(`   Relays: ${profile.relays.join(", ")}`);
              }
            });
          }
        } catch (error) {
          console.error(
            "Error during lookup:",
            error instanceof Error ? error.message : String(error),
          );
        }
        break;

      case "credits":
        try {
          console.log("Checking credit balance...");
          const balance = await vertex.getCreditBalance();
          console.log(`Current credit balance: ${balance}`);
        } catch (error) {
          console.error(
            "Error checking credits:",
            error instanceof Error ? error.message : String(error),
          );
        }
        break;

      case "mcp":
        console.log("Starting MCP server...");
        console.log("Note: MCP server should be run as a separate process.");
        console.log("Use: bun index.ts mcp --nsec nsec1...");
        console.log(
          "Or set VERTEX_KEY environment variable: VERTEX_KEY=nsec1... bun index.ts mcp",
        );
        break;

      case "sort":
        if (parts.length < 2) {
          console.log("Usage: sort <global|personalized|followers>");
          break;
        }
        try {
          const sortArg = parts[1];
          if (!sortArg) {
            console.log("Usage: sort <global|personalized|followers>");
            break;
          }
          const newSortMethod = validateSortMethod(sortArg);
          currentSortMethod = newSortMethod;
          console.log(
            `Sort method set to: ${newSortMethod === "globalPagerank" ? "global" : newSortMethod === "personalizedPagerank" ? "personalized" : "followers"}`,
          );
        } catch (error) {
          console.error(error instanceof Error ? error.message : String(error));
        }
        break;

      case "help":
        console.log("\nAvailable commands:");
        console.log("1. lookup <query> - Look up Nostr profiles");
        console.log("2. credits - Check credit balance");
        console.log("3. mcp - Start MCP server for external clients");
        console.log("4. sort global - Set sort method to global pagerank");
        console.log(
          "5. sort personalized - Set sort method to personalized pagerank",
        );
        console.log("6. sort followers - Set sort method to follower count");
        console.log("7. help - Show this help");
        console.log("8. exit - Exit interactive mode");
        console.log(
          `Current sort method: ${currentSortMethod === "globalPagerank" ? "global" : currentSortMethod === "personalizedPagerank" ? "personalized" : "followers"}`,
        );
        break;

      case "exit":
        console.log("Goodbye!");
        return;

      case "":
        // Empty input, just continue
        break;

      default:
        console.log(
          `Unknown command: ${command}. Type 'help' for available commands.`,
        );
    }
    console.log(""); // Add spacing between commands
  }
}

function showHelp() {
  console.log(`
Nostr Profile Lookup CLI

Usage:
  bun index.ts [command] [options]

Commands:
  lookup <query>     Look up Nostr profiles by search query
  credits            Check your credit balance
  mcp                Start MCP server for external clients (requires --nsec or VERTEX_KEY env var)

Options:
  --nsec <key>       Your Nostr private key (nsec format) - will prompt if not provided
  --sort <method>    Sort method for lookup: global (default), personalized, or followers

Interactive Mode:
  Run without any command to enter interactive mode where you can run multiple commands
  after logging in once. Use 'sort global', 'sort personalized', or 'sort followers' to change sort method.

Examples:
  bun index.ts                                    # Enter interactive mode
  bun index.ts lookup "alice" --nsec nsec1...     # Single command with nsec
  bun index.ts lookup "alice" --sort personalized # Single command with personalized sort
  bun index.ts lookup "alice"                    # Single command, will prompt for nsec
  bun index.ts credits --nsec nsec1...             # Check credits with nsec
  bun index.ts credits                           # Check credits, will prompt for nsec
  bun index.ts mcp --nsec nsec1...                # Start MCP server with nsec
  VERTEX_KEY=nsec1... bun index.ts mcp            # Start MCP server with env var
`);
}

async function main() {
  try {
    const args = parseArgs();

    // If no args provided, enter interactive mode
    if (!args) {
      console.log("Welcome to Nostr Profile Lookup CLI");
      console.log("Entering interactive mode...\n");

      // Prompt for nsec for interactive mode
      console.log("Nostr private key (nsec) is required for authentication");
      const nsec = await promptForInput("Enter your nsec: ");

      if (!nsec) {
        console.error("Error: nsec is required for authentication");
        process.exit(1);
      }

      // Create signer and vertex for interactive mode
      console.log("Creating signer from private key...");
      const signer = SimpleAccount.fromKey(nsec);
      console.log("✓ Signer created successfully");

      const vertex = new Vertex(signer);
      try {
        await interactiveMode(vertex);
      } catch (error) {
        console.error(
          "Error in interactive mode:",
          error instanceof Error ? error.message : String(error),
        );
        throw error; // Re-throw to be caught by outer catch block
      } finally {
        vertex.close();
      }
      return;
    }

    // Prompt for nsec if not provided
    if (!args.nsec) {
      console.log("Nostr private key (nsec) is required for authentication");
      args.nsec = await promptForInput("Enter your nsec: ");

      if (!args.nsec) {
        console.error("Error: nsec is required for authentication");
        process.exit(1);
      }
    }

    // Create signer from the provided nsec
    console.log("Creating signer from private key...");
    const signer = SimpleAccount.fromKey(args.nsec);
    console.log("✓ Signer created successfully");

    // Create Vertex instance
    const vertex = new Vertex(signer);

    try {
      switch (args.command) {
        case "lookup":
          if (!args.query) {
            console.error("Error: Query is required for lookup command");
            process.exit(1);
          }

          console.log(`Looking up profiles for: "${args.query}"`);
          const sortMethod = args.sort
            ? validateSortMethod(args.sort)
            : "globalPagerank";
          const profiles = await vertex.lookupProfiles(
            args.query,
            sortMethod as any,
          );

          if (profiles.length === 0) {
            console.log("No profiles found");
          } else {
            console.log(`\nFound ${profiles.length} profiles:`);
            profiles.forEach((profile, index) => {
              console.log(`${index + 1}. ${profile.pubkey}`);
              if (profile.relays && profile.relays.length > 0) {
                console.log(`   Relays: ${profile.relays.join(", ")}`);
              }
            });
          }
          break;

        case "credits":
          console.log("Checking credit balance...");
          const balance = await vertex.getCreditBalance();
          console.log(`Current credit balance: ${balance}`);
          break;

        case "mcp":
          console.log("Starting MCP server...");
          // Import and run the MCP server
          const { spawn } = await import("child_process");
          const serverProcess = spawn("bun", ["common/mcp.ts"], {
            stdio: "inherit",
            cwd: process.cwd(),
          });

          serverProcess.on("error", (error) => {
            console.error("Failed to start MCP server:", error);
            process.exit(1);
          });

          serverProcess.on("exit", (code) => {
            console.log(`MCP server exited with code ${code}`);
            process.exit(code || 0);
          });

          // Handle graceful shutdown
          process.on("SIGINT", () => {
            console.log("\nShutting down MCP server...");
            serverProcess.kill("SIGINT");
          });

          process.on("SIGTERM", () => {
            console.log("\nShutting down MCP server...");
            serverProcess.kill("SIGTERM");
          });

          break;

        default:
          console.error(`Unknown command: ${args.command}`);
          showHelp();
          process.exit(1);
      }
    } finally {
      // Always close the vertex connection
      vertex.close();
    }
  } catch (error) {
    console.error(
      "Error:",
      error instanceof Error ? error.message : String(error),
    );
    process.exit(1);
  }
}

// Handle help flag
if (process.argv.includes("--help") || process.argv.includes("-h")) {
  showHelp();
  process.exit(0);
}

main();
