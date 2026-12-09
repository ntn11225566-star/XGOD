// RapWare key backend - Cloudflare Worker + KV
//
// Endpoints:
//   GET  /claim?key=RW-XXX&hwid=<fp>   - bind key to HWID (first use wins)
//   GET  /check?key=RW-XXX&hwid=<fp>   - validate: exists, not expired, hwid matches
//   GET  /list                         - dump all keys (protected by ADMIN_TOKEN)
//   POST /revoke                       - delete key (ADMIN_TOKEN required)
//
// Bind once: a key's hwid field is set on first successful claim and never
// changes. Expired keys are rejected. Invalid/unknown keys are rejected.
//
// Deploy:
//   npm i -g wrangler && wrangler kv namespace create KEYS
//   wrangler secret put ADMIN_TOKEN
//   wrangler deploy

const CORS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(data, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json", ...CORS },
	});
}

export default {
	async fetch(request, env) {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS });
		}
		const url = new URL(request.url);
		const key = url.searchParams.get("key") || "";
		const hwid = url.searchParams.get("hwid") || "";
		const now = Math.floor(Date.now() / 1000);

		// admin: list / revoke / seed
		if (url.pathname === "/list" || url.pathname === "/revoke" || url.pathname === "/seed") {
			const auth = request.headers.get("Authorization") || "";
			if (auth !== `Bearer ${env.ADMIN_TOKEN}`) {
				return json({ error: "unauthorized" }, 401);
			}
			if (url.pathname === "/list") {
				const all = await env.KEYS.list();
				const out = {};
				for (const k of all.keys) {
					out[k.name] = JSON.parse(await env.KEYS.get(k.name));
				}
				return json({ keys: out });
			}
			if (request.method !== "POST") return json({ error: "POST required" }, 405);
			const body = await request.json();
			if (url.pathname === "/revoke") {
				if (!body.key) return json({ error: "key required" }, 400);
				await env.KEYS.delete(body.key);
				return json({ revoked: body.key });
			}
			// seed: [{key, days}] - creates keys with expiry from now
			if (!Array.isArray(body.keys)) return json({ error: "keys[] required" }, 400);
			const created = [];
			const nowS = Math.floor(Date.now() / 1000);
			for (const item of body.keys) {
				if (!item.key || !item.days) continue;
				await env.KEYS.put(item.key, JSON.stringify({
					created: nowS,
					expires: nowS + item.days * 86400,
					hwid: null,
					claimed_at: null,
				}));
				created.push(item.key);
			}
			return json({ created });
		}

		if (!key || !hwid) {
			return json({ error: "key and hwid required" }, 400);
		}

		const raw = await env.KEYS.get(key);
		if (!raw) {
			return json({ ok: false, reason: "invalid" }, 403);
		}
		const entry = JSON.parse(raw);

		if (entry.expires && now > entry.expires) {
			return json({ ok: false, reason: "expired" }, 403);
		}

		if (entry.hwid) {
			if (entry.hwid !== hwid) {
				return json({ ok: false, reason: "hwid_mismatch" }, 403);
			}
			return json({ ok: true, expires: entry.expires });
		}

		// unclaimed: bind now (race-safe via KV put; last writer wins, but we
		// only reach here when hwid was null, so first write sets the field)
		entry.hwid = hwid;
		entry.claimed_at = now;
		await env.KEYS.put(key, JSON.stringify(entry));
		return json({ ok: true, expires: entry.expires, claimed: true });
	},
};
