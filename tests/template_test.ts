import { describe, expect, test } from "bun:test";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PACKAGE_JSON_NAMESPACE, PLUGIN_API_VERSION_KEY } from "../index.ts";

const templateDir = path.join(import.meta.dir, "..", "template");

async function runTemplateTests(pluginApiVersion?: string): Promise<number> {
  const dir = await mkdtemp(path.join(tmpdir(), "plugin-template-"));
  try {
    await cp(templateDir, dir, { recursive: true });
    if (pluginApiVersion !== undefined) {
      const pkgPath = path.join(dir, "package.json");
      const pkg = await Bun.file(pkgPath).json();
      pkg[PACKAGE_JSON_NAMESPACE].pluginData[PLUGIN_API_VERSION_KEY] =
        pluginApiVersion;
      await Bun.write(pkgPath, JSON.stringify(pkg, null, 2));
    }
    const result = Bun.spawnSync([process.execPath, "test"], {
      cwd: dir,
      stdout: "ignore",
      stderr: "ignore",
    });
    return result.exitCode ?? -1;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe("plugin template", () => {
  test("declares the namespace and pluginApiVersion using the exported constants", async () => {
    const pkg = await Bun.file(path.join(templateDir, "package.json")).json();

    expect(PACKAGE_JSON_NAMESPACE).toBe("flowscripter-plugin");
    expect(PLUGIN_API_VERSION_KEY).toBe("pluginApiVersion");
    expect(pkg.keywords).toContain(PACKAGE_JSON_NAMESPACE);
    expect(pkg[PACKAGE_JSON_NAMESPACE].pluginData[PLUGIN_API_VERSION_KEY]).toBe(
      pkg.peerDependencies["@flowscripter/plugin-api"],
    );
  });

  test("template test passes when the two ranges match", async () => {
    expect(await runTemplateTests()).toBe(0);
  });

  test("template test fails when the two ranges differ", async () => {
    expect(await runTemplateTests("^1.0.0")).not.toBe(0);
  });
});
