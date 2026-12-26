// Offline, seeded spiral dust field and article cover details. Run with node scripts/render-stars.cjs.
const sharp = require("sharp");
const { sqrt, cos, sin, exp, log, floor, abs, PI, pow } = Math;
let seed = 509;
function random() {
	seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
	return seed / 4294967296;
}
const lattice = Float32Array.from({ length: 65536 }, random);
function noise(x, y) {
	const i = floor(x),
		j = floor(y);
	let u = x - i,
		v = y - j;
	u = u * u * (3 - 2 * u);
	v = v * v * (3 - 2 * v);
	const a = i & 255,
		b = (i + 1) & 255,
		c = (j & 255) * 256,
		d = ((j + 1) & 255) * 256;
	return (
		(1 - v) * (lattice[a + c] * (1 - u) + lattice[b + c] * u) +
		v * (lattice[a + d] * (1 - u) + lattice[b + d] * u)
	);
}
function cloud(x, y) {
	let n = 0;
	for (let i = 0; i < 8; i++) {
		n += (noise(x, y) - 0.5) * pow(0.71, i);
		const a = x * 1.6 - y * 1.31;
		y = x * 1.31 + y * 1.6;
		x = a;
	}
	return n;
}
const w = 2048,
	raw = new Float32Array(w * w * 3);
for (let j = 0; j < w; j++)
	for (let i = 0; i < w; i++) {
		const x = (i - w / 2) / (w / 2),
			y = (j - w / 2) / (w / 2),
			r = sqrt(x * x + y * y);
		if (r > 1) continue;
		const t = Math.atan2(y, x) + 3.55 * log(0.125 + r);
		const u = cos(t) * r,
			v = sin(t) * r;
		const haze = cloud(9 * u + 20, 9 * v + 4);
		const dust = cloud(x * 42 + haze, y * 42 - haze);
		const a = t * 2 + haze * 0.82 + sin(t * 3) * 0.22 + dust * 0.25;
		const arm =
			pow(0.5 + 0.5 * cos(a), 4) + 0.45 * pow(0.5 + 0.5 * cos(a * 2 + 1.8), 6);
		const mist = (0.11 + arm) * exp(1.45 * haze + 0.68 * dust);
		const holes = exp(
			-0.93 * pow(0.5 + 0.5 * cos(a - 1.1 + dust * 0.6), 12) * exp(haze),
		);
		const fade = pow(1 - r, 2) * exp(-r * 1.38);
		const fog = fade * (10 + 160 * mist) * holes;
		const core = exp(-r * 10) * 245 + exp(-r * 40) * 490;
		const k = (j * w + i) * 3;
		const warm = exp(-r * 6);
		raw[k] = core * 1.2 + fog * (0.56 + warm * 0.88 + haze * 0.16);
		raw[k + 1] = core * 0.93 + fog * (0.78 + warm * 0.41);
		raw[k + 2] = core * 0.74 + fog * (1.3 - warm * 0.66);
	}
function star(x, y, s, lum, color) {
	const size = Math.ceil(s * 4 + 0.5);
	for (let u = -size; u <= size; u++)
		for (let v = -size; v <= size; v++) {
			const i = floor(x) + u,
				j = floor(y) + v;
			if (i < 0 || j < 0 || i >= w || j >= w) continue;
			const dx = x - i,
				dy = y - j;
			const d = (dx * dx + dy * dy) / (s * s);
			const b = lum * (exp(-d * 1.6) + 0.08 * exp(-d * 0.21));
			for (let k = 0; k < 3; k++) raw[(j * w + i) * 3 + k] += b * color[k];
		}
}
const colors = [
	[0.67, 0.8, 1.3],
	[1, 1, 1],
	[1.32, 1.02, 0.75],
	[0.67, 0.87, 1.5],
];
for (let i = 0; i < 270000; i++) {
	const r = pow(random(), 0.85),
		a =
			(random() < 0.5 ? PI : 0) -
			3.55 * log(0.125 + r) +
			(random() + random() + random() - 1.5) * (random() < 0.7 ? 0.51 : 4);
	const x = 1024 * (1 + r * cos(a)),
		y = 1024 * (1 + r * sin(a));
	const s = 0.39 + random() * 0.55 + pow(random(), 8) * 1.55;
	const density = Math.min(1, raw[(floor(y) * w + floor(x)) * 3 + 2] / 95);
	star(
		x,
		y,
		s,
		(25 + random() * 220) * (0.32 + density) * (1 - r * r),
		colors[floor(random() * 4)],
	);
}
const pixels = Buffer.from(
	raw.map((x) =>
		Math.min(255, x < 140 ? x : 140 + 115 * (1 - exp((140 - x) / 115))),
	),
);
const field = () =>
	sharp(pixels, { raw: { width: w, height: w, channels: 3 } });
field().resize(1740).webp({ quality: 91 }).toFile("public/stars/galaxy.webp");
[
	[550, 670, 930, 0],
	[980, 960, 850, 178],
	[290, 775, 742, 56],
].forEach(([left, top, width, hue], i) => {
	field()
		.extract({ left, top, width, height: floor(width * 0.55) })
		.modulate({ hue, brightness: 1.17 })
		.webp({ quality: 92 })
		.toFile("public/stars/0" + (i + 1) + ".webp");
});
