import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { registerExpandedToolsAndPrompts } from "./expanded.js";

const allowedOrigins = new Set(["https://claude.ai", "https://www.claude.ai", ...(process.env.MCP_ALLOWED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean)]);
const publicUrl = new URL(process.env.SKYALO_MCP_PUBLIC_URL || "http://localhost:8787/mcp");
const publicMcpUrl = publicUrl.toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const connectorIcon = readFileSync(new URL("../public/icon-512.png", import.meta.url));
const tools = ["build_travel_connectivity_guide", "browse_skyalo_destinations", "search_skyalo_esim_plans", "compare_skyalo_esim_plans", "build_multi_stop_skyalo_plan_map", "check_esim_device_compatibility", "check_multiple_devices_esim_readiness", "build_esim_installation_checklist", "troubleshoot_esim_connection"];
const prompts = ["plan_trip_connectivity", "browse_supported_destinations", "find_skyalo_plans", "compare_skyalo_options", "plan_multi_stop_skyalo_options", "check_device_readiness", "check_group_device_readiness", "prepare_esim_installation", "troubleshoot_esim_connection", "continue_on_skyalo"];
const pageStyle = `<style>body{margin:0;background:#f7f9fc;color:#172033;font:16px/1.6 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:860px;margin:auto;padding:48px 24px 72px}h1,h2{line-height:1.2;color:#101828}h1{font-size:2.35rem;margin-bottom:.5rem}h2{margin-top:2.2rem}a{color:#315bea}code{background:#eaf0ff;border-radius:5px;padding:.1rem .35rem;overflow-wrap:anywhere}.lead{font-size:1.15rem;color:#475467}.note{border-left:4px solid #315bea;background:#eef3ff;padding:12px 16px}.muted{color:#667085}li{margin:.45rem 0}</style>`;
const privacyPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Skyalo eSIM Travel Assistant Privacy</title>${pageStyle}</head><body><main><h1>Skyalo eSIM Travel Assistant Privacy</h1><p class="lead">This notice applies specifically to the Skyalo eSIM Travel Assistant MCP endpoint at <code>${publicMcpUrl}</code>.</p><h2>Data the connector receives</h2><p>The connector receives only the tool fields needed to answer a request: destinations and optional itinerary or plan filters; exact device models and optional readiness details; or non-identifying installation and troubleshooting context. It reads current first-party Skyalo catalog and device-compatibility data over HTTPS. General travel estimates, checklists, and troubleshooting steps are computed by the connector.</p><h2>Data the connector does not request</h2><p>The connector does not ask for names, email addresses, phone numbers, payment details, account or order identifiers, passport data, precise location, Claude chat history, Claude memory, uploaded files, QR codes, activation codes, or authentication credentials. Do not enter those values in a connector request.</p><h2>Retention, sharing and infrastructure</h2><p>The connector does not create a user profile and does not persist tool inputs or tool outputs. It does not sell tool data or share it with advertising or data-broker services. Requests use Skyalo's first-party APIs and ordinary hosting infrastructure. Standard infrastructure logs may temporarily retain technical metadata such as timestamp, route, response status, and network security information for abuse prevention, reliability, and incident investigation.</p><h2>External checkout</h2><p>Purchases, payments, account access, and activation occur only on Skyalo's website after a user independently opens a Skyalo link. Claude does not transmit payment details to Skyalo through this connector.</p><h2>Contact</h2><p>Questions and privacy requests: <a href="https://skyalo.com/en/contact">skyalo.com/en/contact</a>. Skyalo's general <a href="https://skyalo.com/en/privacy">privacy policy</a> also applies to the website and checkout.</p><p class="muted">Last updated: December 1, 2026.</p></main></body></html>`;
const docsPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Skyalo eSIM Travel Assistant Documentation</title>${pageStyle}</head><body><main><h1>Skyalo eSIM Travel Assistant</h1><p class="lead">A read-only Claude connector for travel data planning, destination discovery, exact-device eSIM readiness, installation guidance, troubleshooting, and current first-party Skyalo plan information.</p><p class="note"><strong>No account or API key is required.</strong> The connector cannot access a device, order, activation code, payment method, or Skyalo account.</p><h2>Connect to Claude</h2><ol><li>In Claude, open <strong>Settings → Connectors</strong>.</li><li>Choose <strong>Add custom connector</strong>.</li><li>Enter <code>${publicMcpUrl}</code> and complete the connection. Authentication is <strong>None</strong>.</li><li>Start a new conversation, enable Skyalo eSIM Travel Assistant if Claude asks, and try one of the examples below.</li></ol><p>After Directory publication, you can instead open the Skyalo listing and choose <strong>Connect</strong>. The production MCP URL is the same for every user.</p><h2>Quick-start examples</h2><ol><li>Build a connectivity and offline-readiness guide for 12 days in Japan while I work remotely and use hotspot.</li><li>Which countries and regions are currently available in Skyalo's catalog?</li><li>Find Skyalo eSIM plans for Japan for a 12-day trip with at least 3 GB.</li><li>Compare Skyalo plans for Japan around 5 GB and 15 days.</li><li>Map Skyalo options for 5 days in Japan, 4 days in South Korea, and 3 days in Thailand.</li><li>Is an unlocked Apple iPhone 15 ready for eSIM travel use?</li><li>Prepare an iPhone eSIM installation checklist for a plan I bought but have not installed.</li><li>My travel eSIM is installed but mobile data does not work. Help me troubleshoot safely.</li></ol><h2>Planning and destinations</h2><ul><li><strong>build_travel_connectivity_guide</strong>: provider-neutral data estimate and offline-readiness checklist.</li><li><strong>browse_skyalo_destinations</strong>: countries and regions currently represented in Skyalo's catalog.</li><li><strong>build_multi_stop_skyalo_plan_map</strong>: small country-by-country option sets for up to six stops, without purchase links or cross-border coverage assumptions.</li></ul><h2>Skyalo eSIM plan discovery</h2><ul><li><strong>search_skyalo_esim_plans</strong>: current first-party Skyalo inventory. Product links are included only after explicit user purchase intent.</li><li><strong>compare_skyalo_esim_plans</strong>: data, validity, price, and requested-fit tradeoffs within Skyalo inventory only; never a market-wide comparison.</li></ul><h2>Devices and setup</h2><ul><li><strong>check_esim_device_compatibility</strong>: use for exactly one phone model; returns manufacturer-sourced guidance and never labels an unknown result incompatible.</li><li><strong>check_multiple_devices_esim_readiness</strong>: use only for two to six distinct phone models in a family or group.</li><li><strong>build_esim_installation_checklist</strong>: general OS- and stage-aware preparation guidance without device or order access.</li><li><strong>troubleshoot_esim_connection</strong>: safe ordered checks without changing a device, profile, network, or account.</li></ul><h2>Purchase boundary</h2><p>Plan discovery, comparisons, multi-stop mapping, device checks, installation guidance, and troubleshooting do not return purchase links. Only plan search can return a Skyalo product URL, and only after the traveller explicitly asks to open or buy a plan. Checkout, payment, activation, account management, and top-ups happen on Skyalo's website outside Claude.</p><h2>Troubleshooting the connector</h2><ul><li>If live inventory or compatibility data is temporarily unavailable, retry later; the connector does not invent results.</li><li>If a model is unknown, provide the exact commercial model and region. Confirm the regional hardware variant and carrier-unlocked status independently.</li><li>If Claude cannot reach the connector, remove and add the production URL again, then start a new conversation.</li><li>For plan-specific installation or activation, follow the instructions supplied with the plan. General connector guidance does not replace them.</li></ul><h2>Privacy and support</h2><p>See the connector-specific <a href="./privacy">privacy notice</a>. For help, contact <a href="https://skyalo.com/en/contact">Skyalo support</a>.</p><p class="muted">Connector version 1.4.5 · Streamable HTTP · 9 read-only tools · 10 guided prompts</p></main></body></html>`;
const api = (configured: string | undefined, fallback: string) => {
  const url = new URL(configured || fallback);
  if (url.protocol !== "https:") throw new Error("Skyalo backing services must use HTTPS.");
  return url;
};
async function getJson(url: URL) {
  const response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "SkyaloClaudeConnector/1.1" }, signal: AbortSignal.timeout(6_000) });
  if (!response.ok) throw new Error(`Skyalo API returned HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error("Skyalo API response exceeded the safety limit.");
  return JSON.parse(text) as Record<string, unknown>;
}
function estimateData(days: number, travelers: number, usage: "light" | "balanced" | "heavy" | "remote-work", hotspot: boolean) {
  const daily = { light: 0.25, balanced: 0.75, heavy: 1.5, "remote-work": 2.25 }[usage];
  return Math.round(days * travelers * daily * (hotspot ? 1.2 : 1) * 10) / 10;
}
function toolResultText(summary: string, details: Record<string, unknown>) {
  return `${summary}\n\nResult details:\n${JSON.stringify(details, null, 2)}`;
}
function mcp() {
  const server = new McpServer({ name: "skyalo-esim-travel-assistant", version: "1.4.5" }, { instructions: "Skyalo eSIM Travel Assistant is a read-only travel utility. Use the narrowest matching tool: provider-neutral route planning, Skyalo destination browsing, first-party plan search or comparison, multi-stop mapping, exactly-one-device readiness, two-to-six-distinct-device group readiness, installation preparation, or safe troubleshooting. Never use or pad the group-readiness tool for a single phone. Skyalo catalog results are first-party inventory, never a market-wide comparison or guaranteed coverage. Only request a product link when the user explicitly asks to open or buy a selected Skyalo plan. Purchase, payment, activation, account management, and top-ups happen on Skyalo's website outside Claude. Never collect payment details, credentials, order identifiers, QR codes, or activation codes, and never claim device, account, or checkout access." });
  server.registerPrompt("plan_trip_connectivity", {
    title: "Plan trip connectivity",
    description: "Estimate travel data and build a provider-neutral readiness checklist.",
    argsSchema: { destination: z.string().trim().min(1).max(80), days: z.string().trim().min(1).max(3), usage: z.string().trim().min(1).max(40).optional() },
  }, async ({ destination, days, usage }) => ({ messages: [{ role: "user", content: { type: "text", text: `Build a provider-neutral connectivity and offline-readiness guide for ${days} days in ${destination}${usage ? ` with ${usage} usage` : ""}. State that the data figure is a planning estimate and use build_travel_connectivity_guide.` } }] }));
  server.registerPrompt("check_device_readiness", {
    title: "Check device readiness",
    description: "Check exactly one phone model for eSIM travel readiness and caveats.",
    argsSchema: { model: z.string().trim().min(1).max(80), region: z.string().trim().min(2).max(80).optional() },
  }, async ({ model, region }) => ({ messages: [{ role: "user", content: { type: "text", text: `Check whether ${model}${region ? ` (${region} variant)` : ""} is ready for eSIM travel use. Use check_esim_device_compatibility and remind me to confirm the exact regional model and carrier-unlocked status.` } }] }));
  server.registerPrompt("find_skyalo_plans", {
    title: "Find Skyalo plans",
    description: "Find current first-party Skyalo plans for a destination.",
    argsSchema: { destination: z.string().trim().min(1).max(80), dataGb: z.string().trim().min(1).max(8).optional(), durationDays: z.string().trim().min(1).max(3).optional() },
  }, async ({ destination, dataGb, durationDays }) => ({ messages: [{ role: "user", content: { type: "text", text: `Find current first-party Skyalo eSIM plans for ${destination}${durationDays ? ` for about ${durationDays} days` : ""}${dataGb ? ` with at least ${dataGb} GB` : ""}. Use search_skyalo_esim_plans without a purchase link and do not describe the results as a market-wide comparison.` } }] }));
  server.registerPrompt("continue_on_skyalo", {
    title: "Continue on Skyalo",
    description: "Request a Skyalo product link after explicit purchase intent.",
    argsSchema: { destination: z.string().trim().min(1).max(80), dataGb: z.string().trim().min(1).max(8), durationDays: z.string().trim().min(1).max(3) },
  }, async ({ destination, dataGb, durationDays }) => ({ messages: [{ role: "user", content: { type: "text", text: `I explicitly want to continue to Skyalo for the ${dataGb} GB / ${durationDays}-day ${destination} plan. Use search_skyalo_esim_plans with the purchase link enabled, and make clear that checkout, payment, and activation happen on Skyalo's website outside Claude.` } }] }));
  registerExpandedToolsAndPrompts(server);
  server.registerTool("search_skyalo_esim_plans", {
    title: "Find Skyalo eSIM plans",
    description: "Search current first-party Skyalo eSIM plans for one country. Returns data, validity and USD price. Set includePurchaseLink only when the user explicitly asks to open or buy a selected Skyalo plan; payment always happens outside Claude on Skyalo.",
    inputSchema: { destination: z.string().trim().min(1).max(80), requestedDataGb: z.number().positive().max(1000).optional(), requestedDurationDays: z.number().int().positive().max(365).optional(), planType: z.enum(["any", "fixed", "unlimited"]).default("any"), locale: z.string().trim().min(2).max(20).default("en"), includePurchaseLink: z.boolean().default(false).describe("Set true only after the user explicitly asks to open or buy a Skyalo plan.") },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true, idempotentHint: true },
  }, async (input) => {
    try {
      const url = api(process.env.SKYALO_CATALOG_API_URL, "https://skyalo.com/api/agent/esim-plans");
      url.search = new URLSearchParams({ destination: input.destination, destinationType: "auto", planType: input.planType, locale: input.locale, currency: "USD", limit: "6", ...(input.requestedDataGb ? { dataGb: String(input.requestedDataGb) } : {}), ...(input.requestedDurationDays ? { durationDays: String(input.requestedDurationDays) } : {}) }).toString();
      const result = await getJson(url);
      const plans = Array.isArray(result.plans) ? result.plans.map((plan) => {
        if (!plan || typeof plan !== "object" || input.includePurchaseLink) return plan;
        const { url: productUrl, ...planWithoutUrl } = plan as Record<string, unknown>;
        return planWithoutUrl;
      }) : result.plans;
      const country = !input.includePurchaseLink && result.country && typeof result.country === "object" && !Array.isArray(result.country)
        ? (({ url: countryUrl, ...countryWithoutUrl }) => countryWithoutUrl)(result.country as Record<string, unknown>)
        : result.country;
      const structuredContent = { ...result, country, plans, purchaseFlow: input.includePurchaseLink ? "The user may independently open a returned Skyalo product URL to continue purchase outside Claude." : "Purchase links are withheld until the user explicitly asks to open or buy a plan." };
      return { structuredContent, content: [{ type: "text", text: toolResultText(input.includePurchaseLink ? "Current Skyalo plans retrieved with user-requested links to continue on Skyalo." : "Current Skyalo plans retrieved. This is first-party Skyalo inventory, not a market-wide comparison.", structuredContent) }] };
    } catch (error) { return { isError: true, content: [{ type: "text", text: `Skyalo plan inventory is temporarily unavailable: ${error instanceof Error ? error.message : "unknown error"}` }] }; }
  });
  server.registerTool("check_esim_device_compatibility", {
    title: "Check one device for eSIM compatibility",
    description: "Use for exactly one phone model. Check it against Skyalo's manufacturer-sourced compatibility catalog. Never use the group-readiness tool for one phone. Unknown never means incompatible; regional variants and carrier locks require confirmation.",
    inputSchema: { manufacturer: z.string().trim().min(1).max(40).optional(), model: z.string().trim().min(1).max(80), region: z.string().trim().min(2).max(80).optional(), carrierUnlocked: z.boolean().optional() },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true, idempotentHint: true },
  }, async (input) => {
    try { const url = api(process.env.SKYALO_DEVICE_API_URL, "https://skyalo.com/api/agent/device-compatibility"); url.search = new URLSearchParams({ model: input.model, ...(input.manufacturer ? { manufacturer: input.manufacturer } : {}) }).toString(); const result = await getJson(url); const structuredContent = { ...result, region: input.region || null, carrierUnlocked: input.carrierUnlocked ?? null }; return { structuredContent, content: [{ type: "text", text: toolResultText("Compatibility lookup complete. Confirm the exact regional model and unlocked status before travel.", structuredContent) }] }; }
    catch (error) { return { isError: true, content: [{ type: "text", text: `Device catalog is temporarily unavailable: ${error instanceof Error ? error.message : "unknown error"}` }] }; }
  });
  server.registerTool("build_travel_connectivity_guide", {
    title: "Build a travel connectivity guide",
    description: "Create a provider-neutral travel data estimate, device-preparation checklist, and connection fallback plan. It does not search, promote, recommend, price, or link to commercial connectivity products.",
    inputSchema: { stops: z.array(z.object({ destination: z.string().trim().min(1).max(80), days: z.number().int().min(1).max(90) })).min(1).max(8), travelers: z.number().int().min(1).max(12).default(1), usageProfile: z.enum(["light", "balanced", "heavy", "remote-work"]).default("balanced"), hotspot: z.boolean().default(false), deviceReadiness: z.enum(["confirmed", "unsure", "not-supported"]).default("unsure") },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true },
  }, async ({ stops, travelers, usageProfile, hotspot, deviceReadiness }) => {
    const route = stops.map((stop) => ({ ...stop, estimatedDataGb: estimateData(stop.days, travelers, usageProfile, hotspot) }));
    const totalEstimatedDataGb = Math.round(route.reduce((total, stop) => total + stop.estimatedDataGb, 0) * 10) / 10;
    return { structuredContent: { status: "ok", summary: { totalDays: stops.reduce((total, stop) => total + stop.days, 0), totalEstimatedDataGb, travelers, usageProfile, hotspot, deviceReadiness }, stops: route, readinessChecklist: ["Confirm every device is carrier-unlocked and supports eSIM.", "Install while reliable Wi-Fi is available and follow activation timing.", "Save offline maps, tickets, addresses, and emergency contacts.", "Keep recovery instructions and an independent backup connection for critical work."], limitations: ["This is a planning estimate, not measured usage or guaranteed coverage.", "The guide is provider-neutral and does not recommend commercial products."] }, content: [{ type: "text", text: `Travel connectivity guide ready: plan roughly ${totalEstimatedDataGb} GB across the route.` }] };
  });
  return server;
}
function cors(origin: string | undefined, response: ServerResponse) { response.setHeader("Access-Control-Allow-Origin", origin || "*"); response.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS"); response.setHeader("Access-Control-Allow-Headers", "content-type, authorization, mcp-protocol-version, mcp-session-id, last-event-id"); response.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id"); response.setHeader("Vary", "Origin"); }
const httpServer = createServer(async (request: IncomingMessage, response: ServerResponse) => {
  const origin = request.headers.origin; if (origin && !allowedOrigins.has(origin)) return void response.writeHead(403).end("Origin not allowed");
  const url = new URL(request.url || "/", "http://localhost");
  if (request.method === "OPTIONS" && url.pathname === "/mcp") { cors(origin, response); return void response.writeHead(204).end(); }
  if (request.method === "GET" && url.pathname === "/privacy") return void response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" }).end(privacyPage);
  if (request.method === "GET" && url.pathname === "/docs") return void response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" }).end(docsPage);
  if (request.method && ["GET", "HEAD"].includes(request.method) && ["/icon.png", "/connector-icon.png", "/directory-icon.png"].includes(url.pathname)) return void response.writeHead(200, { "Content-Type": "image/png", "Content-Length": connectorIcon.byteLength, "Cache-Control": "public, max-age=604800, immutable", "X-Content-Type-Options": "nosniff" }).end(request.method === "HEAD" ? undefined : connectorIcon);
  if (request.method === "GET" && ["/", "/healthz"].includes(url.pathname)) return void response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify({ name: "Skyalo eSIM Travel Assistant", version: "1.4.5", mcp: "/mcp", tools, prompts, checkout: "external-skyalo-only", status: "ok" }));
  if (url.pathname !== "/mcp" || !request.method || !["POST", "GET", "DELETE"].includes(request.method)) return void response.writeHead(404).end("Not found");
  if (Number(request.headers["content-length"] || 0) > 1_000_000) return void response.writeHead(413).end("Request too large");
  cors(origin, response); const server = mcp(); const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true }); response.on("close", () => { void transport.close(); void server.close(); });
  try { await server.connect(transport); await transport.handleRequest(request, response); } catch { if (!response.headersSent) response.writeHead(500).end("Internal server error"); }
});
httpServer.listen(Number(process.env.PORT || 8787), () => {
  const address = httpServer.address();
  if (address && typeof address !== "string") {
    console.log(`http://127.0.0.1:${address.port}/mcp`);
  }
});
