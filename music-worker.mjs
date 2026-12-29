import { mainland, international } from "./music-sites.mjs";

const METING_BASE = "https://api.injahow.cn/meting/";
const GD_API_BASE = "https://music-api.gdstudio.xyz/api.php";
const AUDIUS_HOSTS = [
	"https://api.audius.co/v1",
	"https://discoveryprovider.audius.co/v1",
	"https://discoveryprovider2.audius.co/v1",
	"https://discoveryprovider3.audius.co/v1",
];

const FLAKY_ART_HOSTS = [
	"audiusindex.org",
	"open-audio-validator.com",
	"zeogrid.com",
];

const UA =
	"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const ALLOWED_PIC_HOSTS = [
	".music.126.net",
	"api.injahow.cn",
	"cdn-images.dzcdn.net",
	".audius.co",
	".audius.org",
	".mzstatic.com",
	".joox.com",
	".gtimg.cn",
	".qpic.cn",
	".hdslb.com",
	".bilivideo.com",
];

const GD_SOURCES = new Set(["netease", "joox", "bilibili"]);

// In-memory TTL cache + in-flight deduplication to respect GD Studio's rate limit
// (<=5 req / 10s, <=10 req / min) especially across browser <audio> Range requests.
const gdUrlCache = new Map();
const gdUrlInflight = new Map();
const GD_URL_TTL_MS = 15 * 60 * 1000;

function pruneCache(map, maxEntries = 180) {
	if (map.size <= maxEntries) return;
	const now = Date.now();
	for (const [k, v] of map.entries()) {
		if (!v || v.expiresAt <= now) map.delete(k);
	}
	while (map.size > maxEntries) {
		const first = map.keys().next().value;
		if (first === undefined) break;
		map.delete(first);
	}
}

function jsonResp(data, status = 200, maxAge = 300) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Access-Control-Allow-Origin": "*",
			"Cache-Control": maxAge > 0 ? `public, max-age=${maxAge}` : "no-store",
			"X-Robots-Tag": "noindex",
		},
	});
}

