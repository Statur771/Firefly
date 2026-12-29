import assert from "node:assert/strict";
import test from "node:test";
import worker from "../music-worker.mjs";

async function search(t, response, source = "joox", songs = [{ id: 1, name: "Fixture" }]) {
	let calls = 0;
	t.mock.method(globalThis, "fetch", async url => {
		if (new URL(url).hostname === "music-api.gdstudio.xyz") {
			calls++;
			return response();
		}
		assert.equal(new URL(url).hostname, "music.163.com");
		return Response.json({ result: { songs } });
	});
	const request = new Request("https://example.org/api/music/search?q=fixture&source=" + source);
	const result = await worker.fetch(request, {});
	assert.equal(calls, 1);
	return result.json();
}

for (const status of [521, 503, 429]) {
	test("GD " + status + " preserves status and marks backup results", async t => {
		const data = await search(t, () => new Response(null, { status }));
		assert.equal(data.gdStatus, status);
		assert.equal(data.fallback, true);
		assert.equal(data.requested, "joox");
		assert.equal(data.source, "netease");
		assert.equal(data.tracks[0].source, "netease");
	});
}

test("empty GD results keep the requested source", async t => {
	const data = await search(t, () => Response.json([]), "bilibili");
	assert.equal(data.source, "bilibili");
	assert.deepEqual(data.tracks, []);
	assert.equal(data.error, undefined);
});

test("invalid response and empty backup do not loop", async t => {
	const data = await search(t, () => new Response("<html>"), "joox", []);
	assert.equal(data.error, "invalid_response");
	assert.equal(data.fallback, false);
	assert.deepEqual(data.tracks, []);
});

test("timeout on last available search reports timeout", async t => {
	const data = await search(t, () => { throw new DOMException("", "TimeoutError"); }, "netease", []);
	assert.equal(data.gdStatus, 504);
	assert.equal(data.error, "timeout");
});
