// Equirectangular height map. Lighting stays fixed as the lunar surface rolls.
const size = 88;
const width = 384;
const height = width / 2;
const tau = 2 * Math.PI;
let terrain: Float32Array | undefined;
function relief() {
	const data = new Float32Array(width * height);
	let seed = 883;
	const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	for (let i = 0; i < data.length; i++) data[i] = (random() - 0.5) * 0.023;
	for (let i = 0; i < 580; i++) {
		const cx = random() * width,
			cy = random() * height;
		const radius = 1 + random() ** 5 * 12;
		for (
			let y = Math.max(0, Math.floor(cy - radius * 1.35));
			y <= Math.min(height - 1, cy + radius * 1.35);
			y++
		) {
			for (
				let x = Math.floor(cx - radius * 1.35);
				x <= cx + radius * 1.35;
				x++
			) {
				const d = Math.hypot(x - cx, y - cy) / radius;
				if (d > 1.35) continue;
				data[y * width + ((x + width) % width)] +=
					Math.min(1, radius / 6) *
					(0.085 * Math.exp(-((d - 0.92) ** 2) * 28) -
						0.16 * Math.max(0, 1 - d * d));
			}
		}
	}
	return data;
}
function paint(canvas: HTMLCanvasElement, phase: number) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const map = (terrain ??= relief());
	const frame = ctx.createImageData(size, size);
	const turn = phase * 2.35,
		c = Math.cos(turn),
		s = Math.sin(turn);
	const light = 1.08 + phase ** 2 * 1.96;
	const lx = 0.94 * Math.sin(light),
		ly = -0.34 * Math.sin(light),
		lz = Math.cos(light);
	for (let j = 0; j < size; j++) {
		const y = ((j + 0.5) * 2) / size - 1;
		for (let i = 0; i < size; i++) {
			const x = ((i + 0.5) * 2) / size - 1,
				r = x * x + y * y;
			if (r >= 1) continue;
			const z = Math.sqrt(1 - r);
			const u = Math.atan2(x * c + y * s, z) - phase * 1.5,
				v = Math.asin(y * c - x * s);
			const col = Math.floor((u / tau + 1) * width) % width;
			const row = Math.min(
				height - 2,
				Math.floor((v / Math.PI + 0.5) * height),
			);
			const k = row * width + col;
			const du = (map[row * width + ((col + 1) % width)] - map[k]) * 4.6;
			const dv = (map[k + width] - map[k]) * 4.6;
			const maria =
				Math.sin(u * 6 + v * 4) +
				0.7 * Math.cos(11 * v - 2 * u) +
				0.5 * Math.sin(12 * u + 8 * v);
			const albedo =
				0.93 - 0.2 * Math.max(0, Math.min(1, maria - 0.38)) + map[k] * 1.5;
			const shade = Math.max(
				0,
				lx * (x - du * c + dv * s) + ly * (y - du * s - dv * c) + lz * z,
			);
			const edge = (1 - z) ** 3;
			const glow = 1 - Math.pow(phase, 3);
			const value =
				(14 + glow * (38 + 45 * z) + 181 * shade ** 0.74) * albedo +
				edge * (32 + 48 * phase);
			const o = (j * size + i) * 4;
			frame.data[o] = value + shade * 14;
			frame.data[o + 1] = value + 3;
			frame.data[o + 2] = value + 11 - 24 * shade;
			frame.data[o + 3] = Math.min(1, ((1 - r) * size) / 3) * 255;
		}
	}
	ctx.putImageData(frame, 0, 0);
}
let position = document.documentElement.dataset.polarity === "paper" ? 0 : 1;
let raf = 0;
export function rollMoon(day: boolean, animate: boolean): void {
	cancelAnimationFrame(raf);
	const moons = Array.from(
		document.querySelectorAll<HTMLCanvasElement>(".eclipse canvas"),
	);
	const initial = position,
		end = day ? 0 : 1;
	const start = performance.now();
	function draw(now: number) {
		const p =
			animate && initial !== end
				? Math.min(1, Math.max(0, (now - start) / 880))
				: 1;
		position = initial + (end - initial) * (p * p * (3 - 2 * p));
		for (const moon of moons) {
			moon.style.transform = "translateX(" + position * 27 + "px)";
			if (moon.offsetWidth || p === 1) paint(moon, position);
		}
		if (p < 1) raf = requestAnimationFrame(draw);
	}
	draw(start);
}
