# RapWare Key Backend

Cloudflare Worker + KV. Free tier: 100k req/day.

## One-time setup

1. Install wrangler: `npm i -g wrangler`
2. Login: `wrangler login`
3. Create KV namespace: `wrangler kv namespace create KEYS`
   - Copy the `id` it prints, paste into `wrangler.toml` under `[[kv_namespaces]]`
4. Set admin token: `wrangler secret put ADMIN_TOKEN` (enter a random string)
5. Deploy: `wrangler deploy`
6. Copy the printed URL, e.g. `https://rapware-keys.yoursub.workers.dev`
7. Edit `src/assets/keycheck.lua`: replace `REPLACE_WORKER_SUBDOMAIN` with your subdomain
8. Rebuild bundle: `python build.py && python tools/obfuscate.py`

## Generate keys

```
python tools/keygen.py --days 7            # 1 key, 7 days
python tools/keygen.py --days 30 --count 5 # 5 keys, 30 days
python tools/keygen.py --list              # see all keys + status
python tools/keygen.py --revoke RW-XXXX    # kill a key
```

First run asks for worker URL + admin token, saved to `backend/config.json`.

## How it works

- User runs `loadstring(...)()` with `getgenv().RapWareKey = "RW-..."`
- Hub fingerprints HWID (`gethwid()`), calls `/check`
- Backend: key exists? not expired? hwid matches?
- First use = claim (hwid gets written server-side, permanent)
- Wrong/expired/unknown key = hub refuses to load entirely
- Subsequent runs: key is read from `workspace/RapWare/key.dat`

## Distribution via ads

Key dari keygen taruh di Linkvertise/Lootlabs — user complete ad, dapet key.
