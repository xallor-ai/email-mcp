import { randomBytes } from "node:crypto";

import type { CliOverrides } from "./config.js";

export type ParsedArgs = {
  command?: "generate-key";
  help: boolean;
  version: boolean;
  overrides: CliOverrides;
};

function readValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

export function parseArgs(argv: string[]): ParsedArgs {
  if (argv[0] === "generate-key") {
    if (argv.length > 1) {
      throw new Error(`Unknown argument for generate-key: ${argv[1]}`);
    }
    return {
      command: "generate-key",
      help: false,
      version: false,
      overrides: {},
    };
  }

  const out: ParsedArgs = {
    help: false,
    version: false,
    overrides: {},
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    switch (arg) {
      case "--http":
        out.overrides.transport = "http";
        break;
      case "--port": {
        const value = readValue(argv, i, "--port");
        out.overrides.port = Number(value);
        i++;
        break;
      }
      case "--host": {
        const value = readValue(argv, i, "--host");
        out.overrides.host = value;
        i++;
        break;
      }
      case "--data-dir": {
        const value = readValue(argv, i, "--data-dir");
        out.overrides.dataDir = value;
        i++;
        break;
      }
      case "-h":
      case "--help":
        out.help = true;
        break;
      case "--version":
        out.version = true;
        break;
      default:
        if (arg.startsWith("-")) {
          throw new Error(`Unknown option: ${arg}`);
        }
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return out;
}

export function generateKey(): string {
  return randomBytes(32).toString("base64");
}

export function helpText(): string {
  return `xallor-email-mcp — unified email MCP server

Usage:
  xallor-email-mcp [options]
  xallor-email-mcp generate-key

Options:
  --http              Run as Streamable HTTP server (default: stdio)
  --port <n>          HTTP port (default: 3000)
  --host <addr>       HTTP bind address (default: 127.0.0.1)
  --data-dir <path>   Where to store the encrypted accounts file
  --version           Show package version
  -h, --help          Show this help

Configuration:
  Configure the server with flat XALLOR_* environment variables.
  CLI flags override environment values for this invocation only.

Core environment variables:
  XALLOR_DATA_DIR
  XALLOR_KEY
  XALLOR_TRANSPORT=stdio|http
  XALLOR_HTTP_PORT
  XALLOR_HTTP_HOST
  XALLOR_TOOLS_ENABLED
  XALLOR_TOOLS_DISABLED
  XALLOR_DEBUG=1|true|yes|on|debug

Provider environment variables:
  XALLOR_OUTLOOK_CLIENT_ID
  XALLOR_OUTLOOK_TENANT_ID
  XALLOR_GMAIL_CLIENT_ID
  XALLOR_GMAIL_CLIENT_SECRET
  XALLOR_GMAIL_REDIRECT_URI

Example:
  XALLOR_TRANSPORT=http \\
  XALLOR_HTTP_PORT=8080 \\
  XALLOR_OUTLOOK_CLIENT_ID=... \\
  XALLOR_DATA_DIR=/data/xallor-email \\
  xallor-email-mcp
`;
}
