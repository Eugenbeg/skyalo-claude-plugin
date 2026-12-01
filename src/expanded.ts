import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

type JsonRecord = Record<string, unknown>;
type PlanType = "any" | "fixed" | "unlimited";

const readOnlyAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
} as const;

function httpsUrl(configured: string | undefined, fallback: string) {
  const url = new URL(configured || fallback);
  if (url.protocol !== "https:") {
    throw new Error("Skyalo backing services must use HTTPS.");
  }
  return url;
}

async function getJson(url: URL) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "SkyaloClaudeConnector/1.4",
    },
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) throw new Error(`Skyalo API returned HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 2_000_000) {
    throw new Error("Skyalo API response exceeded the safety limit.");
  }
  return JSON.parse(text) as JsonRecord;
}

async function fetchPlans(input: {
  destination: string;
  dataGb?: number;
  durationDays?: number;
  planType?: PlanType;
  locale?: string;
  limit?: number;
}) {
  const url = httpsUrl(
    process.env.SKYALO_CATALOG_API_URL,
    "https://skyalo.com/api/agent/esim-plans",
  );
  url.search = new URLSearchParams({
    destination: input.destination,
    planType: input.planType || "any",
    locale: input.locale || "en",
    limit: String(input.limit || 6),
    ...(input.dataGb ? { dataGb: String(input.dataGb) } : {}),
    ...(input.durationDays ? { durationDays: String(input.durationDays) } : {}),
  }).toString();
  return getJson(url);
}

async function fetchDevice(input: { manufacturer?: string; model: string }) {
  const url = httpsUrl(
    process.env.SKYALO_DEVICE_API_URL,
    "https://skyalo.com/api/agent/device-compatibility",
  );
  url.search = new URLSearchParams({
    model: input.model,
    ...(input.manufacturer ? { manufacturer: input.manufacturer } : {}),
  }).toString();
  return getJson(url);
}

function planRecords(result: JsonRecord) {
  return Array.isArray(result.plans)
    ? result.plans.filter(
        (plan): plan is JsonRecord => Boolean(plan && typeof plan === "object"),
      )
    : [];
}

function withoutUrl(plan: JsonRecord) {
  const { url: productUrl, ...safePlan } = plan;
  return safePlan;
}

function withoutRecordUrl(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? withoutUrl(value as JsonRecord)
    : value;
}

function numeric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function rounded(value: number) {
  return Math.round(value * 100) / 100;
}

function toolResultText(summary: string, details: JsonRecord) {
  return `${summary}\n\nResult details:\n${JSON.stringify(details, null, 2)}`;
}

export function registerExpandedToolsAndPrompts(server: McpServer) {
  server.registerPrompt("browse_supported_destinations", {
    title: "Browse Skyalo destinations",
    description: "Browse countries and regions currently present in Skyalo's catalog.",
    argsSchema: {
      query: z.string().trim().min(1).max(80).optional(),
      destinationType: z.enum(["all", "country", "region"]).optional(),
    },
  }, async ({ query, destinationType }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Browse current Skyalo ${destinationType || "country and region"} destinations${query ? ` matching ${query}` : ""}. Use browse_skyalo_destinations and treat starting prices as live catalog data that may change.`,
      },
    }],
  }));

  server.registerPrompt("compare_skyalo_options", {
    title: "Compare Skyalo options",
    description: "Compare current Skyalo plans for one destination without purchase links.",
    argsSchema: {
      destination: z.string().trim().min(1).max(80),
      dataGb: z.string().trim().min(1).max(8).optional(),
      durationDays: z.string().trim().min(1).max(3).optional(),
    },
  }, async ({ destination, dataGb, durationDays }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Compare current first-party Skyalo plans for ${destination}${dataGb ? ` around ${dataGb} GB` : ""}${durationDays ? ` for ${durationDays} days` : ""}. Use compare_skyalo_esim_plans, explain tradeoffs, withhold purchase links, and do not imply a market-wide comparison.`,
      },
    }],
  }));

  server.registerPrompt("plan_multi_stop_skyalo_options", {
    title: "Plan a multi-stop trip",
    description: "Map current Skyalo plan options across several country stops.",
    argsSchema: {
      itinerary: z.string().trim().min(3).max(300),
    },
  }, async ({ itinerary }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Map first-party Skyalo plan options for this itinerary: ${itinerary}. Use build_multi_stop_skyalo_plan_map, keep options separated by country, withhold purchase links, and do not claim that one country plan covers another stop.`,
      },
    }],
  }));

  server.registerPrompt("prepare_esim_installation", {
    title: "Prepare eSIM installation",
    description: "Build a safe installation and activation checklist for a travel eSIM.",
    argsSchema: {
      deviceOs: z.enum(["ios", "android", "other"]),
      stage: z.enum([
        "before-purchase",
        "purchased-not-installed",
        "installed-not-activated",
        "active",
      ]),
    },
  }, async ({ deviceOs, stage }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Create a safe ${deviceOs} travel eSIM installation checklist for the ${stage} stage. Use build_esim_installation_checklist, preserve access to my primary SIM, and warn me not to delete an installed eSIM while troubleshooting.`,
      },
    }],
  }));

  server.registerPrompt("troubleshoot_esim_connection", {
    title: "Troubleshoot eSIM connection",
    description: "Work through a safe ordered checklist for a travel eSIM issue.",
    argsSchema: {
      issue: z.enum([
        "cannot-install",
        "activation-stuck",
        "no-service",
        "data-not-working",
        "hotspot-not-working",
        "unexpected-roaming",
      ]),
      deviceOs: z.enum(["ios", "android", "other"]),
    },
  }, async ({ issue, deviceOs }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Troubleshoot ${issue} on ${deviceOs} for a travel eSIM. Use troubleshoot_esim_connection, give the safest checks first, do not tell me to delete the eSIM, and clearly identify when official support is needed.`,
      },
    }],
  }));

  server.registerPrompt("check_group_device_readiness", {
    title: "Check group device readiness",
    description: "Check two to six distinct exact phone models for a family or travel group.",
    argsSchema: {
      devices: z.string().trim().min(3).max(400),
    },
  }, async ({ devices }) => ({
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: `Check eSIM readiness for these exact phone models: ${devices}. Use check_multiple_devices_esim_readiness, keep unknown separate from incompatible, and remind me to verify regional variants and carrier-unlocked status.`,
      },
    }],
  }));

  server.registerTool("browse_skyalo_destinations", {
    title: "Browse Skyalo destinations",
    description: "Browse countries and regions currently represented in Skyalo's first-party catalog. Use for destination availability or discovery, not for individual plan comparison or purchase links.",
    inputSchema: {
      query: z.string().trim().max(80).optional(),
      destinationType: z.enum(["all", "country", "region"]).default("all"),
      locale: z.string().trim().min(2).max(20).default("en"),
      limit: z.number().int().min(1).max(40).default(20),
    },
    annotations: { title: "Browse Skyalo destinations", ...readOnlyAnnotations, openWorldHint: true },
  }, async (input) => {
    try {
      const url = httpsUrl(
        process.env.SKYALO_DESTINATIONS_API_URL,
        "https://skyalo.com/api/agent/destinations",
      );
      url.search = new URLSearchParams({
        destinationType: input.destinationType,
        locale: input.locale,
        limit: String(input.limit),
        ...(input.query ? { query: input.query } : {}),
      }).toString();
      const result = await getJson(url);
      const structuredContent = {
        ...result,
        scope: "First-party Skyalo catalog availability; starting prices and inventory may change.",
      };
      return {
        structuredContent,
        content: [{ type: "text", text: toolResultText("Current Skyalo destination catalog retrieved.", structuredContent) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{
          type: "text",
          text: `Skyalo destination catalog is temporarily unavailable: ${error instanceof Error ? error.message : "unknown error"}`,
        }],
      };
    }
  });

  server.registerTool("compare_skyalo_esim_plans", {
    title: "Compare Skyalo eSIM plans",
    description: "Compare up to eight current first-party Skyalo plans for one destination by data, validity, price, and requested-fit tradeoffs. It never compares other providers, declares a market-wide best plan, or returns purchase links.",
    inputSchema: {
      destination: z.string().trim().min(1).max(80),
      requestedDataGb: z.number().positive().max(1000).optional(),
      requestedDurationDays: z.number().int().positive().max(365).optional(),
      planType: z.enum(["any", "fixed", "unlimited"]).default("any"),
      locale: z.string().trim().min(2).max(20).default("en"),
      limit: z.number().int().min(2).max(8).default(6),
    },
    annotations: { title: "Compare Skyalo eSIM plans", ...readOnlyAnnotations, openWorldHint: true },
  }, async (input) => {
    try {
      const result = await fetchPlans({
        destination: input.destination,
        dataGb: input.requestedDataGb,
        durationDays: input.requestedDurationDays,
        planType: input.planType,
        locale: input.locale,
        limit: input.limit,
      });
      const comparisons = planRecords(result).map((plan) => {
        const dataGb = numeric(plan.dataGb);
        const durationDays = numeric(plan.durationDays);
        const price = numeric(plan.price);
        const dataShortfallGb = input.requestedDataGb && dataGb !== null
          ? Math.max(0, rounded(input.requestedDataGb - dataGb))
          : 0;
        const durationShortfallDays = input.requestedDurationDays && durationDays !== null
          ? Math.max(0, input.requestedDurationDays - durationDays)
          : 0;
        const fit = !input.requestedDataGb && !input.requestedDurationDays
          ? "unfiltered"
          : dataShortfallGb === 0 && durationShortfallDays === 0
            ? "meets-requested-minimums"
            : dataShortfallGb > 0 && durationShortfallDays > 0
              ? "data-and-duration-shortfall"
              : dataShortfallGb > 0
                ? "data-shortfall"
                : "duration-shortfall";
        return {
          ...withoutUrl(plan),
          fit,
          dataShortfallGb,
          durationShortfallDays,
          pricePerGbUsd:
            plan.dataType === "fixed" && price !== null && dataGb
              ? rounded(price / dataGb)
              : null,
        };
      });
      const structuredContent = {
        status: result.status,
        country: withoutRecordUrl(result.country),
        request: {
          dataGb: input.requestedDataGb || null,
          durationDays: input.requestedDurationDays || null,
          planType: input.planType,
        },
        comparisons,
        comparisonScope: "Skyalo inventory only; ordering indicates closeness to the request, not a universal or market-wide best plan.",
        purchaseFlow: "Purchase links are intentionally omitted. Use search_skyalo_esim_plans only after explicit purchase intent.",
      };
      return {
        structuredContent,
        content: [{ type: "text", text: toolResultText("Current Skyalo options compared without purchase links.", structuredContent) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{
          type: "text",
          text: `Skyalo plan comparison is temporarily unavailable: ${error instanceof Error ? error.message : "unknown error"}`,
        }],
      };
    }
  });

  server.registerTool("build_multi_stop_skyalo_plan_map", {
    title: "Map Skyalo plans for several stops",
    description: "Retrieve a small set of current first-party Skyalo plan options for each country in a multi-stop itinerary. Use for country-by-country planning; it does not claim cross-border coverage, compare other providers, or return purchase links.",
    inputSchema: {
      stops: z.array(z.object({
        destination: z.string().trim().min(1).max(80),
        days: z.number().int().min(1).max(90),
        preferredDataGb: z.number().positive().max(1000).optional(),
      })).min(2).max(6),
      planType: z.enum(["any", "fixed", "unlimited"]).default("any"),
      locale: z.string().trim().min(2).max(20).default("en"),
    },
    annotations: { title: "Map Skyalo plans for several stops", ...readOnlyAnnotations, openWorldHint: true },
  }, async (input) => {
    const stops = await Promise.all(input.stops.map(async (stop) => {
      try {
        const result = await fetchPlans({
          destination: stop.destination,
          dataGb: stop.preferredDataGb,
          durationDays: stop.days,
          planType: input.planType,
          locale: input.locale,
          limit: 3,
        });
        return {
          destination: stop.destination,
          days: stop.days,
          preferredDataGb: stop.preferredDataGb || null,
          status: result.status,
          country: withoutRecordUrl(result.country),
          plans: planRecords(result).map(withoutUrl),
        };
      } catch (error) {
        return {
          destination: stop.destination,
          days: stop.days,
          preferredDataGb: stop.preferredDataGb || null,
          status: "temporarily-unavailable",
          error: error instanceof Error ? error.message : "unknown error",
          plans: [],
        };
      }
    }));
    const structuredContent = {
      status: stops.some((stop) => stop.status === "ok") ? "ok" : "unavailable",
      stops,
      limitations: [
        "Each stop is searched independently in first-party Skyalo inventory.",
        "A country plan must not be assumed to cover another stop.",
        "Purchase links are withheld until explicit purchase intent.",
      ],
    };
    return {
      structuredContent,
      content: [{ type: "text", text: toolResultText(`Skyalo plan options mapped across ${stops.length} stops without purchase links.`, structuredContent) }],
    };
  });

  server.registerTool("build_esim_installation_checklist", {
    title: "Build an eSIM installation checklist",
    description: "Create a device-OS and journey-stage checklist for safely installing and preparing a travel eSIM. It gives general guidance only and does not access an order, activation code, device settings, or user account.",
    inputSchema: {
      deviceOs: z.enum(["ios", "android", "other"]),
      stage: z.enum([
        "before-purchase",
        "purchased-not-installed",
        "installed-not-activated",
        "active",
      ]),
      travelStartsInDays: z.number().int().min(0).max(365).optional(),
      keepPrimarySimActive: z.boolean().default(true),
      needSmsAccess: z.boolean().default(true),
      hotspotPlanned: z.boolean().default(false),
    },
    annotations: { title: "Build an eSIM installation checklist", ...readOnlyAnnotations, openWorldHint: false },
  }, async (input) => {
    const osSteps = input.deviceOs === "ios"
      ? [
          "Open Settings > Cellular or Mobile Data and confirm Add eSIM is available.",
          "After installation, label the travel line and verify which line is selected for cellular data.",
        ]
      : input.deviceOs === "android"
        ? [
            "Open Settings > Network & internet or SIM manager and confirm Add eSIM is available.",
            "After installation, label the travel line and verify the preferred SIM for mobile data.",
          ]
        : [
            "Use the manufacturer's official instructions to locate Add eSIM and mobile-data line controls.",
            "Confirm the exact model, regional variant, and supported eSIM workflow before installation.",
          ];
    const stageSteps = {
      "before-purchase": [
        "Confirm the exact device model supports eSIM and is carrier-unlocked.",
        "Check when the selected plan's validity begins: installation or first network connection.",
      ],
      "purchased-not-installed": [
        "Save the QR code or manual installation details somewhere accessible offline.",
        "Install while reliable private Wi-Fi is available and follow the plan-specific activation timing.",
      ],
      "installed-not-activated": [
        "Keep the profile installed and follow its activation timing; do not delete it to retry.",
        "Before departure, verify that the travel line appears in device settings.",
      ],
      active: [
        "Confirm the travel line is selected for mobile data and test a small data session.",
        "Monitor which SIM is providing data to avoid unintended roaming on the primary line.",
      ],
    }[input.stage];
    const continuity = [
      input.keepPrimarySimActive
        ? "Keep the primary SIM enabled for calls where practical, but disable its data roaming unless intentionally needed."
        : "Before disabling the primary SIM, confirm that calls, recovery codes, and emergency access will remain available.",
      input.needSmsAccess
        ? "Preserve access to the primary number for verification SMS; receiving SMS abroad can depend on the home carrier."
        : "No SMS continuity was requested; still retain account recovery details offline.",
      input.hotspotPlanned
        ? "Verify the selected plan and device allow hotspot use, then test tethering before it becomes critical."
        : "Hotspot use was not requested; enable it only if the plan and device allow it.",
    ];
    const structuredContent = {
      status: "ok",
      deviceOs: input.deviceOs,
      stage: input.stage,
      travelStartsInDays: input.travelStartsInDays ?? null,
      checklist: [...osSteps, ...stageSteps, ...continuity],
      safeguards: [
        "Do not delete an installed eSIM while troubleshooting unless official support confirms it can be reissued.",
        "Never share QR codes, activation codes, or account credentials in Claude.",
        "Use plan-specific instructions when they differ from this general checklist.",
      ],
    };
    return {
      structuredContent,
      content: [{ type: "text", text: toolResultText(`Installation checklist ready for ${input.deviceOs} at the ${input.stage} stage.`, structuredContent) }],
    };
  });

  server.registerTool("troubleshoot_esim_connection", {
    title: "Troubleshoot an eSIM connection",
    description: "Return a safe ordered diagnostic checklist for one travel eSIM installation, activation, service, data, hotspot, or roaming issue. It does not access or change the device, eSIM profile, order, network, or account.",
    inputSchema: {
      issue: z.enum([
        "cannot-install",
        "activation-stuck",
        "no-service",
        "data-not-working",
        "hotspot-not-working",
        "unexpected-roaming",
      ]),
      deviceOs: z.enum(["ios", "android", "other"]),
      atDestination: z.boolean().default(true),
      wifiAvailable: z.boolean().default(true),
      esimInstalled: z.boolean().optional(),
    },
    annotations: { title: "Troubleshoot an eSIM connection", ...readOnlyAnnotations, openWorldHint: false },
  }, async (input) => {
    const issueChecks: Record<typeof input.issue, string[]> = {
      "cannot-install": [
        "Confirm the device is online through reliable Wi-Fi and the exact model supports eSIM.",
        "Confirm the device is carrier-unlocked and that Add eSIM is present in settings.",
        "Check whether the installation code was already used on another device.",
      ],
      "activation-stuck": [
        "Check whether plan activation is expected only after connecting to a supported destination network.",
        "Leave the eSIM installed and allow several minutes after a restart or airplane-mode cycle.",
        "Confirm automatic network selection is enabled unless plan instructions specify a network.",
      ],
      "no-service": [
        "Confirm the travel line is enabled and the device is physically within the intended destination.",
        "Cycle airplane mode once, then restart the device if service does not appear.",
        "Try automatic network selection before any manual network choice in plan instructions.",
      ],
      "data-not-working": [
        "Confirm the travel eSIM is selected for cellular data and its data roaming setting matches plan instructions.",
        "Temporarily disable Wi-Fi to test the cellular path and verify the primary SIM is not selected for data.",
        "Check any plan-provided APN exactly; do not invent or guess an APN value.",
      ],
      "hotspot-not-working": [
        "First confirm ordinary cellular data works on the travel eSIM.",
        "Confirm the plan and device permit tethering and that the travel line remains selected for data.",
        "Restart hotspot after any APN or cellular-data line change.",
      ],
      "unexpected-roaming": [
        "Check which SIM is selected for cellular data and disable data roaming on the primary SIM unless intentionally needed.",
        "Review cellular data usage by line and disable cellular-data switching if it can move data to the primary SIM.",
        "Keep the primary line available for calls or SMS only if that matches the home carrier's roaming terms.",
      ],
    };
    const structuredContent = {
      status: "checklist-ready",
      issue: input.issue,
      context: {
        deviceOs: input.deviceOs,
        atDestination: input.atDestination,
        wifiAvailable: input.wifiAvailable,
        esimInstalled: input.esimInstalled ?? null,
      },
      checks: issueChecks[input.issue],
      safeguards: [
        "Do not delete the eSIM profile while troubleshooting unless official support confirms it can be reissued.",
        "Do not share QR codes, activation codes, account credentials, or payment details.",
      ],
      contactSupportWhen: [
        "The installation code reports already used or invalid.",
        "The correct destination and supported network still show no service after the checklist.",
        "The plan appears active but no data session works after exact APN and line settings are confirmed.",
      ],
      supportUrl: "https://skyalo.com/en/contact",
    };
    return {
      structuredContent,
      content: [{ type: "text", text: toolResultText(`Safe troubleshooting checklist ready for ${input.issue}.`, structuredContent) }],
    };
  });

  server.registerTool("check_multiple_devices_esim_readiness", {
    title: "Check a group of devices for eSIM readiness",
    description: "Use only when the user provides two to six distinct phone models for a family or travel group. Never duplicate or pad a single model; for exactly one phone use check_esim_device_compatibility. Checks Skyalo's manufacturer-sourced catalog. Unknown remains unknown, and regional variants and carrier locks require confirmation.",
    inputSchema: {
      devices: z.array(z.object({
        manufacturer: z.string().trim().min(1).max(40).optional(),
        model: z.string().trim().min(1).max(80),
        region: z.string().trim().min(2).max(80).optional(),
        carrierUnlocked: z.boolean().optional(),
      })).min(2).max(6).superRefine((devices, context) => {
        const distinct = new Set(devices.map((device) => `${device.manufacturer || ""}|${device.model}|${device.region || ""}`.toLowerCase()));
        if (distinct.size !== devices.length) context.addIssue({ code: z.ZodIssueCode.custom, message: "Provide two to six distinct device models; do not duplicate a device." });
      }),
    },
    annotations: { title: "Check a group of devices for eSIM readiness", ...readOnlyAnnotations, openWorldHint: true },
  }, async (input) => {
    const devices = await Promise.all(input.devices.map(async (device, index) => {
      try {
        const result = await fetchDevice(device);
        return {
          index: index + 1,
          requested: device,
          status: result.status,
          device: result.device,
          suggestions: result.suggestions,
          guidance: result.guidance,
        };
      } catch (error) {
        return {
          index: index + 1,
          requested: device,
          status: "temporarily-unavailable",
          error: error instanceof Error ? error.message : "unknown error",
        };
      }
    }));
    const compatible = devices.filter((device) => device.status === "compatible").length;
    const unknown = devices.filter((device) => device.status === "unknown").length;
    const structuredContent = {
      status: devices.some((device) => device.status !== "temporarily-unavailable") ? "ok" : "unavailable",
      summary: {
        checked: devices.length,
        catalogCompatible: compatible,
        unknown,
        carrierUnlockUnconfirmed: input.devices.filter((device) => device.carrierUnlocked !== true).length,
      },
      devices,
      limitations: [
        "Unknown does not mean incompatible.",
        "Confirm each exact regional model number and carrier-unlocked status before purchase.",
      ],
    };
    return {
      structuredContent,
      content: [{ type: "text", text: toolResultText(`Readiness checked for ${devices.length} devices; ${compatible} matched the compatibility catalog.`, structuredContent) }],
    };
  });
}
