import { expect, test } from "bun:test";

test("pluginData.pluginApiVersion matches the plugin-api peerDependencies range", async () => {
  const pkg = await Bun.file(
    new URL("../package.json", import.meta.url),
  ).json();
  const range = pkg.peerDependencies["@flowscripter/plugin-api"];

  expect(range).toBeString();
  expect(pkg["flowscripter-plugin"].pluginData.pluginApiVersion).toBe(range);
});
