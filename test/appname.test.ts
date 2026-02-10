import { fileURLToPath } from "node:url";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { expect, it, describe, beforeAll, afterAll } from "vitest";
import { normalize } from "pathe";
import { loadConfig } from "../src/index.ts";

const r = (path: string) => normalize(fileURLToPath(new URL(path, import.meta.url)));

describe("APPNAME env var", () => {
  const testDir = r("./test-appname-fixture");
  const testRcPath = r("./test-appname-fixture/.testrc");

  beforeAll(async () => {
    if (!existsSync(testDir)) {
      await mkdir(testDir, { recursive: true });
    }
    await writeFile(testRcPath, "fromRc=true");
  });

  afterAll(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it("uses default rc file name when APPNAME env var is not set", async () => {
    const { config } = await loadConfig({
      name: "test",
      cwd: testDir,
      globalRc: false,
      packageJson: false,
    });

    expect(config).toMatchObject({ fromRc: true });
  });

  it("uses APPNAME env var to override rc file name", async () => {
    const customRcPath = r("./test-appname-fixture/.customrc");
    await writeFile(customRcPath, "customRc=true\nfromRc=false");

    try {
      process.env.TEST_APPNAME = "custom";

      const { config } = await loadConfig({
        name: "test",
        cwd: testDir,
        globalRc: false,
        packageJson: false,
      });

      expect(config).toMatchObject({ customRc: true });
      expect(config).not.toMatchObject({ fromRc: true });
    } finally {
      delete process.env.TEST_APPNAME;
      await rm(customRcPath, { force: true });
    }
  });

  it("respects explicit rcFile option even when APPNAME is set", async () => {
    const explicitRcPath = r("./test-appname-fixture/.explicitrc");
    await writeFile(explicitRcPath, "explicitRc=true");

    try {
      process.env.TEST_APPNAME = "custom";

      const { config } = await loadConfig({
        name: "test",
        cwd: testDir,
        globalRc: false,
        packageJson: false,
        rcFile: ".explicitrc",
      });

      expect(config).toMatchObject({ explicitRc: true });
    } finally {
      delete process.env.TEST_APPNAME;
      await rm(explicitRcPath, { force: true });
    }
  });

  it("works with hyphenated app names", async () => {
    const hyphenRcPath = r("./test-appname-fixture/.my-apprc");
    await writeFile(hyphenRcPath, "hyphenated=true");

    try {
      process.env.MY_APP_APPNAME = "my-app";

      const { config } = await loadConfig({
        name: "my-app",
        cwd: testDir,
        globalRc: false,
        packageJson: false,
      });

      expect(config).toMatchObject({ hyphenated: true });
    } finally {
      delete process.env.MY_APP_APPNAME;
      await rm(hyphenRcPath, { force: true });
    }
  });

  it("does not affect configFile when APPNAME is set", async () => {
    try {
      process.env.TEST_APPNAME = "custom";

      const result = await loadConfig({
        name: "test",
        cwd: testDir,
        globalRc: false,
        packageJson: false,
      });

      expect(result.configFile).toContain("test.config");
      expect(result.configFile).not.toContain("custom");
    } finally {
      delete process.env.TEST_APPNAME;
    }
  });

  it("handles empty APPNAME env var value", async () => {
    try {
      process.env.TEST_APPNAME = "";

      const { config } = await loadConfig({
        name: "test",
        cwd: testDir,
        globalRc: false,
        packageJson: false,
      });

      // Should fall back to default name when APPNAME is empty
      expect(config).toMatchObject({ fromRc: true });
    } finally {
      delete process.env.TEST_APPNAME;
    }
  });
});
