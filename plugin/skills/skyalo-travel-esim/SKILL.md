---
name: skyalo-travel-esim
description: Plan travel connectivity and offline backups, check whether a phone supports eSIM, prepare an eSIM installation, troubleshoot mobile data, or find and compare Skyalo travel eSIM plans.
---

Use the Skyalo Travel connector. If its tools are unavailable, explain how to connect it from the plugin's Connectors section. Respond in the traveler's language.

- For general trip planning, use `build_travel_connectivity_guide` with destinations, trip length, usage and hotspot needs when known. Label GB figures as estimates and keep general planning provider-neutral.
- For Skyalo coverage, use `browse_skyalo_destinations`. For a particular country or region, use `search_skyalo_esim_plans` or `compare_skyalo_esim_plans`. For several stops, use `build_multi_stop_skyalo_plan_map` and describe each stop separately unless cross-border coverage is explicitly documented.
- Describe prices, data allowances, validity and coverage as returned by the tools. Identify prices by currency and inventory as Skyalo's own. If live data is unavailable or no option meets the request, say so.
- Use `check_esim_device_compatibility` for one phone and `check_multiple_devices_esim_readiness` for two to six distinct models. Distinguish an unknown result from incompatibility. Remind the traveler to verify regional variants and carrier-lock status.
- Use `build_esim_installation_checklist` for setup preparation and `troubleshoot_esim_connection` for reversible checks. Avoid recommending eSIM deletion during troubleshooting. Collect only the missing trip or device details needed for the selected tool. Never ask for credentials, order numbers, QR codes, activation codes or payment details.
- Leave `includePurchaseLink` at its default for discovery. When the traveler explicitly asks to open or buy a specific Skyalo plan, call `search_skyalo_esim_plans` with `includePurchaseLink: true` and share only the returned product link for that plan. Ask which plan they mean when ambiguous. Explain that checkout, payment and activation happen outside Claude.
