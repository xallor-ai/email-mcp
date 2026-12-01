import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadConfig, resolveTools } from "./config.js";

// ── Env isolation helpers ──

/** All env vars that our tests might touch. */
const MANAGED_KEYS = [
  "XALLOR_DATA_DIR",
  "XALLOR_KEY",
  "XALLOR_TRANSPORT",
  "XALLOR_HTTP_PORT",
  "XALLOR_HTTP_HOST",
  "XALLOR_TOOLS_DISABLED",
  "XALLOR_TOOLS_ENABLED",
  "XALLOR_DEBUG",
  "XALLOR_OUTLOOK_CLIENT_ID",
  "XALLOR_OUTLOOK_TENANT_ID",
  "XALLOR_GMAIL_CLIENT_ID",
  "XALLOR_GMAIL_CLIENT_SECRET",
  "XALLOR_GMAIL_REDIRECT_URI",
  "XALLOR_WATCH_ENABLED",
  "XALLOR_WATCH_POLL_SECONDS",
  "XALLOR_WATCH_WEBHOOK_URL",
  "XALLOR_WATCH_NOTIFY_COMMAND",
  "XALLOR_WATCH_NOTIFY_TIMEOUT_MS",
  // legacy names that should be ignored
  "XALLOR_MCP_DATA_DIR",
  "XALLOR_MCP_KEY",
  "XALLOR_HTTP_ENABLED",
  "XALLOR_PROVIDERS_OUTLOOK_CLIENT_ID",
  "XALLOR_PROVIDERS_OUTLOOK_TENANT_ID",
  "XALLOR_PROVIDERS_GMAIL_CLIENT_ID",
  "XALLOR_PROVIDERS_GMAIL_CLIENT_SECRET",
  "XALLOR_PROVIDERS_GMAIL_REDIRECT_URI",
  "XALLOR_WATCH_POLL_INTERVAL",
  "XALLOR_WATCH_SCRIPT_PATH",
  "MS_CLIENT_ID",
  "MS_TENANT_ID",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
];

function cleanEnv() {
  for (const key of MANAGED_KEYS) {
    delete process.env[key];
  }
}

function load() {
  return loadConfig().config;
}

