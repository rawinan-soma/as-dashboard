# PROTOTYPE, throwaway: password login with setup links

Answers ticket #15 (wayfinder): does the login design decided in #10 work on SvelteKit behind Cloudflare Tunnel?
Fake data only. `/debug/*` routes and the fake clock exist only to test; never ship them.

```sh
pnpm install && pnpm db && pnpm build
pnpm start &                      # app on 127.0.0.1:3000
pnpm check                        # local run (simulates Cloudflare headers)
pnpm tunnel                       # quick tunnel; copy the https://*.trycloudflare.com URL
BASE=https://<url> pnpm check     # same checks through the tunnel
docker compose down -v            # wipe
```

Result: 27/27 local, 28/28 through a quick tunnel (2026-12-08).
