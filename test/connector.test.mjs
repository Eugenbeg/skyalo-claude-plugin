import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const japan = { destination: "Japan", days: 12 };
const plan = { destination: "Japan", requestedDataGb: 3, requestedDurationDays: 15 };
const iphone = { manufacturer: "Apple", model: "iPhone 15", carrierUnlocked: true };
const scenarios = {
  build_travel_connectivity_guide: { stops: [japan], usageProfile: "remote-work", hotspot: true },
  browse_skyalo_destinations: { query: "Japan" },
  search_skyalo_esim_plans: plan,
  compare_skyalo_esim_plans: plan,
  build_multi_stop_skyalo_plan_map: { stops: [japan, { destination: "Thailand", days: 5 }] },
  check_esim_device_compatibility: iphone,
  check_multiple_devices_esim_readiness: {
    devices: [iphone, { manufacturer: "Google", model: "Pixel 8" }],
  },
  build_esim_installation_checklist: { deviceOs: "ios", stage: "purchased-not-installed" },
  troubleshoot_esim_connection: { deviceOs: "ios", issue: "data-not-working" },
};

test("Skyalo Claude connector protocol and travel scenarios", { timeout: 45000 }, async (t) => {
  let endpoint = process.env.SKYALO_TEST_MCP_URL;
  if (!endpoint) {
    const server = spawn(process.execPath, ["dist/server.js"], {
      env: { ...process.env, PORT: "0" },
      stdio: ["ignore", "pipe", "inherit"],
    });
    t.after(() => server.kill());
    const [line] = await once(server.stdout, "data");
    endpoint = line.toString().trim();
    assert.match(endpoint, /^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
    for (const [path, mime] of [["/docs", "text/html"], ["/privacy", "text/html"], ["/icon.png", "image/png"]]) {
      const response = await fetch(new URL(path, endpoint));
      assert.equal(response.status, 200);
      assert.ok(response.headers.get("content-type").startsWith(mime));
    }
  }

  const client = new Client({ name: "skyalo-release-test", version: "1.0.0" });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)));

  const [{ tools }, { prompts }] = await Promise.all([client.listTools(), client.listPrompts()]);
  assert.deepEqual(tools.map(({ name }) => name).sort(), Object.keys(scenarios).sort());
  assert.equal(prompts.length, 10);
  const handoffPrompt = await client.getPrompt({
    name: "continue_on_skyalo",
    arguments: { destination: "Japan", dataGb: "3", durationDays: "15" },
  });
  assert.match(handoffPrompt.messages[0].content.text, /outside Claude/);

  for (const tool of tools) {
    await t.test(tool.name, async () => {
      assert.ok(tool.title, "Tool has a display title");
      assert.equal(tool.annotations.title, tool.title);
      assert.equal(tool.annotations.readOnlyHint, true);
      assert.equal(tool.annotations.destructiveHint, false);
      const result = await client.callTool({ name: tool.name, arguments: scenarios[tool.name] });
      assert.ok(!result.isError, JSON.stringify(result.content));
      assert.ok(result.structuredContent);
      assert.ok(result.content.some(({ type, text }) => type === "text" && text.length));
      if (tool.name === "search_skyalo_esim_plans") {
        assert.ok(result.structuredContent.plans.length > 0);
        assert.ok(result.structuredContent.plans.every((offer) => !("url" in offer)));
      }
      if (tool.name === "check_esim_device_compatibility") {
        assert.equal(result.structuredContent.status, "compatible");
      }
    });
  }

  const handoff = await client.callTool({
    name: "search_skyalo_esim_plans",
    arguments: { ...plan, includePurchaseLink: true },
  });
  assert.ok(!handoff.isError, JSON.stringify(handoff.content));
  const urls = handoff.structuredContent.plans.map(({ url }) => url).filter(Boolean);
  assert.ok(urls.length > 0);
  for (const url of urls) assert.equal(new URL(url).origin, "https://skyalo.com");
});
