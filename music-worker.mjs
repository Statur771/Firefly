import { mainland, international } from "./music-sites.mjs";

export default {
	fetch(request, env) {
		const { pathname } = new URL(request.url);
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