function toHttps(url) {
	if (!url || typeof url !== "string") return "";
	return url.replace(/^http:\/\//i, "https://");
}

function isAllowedPicHost(rawUrl) {
	try {
		const u = new URL(rawUrl);
		if (u.protocol !== "https:" && u.protocol !== "http:") return false;
		const h = u.hostname.toLowerCase();
		return ALLOWED_PIC_HOSTS.some((suffix) =>
			suffix.startsWith(".") ? h.endsWith(suffix) : h === suffix,
		);
	} catch {
		return false;
	}
}

function proxyPicUrl(rawUrl) {
	const safe = toHttps(rawUrl);
	if (!safe) return "";
	return `/api/music/pic?url=${encodeURIComponent(safe)}`;
}

function refererForUrl(targetUrl, source) {
	try {
		const h = new URL(targetUrl).hostname.toLowerCase();
		if (h.includes("126.net") || h.includes("163.com")) {
			return "https://music.163.com/";
		}
		if (h.includes("bilivideo") || h.includes("hdslb") || source === "bilibili") {
			return "https://www.bilibili.com/";
		}
		if (h.includes("qq.com") || h.includes("gtimg.cn")) {
			return "https://y.qq.com/";
		}
	} catch {}
	return "";
}

// GD Studio Official Public API (https://music-api.gdstudio.xyz/api.php, CC BY-NC 4.0)
async function fetchGdJson(params, timeoutMs = 14000) {
	const qs = new URLSearchParams(params);
	try {
		const res = await fetch(`${GD_API_BASE}?${qs.toString()}`, {
			headers: {
				"User-Agent": UA,
				Accept: "application/json, text/plain, */*",
			},
			signal: AbortSignal.timeout(timeoutMs),
		});
		if (res.status === 429 || res.status === 503 || res.status === 521) {
			return { ok: false, busy: true, status: res.status, data: null };
		}
		if (!res.ok) {
			return { ok: false, busy: false, status: res.status, data: null };
		}
		const text = await res.text();
		if (!text || text.trim().startsWith("<")) {
			return { ok: false, busy: false, status: 502, error: "invalid_response", data: null };
		}
		const data = JSON.parse(text);
		return { ok: true, busy: false, status: 200, data };
	} catch (error) {
		const timeout = error.name === "TimeoutError" || error.name === "AbortError";
		const reason = error instanceof SyntaxError ? "invalid_response" : "connection_failed";
		return { ok: false, busy: timeout, status: timeout ? 504 : 502, error: timeout ? "timeout" : reason, data: null };
	}
}

async function resolveGdUrl(source, id, br = 320) {
	const safeSource = GD_SOURCES.has(source) ? source : "netease";
	const key = `${safeSource}:${id}:${br}`;
	const now = Date.now();
	const cached = gdUrlCache.get(key);
	if (cached && cached.expiresAt > now) {
		return { ok: true, busy: false, url: cached.url, br: cached.br };
	}
	if (gdUrlInflight.has(key)) {
		return gdUrlInflight.get(key);
	}

	const task = (async () => {
		try {
			const res = await fetchGdJson(
				{
					types: "url",
					source: safeSource,
					id: String(id),
					br: String(br),
				},
				14000,
			);
			const audioUrl = toHttps(res.data?.url || "");
			if (res.ok && audioUrl) {
				pruneCache(gdUrlCache);
				gdUrlCache.set(key, {
					url: audioUrl,
					br: Number(res.data?.br || br),
					expiresAt: Date.now() + GD_URL_TTL_MS,
				});
				return { ok: true, busy: false, url: audioUrl, br: Number(res.data?.br || br) };
			}
			return { ok: false, busy: res.busy, status: res.status, url: "" };
		} finally {
			gdUrlInflight.delete(key);
		}
	})();

	gdUrlInflight.set(key, task);
	return task;
}

async function searchGdStudio(query, source = "joox") {
	const safeSource = GD_SOURCES.has(source) ? source : "joox";
	const res = await fetchGdJson(
		{
			types: "search",
			source: safeSource,
			name: query,
			count: "15",
			pages: "1",
		},
		15000,
	);
	if (!res.ok || !Array.isArray(res.data)) {
		return {
			tracks: [], busy: res.busy, status: res.ok ? 502 : res.status,
			error: res.ok ? "invalid_response" : res.error || "gd_unavailable",
		};
	}
	const tracks = res.data
		.filter((item) => item && item.id && item.name)
		.map((item) => {
			const sid = encodeURIComponent(String(item.id));
			const lid = encodeURIComponent(String(item.lyric_id || item.id));
			const src = encodeURIComponent(safeSource);
			const artistStr = Array.isArray(item.artist)
				? item.artist.filter(Boolean).join(" / ")
				: String(item.artist || "未知歌手");
			return {
				id: `gd-${safeSource}-${item.id}`,
				songId: String(item.id),
				picId: String(item.pic_id || ""),
				title: String(item.name),
				artist: artistStr || "未知歌手",
				album: String(item.album || ""),
				cover: "",
				duration: 0,
				source: safeSource,
				trial: false,
				url: `/api/music/stream?source=${src}&id=${sid}`,
				lrcUrl: `/api/music/lyric?source=${src}&id=${lid}`,
			};
		});
	return { tracks, busy: false, status: 200 };
}

async function searchNetease(query, allowGd = true) {
	const encoded = encodeURIComponent(query);
	const headers = {
		"User-Agent": UA,
		Referer: "https://music.163.com/",
		Accept: "application/json",
	};

	let songs = [];
	try {
		const res = await fetch(
			`https://music.163.com/api/cloudsearch/pc?s=${encoded}&type=1&limit=18&offset=0`,
			{ headers, signal: AbortSignal.timeout(8000) },
		);
		if (res.ok) {
			const data = await res.json();
			songs = data?.result?.songs || [];
		}
	} catch {}

	if (!songs.length) {
		try {
			const res = await fetch(
				`https://music.163.com/api/search/get/web?s=${encoded}&type=1&limit=18&offset=0`,
				{ headers, signal: AbortSignal.timeout(8000) },
			);
			if (res.ok) {
				const data = await res.json();
				songs = data?.result?.songs || [];
			}
		} catch {}
	}

	if (!songs.length && allowGd) {
		// Fallback to GD Studio search if NetEase metadata endpoint fails
		const gd = await searchGdStudio(query, "netease");
		return gd;
	}

	const tracks = songs
		.filter((s) => s && s.id && s.name)
		.map((s) => {
			const artists = s.ar || s.artists || [];
			const album = s.al || s.album || {};
			const rawCover = album.picUrl ? `${toHttps(album.picUrl)}?param=240y240` : "";
			const durMs = Number(s.dt || s.duration || 0);
			const sid = encodeURIComponent(String(s.id));
			return {
				id: `ne-${s.id}`,
				songId: String(s.id),
				title: String(s.name),
				artist:
					artists
						.map((a) => a?.name)
						.filter(Boolean)
						.join(" / ") || "未知歌手",
				album: String(album.name || ""),
				cover: proxyPicUrl(rawCover),
				duration: durMs > 0 ? Math.round(durMs / 1000) : 0,
				source: "netease",
				trial: false,
				url: `/api/music/stream?source=netease&id=${sid}`,
				lrcUrl: `/api/music/lyric?source=netease&id=${sid}`,
			};
		});
	return { tracks };
}

function resolveAudiusArtwork(artwork) {
	const primary = toHttps(artwork?.["480x480"] || artwork?.["150x150"] || "");
	if (!primary) return { cover: "", coverMirrors: [] };
	const candidates = [];
	try {
		const parsed = new URL(primary);
		const path = parsed.pathname + parsed.search;
		const mirrors = Array.isArray(artwork?.mirrors) ? artwork.mirrors : [];
		for (const m of mirrors) {
			const base = toHttps(String(m || "")).replace(/\/+$/, "");
			if (base) candidates.push(`${base}${path}`);
		}
		candidates.push(primary);
	} catch {
		candidates.push(primary);
	}
	const unique = [...new Set(candidates)];
	const isFlaky = (u) => FLAKY_ART_HOSTS.some((h) => u.includes(h));
	unique.sort((a, b) => Number(isFlaky(a)) - Number(isFlaky(b)));
	return { cover: unique[0] || "", coverMirrors: unique.slice(1, 4) };
}

async function fetchAudiusJson(path) {
	let lastData = null;
	for (const base of AUDIUS_HOSTS) {
		try {
			const res = await fetch(`${base}${path}`, {
				headers: { "User-Agent": UA, Accept: "application/json" },
				signal: AbortSignal.timeout(7000),
			});
			if (!res.ok) continue;
			const data = await res.json();
			if (Array.isArray(data?.data)) {
				if (data.data.length > 0) return data.data;
				lastData = data.data;
			}
		} catch {}
	}
	return lastData || [];
}

function normalizeAudiusTracks(items, maxCount = 16) {
	return (Array.isArray(items) ? items : [])
		.filter(
			(t) =>
				t &&
				t.id &&
				t.title &&
				t.is_streamable !== false &&
				!t.is_stream_gated &&
				Number(t.duration || 0) >= 45 &&
				Number(t.duration || 0) <= 600,
		)
		.slice(0, maxCount)
		.map((t) => {
			const art = resolveAudiusArtwork(t.artwork);
			return {
				id: `au-${t.id}`,
				songId: String(t.id),
				title: String(t.title),
				artist: String(t.user?.name || t.user?.handle || "Independent"),
				album: String(t.genre || "Full Track"),
				cover: art.cover,
				coverMirrors: art.coverMirrors,
				duration: Number(t.duration || 0),
				source: "audius",
				trial: false,
				url: `/api/music/stream?source=audius&id=${encodeURIComponent(String(t.id))}`,
				lrcUrl: "",
			};
		});
}

async function searchAudius(query) {
	const encoded = encodeURIComponent(query);
	const raw = await fetchAudiusJson(`/tracks/search?query=${encoded}&limit=28`);
	return normalizeAudiusTracks(raw, 16);
}

const CHANNEL_PATHS = {
	lofi: [
		`/tracks/search?query=${encodeURIComponent("lofi chill")}&limit=32`,
		`/tracks/search?query=${encodeURIComponent("lofi")}&limit=32`,
	],
	ambient: [
		`/tracks/search?query=${encodeURIComponent("ambient space")}&limit=32`,
		`/tracks/search?query=${encodeURIComponent("ambient")}&limit=32`,
	],
	piano: [
		`/tracks/search?query=${encodeURIComponent("piano instrumental")}&limit=32`,
		`/tracks/search?query=${encodeURIComponent("piano")}&limit=32`,
	],
	electronic: [
		"/tracks/trending?genre=Electronic&limit=32",
		`/tracks/search?query=${encodeURIComponent("electronic chill")}&limit=32`,
	],
};

async function fetchFreeChannel(cat) {
	const key = CHANNEL_PATHS[cat] ? cat : "lofi";
	for (const path of CHANNEL_PATHS[key]) {
		const raw = await fetchAudiusJson(path);
		if (!raw.length) continue;
		const sorted = raw
			.slice()
			.sort((a, b) => Number(b?.play_count || 0) - Number(a?.play_count || 0));
		const normalized = normalizeAudiusTracks(sorted, 16);
		if (normalized.length) return normalized;
	}
	return [];
}

async function fetchStreamResponse(targetUrl, range, source) {
	const headers = { "User-Agent": UA };
	const ref = refererForUrl(targetUrl, source);
	if (ref) headers.Referer = ref;
	if (range) headers.Range = range;
	return fetch(targetUrl, {
		headers,
		redirect: "follow",
		signal: AbortSignal.timeout(15000),
	});
}

async function handleStream(request, url) {
	const id = (url.searchParams.get("id") || "").trim();
	const source = (url.searchParams.get("source") || "netease").toLowerCase();
	if (!id) return new Response("Missing id", { status: 400 });

	const range = request.headers.get("Range");

	try {
		let audioRes = null;
		let provider = source;

		if (source === "audius") {
			const sid = encodeURIComponent(id);
			const upstreamHeaders = { "User-Agent": UA };
			if (range) upstreamHeaders.Range = range;
			for (const base of AUDIUS_HOSTS) {
				try {
					const res = await fetch(`${base}/tracks/${sid}/stream`, {
						headers: upstreamHeaders,
						redirect: "follow",
						signal: AbortSignal.timeout(12000),
					});
					if (res.ok || res.status === 206) {
						audioRes = res;
						provider = "audius";
						break;
					}
				} catch {}
			}
		} else if (GD_SOURCES.has(source)) {
			// Primary: GD Studio Official Public API (320kbps full track, cached 15m across Range requests)
			const gd = await resolveGdUrl(source, id, 320);
			if (gd.ok && gd.url) {
				try {
					const res = await fetchStreamResponse(gd.url, range, source);
					if (res.ok || res.status === 206) {
						audioRes = res;
						provider = "gdstudio";
					}
				} catch {}
			}

			// Graceful fallback to Meting for NetEase if GD Studio public server is temporarily busy (503/429/521)
			if (!audioRes && source === "netease") {
				try {
					const metaRes = await fetch(
						`${METING_BASE}?server=netease&type=url&id=${encodeURIComponent(id)}`,
						{
							redirect: "manual",
							headers: { "User-Agent": UA },
							signal: AbortSignal.timeout(8000),
						},
					);
					const loc = metaRes.headers.get("Location");
					if (loc) {
						const res = await fetchStreamResponse(toHttps(loc), range, "netease");
						if (res.ok || res.status === 206) {
							audioRes = res;
							provider = "meting-fallback";
						}
					}
				} catch {}
			}

			if (!audioRes && gd.busy) {
				return new Response("GD Studio API temporarily busy", {
					status: 503,
					headers: {
						"X-Music-Error": "gd_busy",
						"Access-Control-Allow-Origin": "*",
					},
				});
			}
		}

		if (!audioRes || (!audioRes.ok && audioRes.status !== 206)) {
			return new Response("Upstream stream failed", { status: 502 });
		}

		const respHeaders = new Headers();
		respHeaders.set(
			"Content-Type",
			audioRes.headers.get("Content-Type") || "audio/mpeg",
		);
		respHeaders.set("Accept-Ranges", "bytes");
		respHeaders.set("Access-Control-Allow-Origin", "*");
		respHeaders.set("Cache-Control", "public, max-age=600");
		respHeaders.set("X-Music-Provider", provider);
		const cl = audioRes.headers.get("Content-Length");
		if (cl) respHeaders.set("Content-Length", cl);
		const cr = audioRes.headers.get("Content-Range");
		if (cr) respHeaders.set("Content-Range", cr);

		return new Response(audioRes.body, {
			status: audioRes.status,
			headers: respHeaders,
		});
	} catch {
		return new Response("Stream error", { status: 502 });
	}
}

async function handlePic(url) {
	const raw = (url.searchParams.get("url") || "").trim();
	if (!raw || !isAllowedPicHost(raw)) {
		return new Response("Invalid image host", { status: 400 });
	}
	try {
		const target = toHttps(raw);
		const headers = { "User-Agent": UA };
		const ref = refererForUrl(target, "");
		if (ref) headers.Referer = ref;
		const res = await fetch(target, {
			headers,
			redirect: "follow",
			signal: AbortSignal.timeout(10000),
		});
		if (!res.ok) return new Response("Image unavailable", { status: 404 });
		const respHeaders = new Headers();
		respHeaders.set("Content-Type", res.headers.get("Content-Type") || "image/jpeg");
		respHeaders.set("Cache-Control", "public, max-age=86400");
		respHeaders.set("Access-Control-Allow-Origin", "*");
		return new Response(res.body, { status: 200, headers: respHeaders });
	} catch {
		return new Response("Image fetch failed", { status: 502 });
	}
}

async function handleMusicApi(request, url) {
	const { pathname, searchParams } = url;

	if (pathname === "/api/music/stream") {
		return handleStream(request, url);
	}

	if (pathname === "/api/music/pic") {
		return handlePic(url);
	}

	if (pathname === "/api/music/gdpic") {
		const id = (searchParams.get("id") || "").trim();
		const source = (searchParams.get("source") || "joox").toLowerCase();
		if (!id || !GD_SOURCES.has(source)) {
			return jsonResp({ url: "" }, 200, 0);
		}
		const res = await fetchGdJson(
			{ types: "pic", source, id, size: "500" },
			10000,
		);
		const rawPic = toHttps(res.data?.url || "");
		const coverUrl = rawPic && isAllowedPicHost(rawPic) ? proxyPicUrl(rawPic) : rawPic;
		return jsonResp({ url: coverUrl }, 200, coverUrl ? 86400 : 0);
	}

	if (pathname === "/api/music/channel") {
		const cat = (searchParams.get("cat") || "lofi").toLowerCase();
		try {
			const tracks = await fetchFreeChannel(cat);
			return jsonResp({ tracks, cat }, 200, tracks.length ? 1200 : 0);
		} catch {
			return jsonResp({ tracks: [], cat, error: "channel_failed" }, 200, 0);
		}
	}

	if (pathname === "/api/music/search") {
		const q = (searchParams.get("q") || "").trim().slice(0, 80);
		const source = (searchParams.get("source") || "netease").toLowerCase();
		if (!q) return jsonResp({ tracks: [], source }, 200, 0);

		try {
			if (source === "audius") {
				const tracks = await searchAudius(q);
				return jsonResp({ tracks, source, query: q }, 200, tracks.length ? 300 : 0);
			}
			const requested = GD_SOURCES.has(source) ? source : "netease";
			const result = requested === "netease"
				? await searchNetease(q)
				: await searchGdStudio(q, requested);
			if (result.error) {
				// Search metadata only. Never re-enter GD after a failed request.
				const backup = requested === "netease" ? [] : (await searchNetease(q, false)).tracks;
				return jsonResp({
					tracks: backup, source: backup.length ? "netease" : requested,
					requested, query: q, gdStatus: result.status, error: result.error,
					busy: result.busy, fallback: backup.length > 0,
				}, 200, 0);
			}
			return jsonResp({ tracks: result.tracks, source: requested, query: q }, 200, result.tracks.length ? 300 : 0);
		} catch {
			return jsonResp({ tracks: [], source, error: "search_failed" }, 200, 0);
		}
	}

	if (pathname === "/api/music/lyric") {
		const id = (searchParams.get("id") || "").trim();
		const source = (searchParams.get("source") || "netease").toLowerCase();
		if (!id) return jsonResp({ lrc: "" }, 200, 3600);
		try {
			if (source === "netease") {
				const res = await fetch(
					`${METING_BASE}?server=netease&type=lrc&id=${encodeURIComponent(id)}`,
					{ headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) },
				);
				const lrc = res.ok ? await res.text() : "";
				if (lrc && lrc.includes("[")) {
					return jsonResp({ lrc }, 200, 3600);
				}
			}
			if (GD_SOURCES.has(source)) {
				const gd = await fetchGdJson({ types: "lyric", source, id }, 10000);
				const lrc = String(gd.data?.lyric || "");
				return jsonResp({ lrc }, 200, lrc ? 3600 : 0);
			}
			return jsonResp({ lrc: "" }, 200, 60);
		} catch {
			return jsonResp({ lrc: "" }, 200, 0);
		}
	}

	return jsonResp({ error: "not_found" }, 404, 0);
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const { pathname } = url;

		if (pathname.startsWith("/api/music/")) {
			if (request.method === "OPTIONS") {
				return new Response(null, {
					status: 204,
					headers: {
						"Access-Control-Allow-Origin": "*",
						"Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
					},
				});
			}
			if (request.method !== "GET" && request.method !== "HEAD") {
				return jsonResp({ error: "method_not_allowed" }, 405, 0);
			}
			return handleMusicApi(request, url);
		}

		if (pathname !== "/listen" && pathname !== "/listen/") {
			return env.ASSETS.fetch(request);
		}

		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
		}

		return new Response(null, {
			status: 302,
			headers: {
				Location: request.cf?.country === "CN" ? mainland : international,
				"Cache-Control": "private, no-store",
				"Referrer-Policy": "no-referrer",
				"X-Robots-Tag": "noindex",
			},
		});
	},
};