describe("loadConfig — env-only resolution", () => {
  beforeEach(() => {
    cleanEnv();
  });

  afterEach(() => {
    cleanEnv();
  });

  it("returns safe defaults when nothing is configured", () => {
    const { config, warnings } = loadConfig();
    expect(config.transport).toBe("stdio");
    expect(config.http.port).toBe(3000);
    expect(config.http.host).toBe("127.0.0.1");
    expect(config.tools).toBeUndefined();
    expect(config.providers).toBeUndefined();
    expect(config.dataDir).toBeUndefined();
    expect(config.debugLogging).toBe(false);
    expect(warnings).toContain(
      "XALLOR_KEY is not set; a local generated key will be used. Set XALLOR_KEY explicitly for portable hosted deployments.",
    );
  });

  it("resolves transport and HTTP settings from compact env vars", () => {
    process.env.XALLOR_TRANSPORT = "http";
    process.env.XALLOR_HTTP_PORT = "8080";
    process.env.XALLOR_HTTP_HOST = "0.0.0.0";
    const cfg = load();
    expect(cfg.transport).toBe("http");
    expect(cfg.http.port).toBe(8080);
    expect(cfg.http.host).toBe("0.0.0.0");
  });

  it("accepts transport case-insensitively", () => {
    process.env.XALLOR_TRANSPORT = "HTTP";
    expect(load().transport).toBe("http");
  });

  it("throws on invalid transport values", () => {
    process.env.XALLOR_TRANSPORT = "websocket";
    expect(() => loadConfig()).toThrow("XALLOR_TRANSPORT");
  });

  it("uses CLI overrides after env parsing", () => {
    process.env.XALLOR_TRANSPORT = "stdio";
    process.env.XALLOR_HTTP_PORT = "9090";
    process.env.XALLOR_HTTP_HOST = "127.0.0.1";
    const cfg = loadConfig({
      transport: "http",
      port: 7070,
      host: "0.0.0.0",
    }).config;
    expect(cfg.transport).toBe("http");
    expect(cfg.http.port).toBe(7070);
    expect(cfg.http.host).toBe("0.0.0.0");
  });

  it("warns and falls back for invalid HTTP host/port when HTTP is selected", () => {
    process.env.XALLOR_TRANSPORT = "http";
    process.env.XALLOR_HTTP_PORT = "99999";
    process.env.XALLOR_HTTP_HOST = "";
    const { config, warnings } = loadConfig();
    expect(config.http.port).toBe(3000);
    expect(config.http.host).toBe("127.0.0.1");
    expect(warnings).toContain("Invalid XALLOR_HTTP_PORT; using default HTTP port 3000.");
    expect(warnings).toContain("Invalid XALLOR_HTTP_HOST; using default HTTP host 127.0.0.1.");
  });

  it("does not warn about invalid HTTP values while stdio is selected", () => {
    process.env.XALLOR_HTTP_PORT = "bad";
    const { config, warnings } = loadConfig();
    expect(config.transport).toBe("stdio");
    expect(config.http.port).toBe(3000);
    expect(warnings.some((w) => w.includes("XALLOR_HTTP_PORT"))).toBe(false);
  });

  it("parses XALLOR_TOOLS_DISABLED", () => {
    process.env.XALLOR_TOOLS_DISABLED = "send_email,draft_email";
    const cfg = load();
    expect(cfg.tools?.disabled).toEqual(["send_email", "draft_email"]);
    expect(cfg.tools?.enabled).toBeUndefined();
  });

  it("parses XALLOR_TOOLS_ENABLED", () => {
    process.env.XALLOR_TOOLS_ENABLED = "list_emails,read_email";
    const cfg = load();
    expect(cfg.tools?.enabled).toEqual(["list_emails", "read_email"]);
    expect(cfg.tools?.disabled).toBeUndefined();
  });

  it("treats empty tool lists as no filtering", () => {
    process.env.XALLOR_TOOLS_ENABLED = "";
    process.env.XALLOR_TOOLS_DISABLED = "   ";
    expect(load().tools).toBeUndefined();
  });

  it("throws when both non-empty tool lists are set", () => {
    process.env.XALLOR_TOOLS_DISABLED = "send_email";
    process.env.XALLOR_TOOLS_ENABLED = "list_emails";
    expect(() => loadConfig()).toThrow("mutually exclusive");
  });

  it("throws on unknown tool names", () => {
    process.env.XALLOR_TOOLS_DISABLED = "nonexistent_tool";
    expect(() => loadConfig()).toThrow(
      'Unknown tool "nonexistent_tool" in XALLOR_TOOLS_DISABLED',
    );
  });

  it("resolves Outlook provider settings from new env vars", () => {
    process.env.XALLOR_OUTLOOK_CLIENT_ID = "ocid";
    process.env.XALLOR_OUTLOOK_TENANT_ID = "otnt";
    const cfg = load();
    expect(cfg.providers?.outlook?.clientId).toBe("ocid");
    expect(cfg.providers?.outlook?.tenantId).toBe("otnt");
  });

  it("resolves Gmail provider settings from new env vars", () => {
    process.env.XALLOR_GMAIL_CLIENT_ID = "gcid";
    process.env.XALLOR_GMAIL_CLIENT_SECRET = "gsec";
    process.env.XALLOR_GMAIL_REDIRECT_URI = "https://example.com/oauth/gmail/callback";
    const cfg = load();
    expect(cfg.providers?.gmail?.clientId).toBe("gcid");
    expect(cfg.providers?.gmail?.clientSecret).toBe("gsec");
    expect(cfg.providers?.gmail?.redirectUri).toBe("https://example.com/oauth/gmail/callback");
  });

  it("ignores legacy provider env vars", () => {
    process.env.XALLOR_PROVIDERS_OUTLOOK_CLIENT_ID = "old-outlook";
    process.env.XALLOR_PROVIDERS_GMAIL_CLIENT_ID = "old-gmail";
    process.env.MS_CLIENT_ID = "legacy-ms-cid";
    process.env.GOOGLE_CLIENT_ID = "legacy-google-cid";
    const cfg = load();
    expect(cfg.providers).toBeUndefined();
  });

  it("ignores removed watch env vars", () => {
    process.env.XALLOR_WATCH_ENABLED = "true";
    process.env.XALLOR_WATCH_WEBHOOK_URL = "not-a-url";
    process.env.XALLOR_WATCH_NOTIFY_COMMAND = "";
    expect(() => loadConfig()).not.toThrow();
  });

  it("resolves dataDir from XALLOR_DATA_DIR", () => {
    process.env.XALLOR_DATA_DIR = "/custom/data";
    const cfg = load();
    expect(cfg.dataDir).toBe("/custom/data");
  });

  it("enables debug logging from truthy XALLOR_DEBUG values", () => {
    for (const value of ["1", "true", "yes", "on", "debug", "TRUE"]) {
      cleanEnv();
      process.env.XALLOR_DEBUG = value;
      expect(load().debugLogging).toBe(true);
    }
  });

  it("keeps debug logging disabled by default and for falsey XALLOR_DEBUG values", () => {
    expect(load().debugLogging).toBe(false);
    for (const value of ["", "0", "false", "no", "off", "FALSE"]) {
      cleanEnv();
      process.env.XALLOR_DEBUG = value;
      expect(load().debugLogging).toBe(false);
    }
  });

  it("warns and disables debug logging for invalid XALLOR_DEBUG values", () => {
    process.env.XALLOR_DEBUG = "maybe";
    const { config, warnings } = loadConfig();
    expect(config.debugLogging).toBe(false);
    expect(warnings).toContain("Invalid XALLOR_DEBUG; debug logging disabled.");
  });

  it("CLI dataDir overrides env", () => {
    process.env.XALLOR_DATA_DIR = "/env/data";
    const cfg = loadConfig({ dataDir: "/cli/data" }).config;
    expect(cfg.dataDir).toBe("/cli/data");
  });

  it("ignores legacy XALLOR_MCP_DATA_DIR", () => {
    process.env.XALLOR_MCP_DATA_DIR = "/old/data";
    expect(load().dataDir).toBeUndefined();
  });
});

describe("resolveTools", () => {
  beforeEach(() => {
    cleanEnv();
  });

  afterEach(() => {
    cleanEnv();
  });

  it("returns null sets when tools is undefined", () => {
    const resolved = resolveTools(load());
    expect(resolved.enabledTools).toBeNull();
    expect(resolved.disabledTools).toBeNull();
  });

  it("returns enabledTools set when tools.enabled is present", () => {
    process.env.XALLOR_TOOLS_ENABLED = "list_emails,search_emails";
    const resolved = resolveTools(load());
    expect(resolved.enabledTools?.has("list_emails")).toBe(true);
    expect(resolved.enabledTools?.has("search_emails")).toBe(true);
    expect(resolved.disabledTools).toBeNull();
  });

  it("returns disabledTools set when tools.disabled is present", () => {
    process.env.XALLOR_TOOLS_DISABLED = "send_email";
    const resolved = resolveTools(load());
    expect(resolved.disabledTools?.has("send_email")).toBe(true);
    expect(resolved.enabledTools).toBeNull();
  });
});
