import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { homedir } from "node:os";
import path from "node:path";

import { KEY_LEN, parseEnvKey, resolveDataDir, resolveKey } from "./crypto.js";

const MANAGED_KEYS = [
  "XALLOR_DATA_DIR",
  "XALLOR_KEY",
  "XALLOR_MCP_DATA_DIR",
  "XALLOR_MCP_KEY",
  "XDG_DATA_HOME",
];

function cleanEnv() {
  for (const key of MANAGED_KEYS) delete process.env[key];
}

describe("storage config resolution", () => {
  beforeEach(cleanEnv);
  afterEach(cleanEnv);

  it("uses explicit dataDir exactly as passed", () => {
    expect(resolveDataDir("relative/data")).toBe("relative/data");
    expect(resolveDataDir("~/xallor-email")).toBe("~/xallor-email");
  });

  it("uses XALLOR_DATA_DIR when explicit dataDir is absent", () => {
    process.env.XALLOR_DATA_DIR = "/env/data";
    expect(resolveDataDir()).toBe("/env/data");
  });

  it("ignores legacy XALLOR_MCP_DATA_DIR", () => {
    process.env.XALLOR_MCP_DATA_DIR = "/old/data";
    expect(resolveDataDir()).toBe(path.join(homedir(), ".local", "share", "xallor-email-mcp"));
  });

  it("defaults to XDG data home when available", () => {
    process.env.XDG_DATA_HOME = "/xdg/data";
    expect(resolveDataDir()).toBe("/xdg/data/xallor-email-mcp");
  });
});

describe("key parsing", () => {
  beforeEach(cleanEnv);
  afterEach(cleanEnv);

  it("accepts 32-byte hex keys", () => {
    const key = parseEnvKey("a".repeat(64));
    expect(key).toHaveLength(KEY_LEN);
  });

  it("accepts 32-byte base64 keys", () => {
    const raw = Buffer.alloc(KEY_LEN, 7);
    const key = parseEnvKey(raw.toString("base64"));
    expect(key?.equals(raw)).toBe(true);
  });

  it("derives passphrases to 32 bytes", () => {
    const key = parseEnvKey("not-a-32-byte-key");
    expect(key).toHaveLength(KEY_LEN);
  });

  it("resolveKey uses XALLOR_KEY", async () => {
    const raw = Buffer.alloc(KEY_LEN, 9);
    process.env.XALLOR_KEY = raw.toString("base64");
    const key = await resolveKey("/unused");
    expect(key.equals(raw)).toBe(true);
  });
});
