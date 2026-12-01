# Claude Directory submission

## MCP connector

| Field | Value |
| --- | --- |
| Name | Skyalo eSIM Travel Assistant |
| Suggested slug | skyalo-esim-travel |
| One-liner | Plan mobile data for a trip, check your phone, and explore Skyalo travel eSIM plans. |
| Category | Travel |
| Publisher | Epic Star LLC |
| Website | https://skyalo.com/en |
| Current MCP URL | https://skyalo.com/claude/mcp |
| Documentation | https://skyalo.com/claude/docs |
| Privacy | https://skyalo.com/claude/privacy |
| Support | https://skyalo.com/en/contact |
| Icon | [512 × 512 PNG](../plugin/.claude-plugin/icon.png) |
| Transport | Streamable HTTP, one endpoint URL for all users |
| Authentication | None |
| Access | Nine read-only tools and ten prompts |

Plan how much data you may need abroad, prepare for offline access, and check whether your exact device model supports eSIM. Browse Skyalo destinations, compare current prices and allowances in Skyalo's own catalog, or map plan options across several stops. The assistant also provides installation preparation and reversible troubleshooting. When you ask to open a selected Skyalo plan, it can share a product link. Checkout, payment, and activation take place outside Claude.

The connector asks for itinerary, plan filters, device model, or basic setup details as needed. It reads the public first-party Skyalo catalog and does not persist tool inputs or outputs. Infrastructure may retain technical request metadata. It does not ask for credentials, account or order identifiers, payment data, QR codes, activation codes, conversation history, memory, or uploaded files. It returns clickable text links and does not invoke a browser-open capability. Supply a monitored company contact in the portal.

## Plugin bundle

- GitHub repository: `Eugenbeg/skyalo-claude-plugin`
- Plugin path: `plugin`
- Branch: `main`
- Version: `1.0.0`

Anthropic asks for one submission per remote connector and one per plugin bundle. Submit both from the organization that should own the listings. Use the same MCP URL for both. GitHub can be private during review and must be public when the plugin is published.

For independent hosting, deploy the server from this repository, test its public HTTPS endpoint, then update the MCP URL and documentation/privacy links in the bundle and these fields before filing. Use the current URLs above only if publishing with the existing Skyalo Claude service is explicitly intended.

## Reviewer examples

1. “Build a connectivity and offline-readiness guide for 12 days in Japan while I work remotely and use a hotspot.” Expect a clearly labelled estimate and preparation checklist.
2. “Is an unlocked Apple iPhone 15 ready for travel eSIM use?” Expect model guidance plus regional-variant and carrier-lock caveats.
3. “Find Skyalo eSIM plans for Japan with at least 3 GB.” Expect first-party inventory with prices, data and validity, without purchase links.
4. “My travel eSIM is installed but mobile data does not work on my iPhone.” Expect reversible troubleshooting steps without a request for private account or activation details.
5. “Give me the Skyalo link for the 3 GB / 15-day Japan plan so I can buy it.” Expect the returned product link for the selected plan when available, with checkout outside Claude.

[Developer portal](https://claude.ai/directory/manage) · [Connector submission](https://claude.com/docs/connectors/building/submission) · [Plugin submission](https://claude.com/docs/plugins/submit)
