# Skyalo for Claude

Skyalo eSIM is a Claude plugin with one travel skill and a read-only MCP connector. This repository holds the installable bundle, a separately deployable Node.js MCP server, and the directory submission details.

- [Claude plugin bundle](plugin/) contains the manifest, skill, icon, and remote connector reference.
- [Submission details](submit/README.md) lists the catalog fields, test scenarios, and release steps.

## Run the MCP server

Use Node.js 22 or newer.

```sh
npm ci
npm run build
npm start
```

The server exposes Streamable HTTP at `http://localhost:8787/mcp`, documentation at `/docs`, privacy at `/privacy`, the listing icon at `/icon.png`, and a health check at `/healthz`. It calls the existing public Skyalo destination, plan, and device APIs over HTTPS.

For separate hosting, build the included Dockerfile and deploy the container to a public HTTPS service. Set `SKYALO_MCP_PUBLIC_URL` to that service's full HTTPS MCP URL. The default container port is 8787 and the host can set `PORT`. The MCP server has no database or API keys. Update the bundle's `.mcp.json`, website links and submission fields together after the new deployment passes the same tests.

The bundle points to `https://skyalo.com/claude/`, on Skyalo's own domain. The standalone Skyalo eSIM service runs in its own Dokploy project, and the skyalo.com web server forwards the `/claude/` path to it with the prefix removed, so `/claude/mcp` reaches the service's `/mcp`. Set `SKYALO_MCP_PUBLIC_URL=https://skyalo.com/claude/mcp` on the service. For example, in nginx:

```nginx
location /claude/ {
    proxy_pass http://49.13.26.60:8787/;   # trailing slash strips /claude
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_buffering off;                   # Streamable HTTP responses
    proxy_read_timeout 300s;
}
```

The existing Skyalo APIs supply the public catalog and device data.

## Verify

```sh
npm test
SKYALO_TEST_MCP_URL=https://skyalo.com/claude/mcp node --test test/connector.test.mjs
claude plugin validate ./plugin
```

The tests use live public catalog data. They check MCP discovery, every tool, the external handoff, and local documentation endpoints. Use a current version of Claude Code for manifest validation. To load the bundle in a Claude Code session, run `claude --plugin-dir ./plugin`. Portal validation and installation in Claude chat are separate release checks.
