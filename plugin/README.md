# Skyalo eSIM

Estimate how much mobile data you might need abroad, check if your phone supports an eSIM, and prepare for installation before departure. The Skyalo connector also shows current plan prices, data allowances, and validity for your itinerary. Plan comparisons cover Skyalo's own catalog.

Connect **Skyalo Travel** from the plugin's Connectors section. No Skyalo account or API key is required. Try one of these requests:

- “Plan connectivity for 12 days in Japan while I work remotely and use a hotspot.”
- “Can I use an eSIM on an unlocked Apple iPhone 15? What should I confirm about my specific phone?”
- “Compare Skyalo eSIM plans for Japan around 5 GB and 15 days.”
- “My eSIM is installed, but mobile data does not work. Help me check the settings.”

The connector shares a product link after you ask to open or buy a selected plan. Checkout and payment take place on Skyalo.

## Data sent to Skyalo

The skill uses one declared remote connector, the [Skyalo-operated MCP service](https://skyalo-esim-claude-d82f3c-49-13-26-60.sslip.io/mcp) on its Dokploy deployment hostname. It sends only the fields needed for the selected tool, such as destination and trip length, plan preferences, phone model and region, or setup stage and issue type. General planning and setup guidance are computed by the MCP service. Live plan and device lookups use Skyalo's public first-party APIs at `skyalo.com`.

Claude chat text, conversation history, saved memory, files, documents, credentials, activation codes, and payment details are outside the connector's data flow. The service does not retain tool inputs or results. A product link is returned only on request, and the traveler chooses whether to open it.

[Documentation](https://skyalo-esim-claude-d82f3c-49-13-26-60.sslip.io/docs) · [Privacy notice](https://skyalo-esim-claude-d82f3c-49-13-26-60.sslip.io/privacy) · [Support](https://skyalo.com/en/contact)
