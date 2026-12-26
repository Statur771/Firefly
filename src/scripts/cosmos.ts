import { galaxy, starSequence } from "./galaxy";
const stage = document.querySelector<HTMLElement>(".stage")!;
const canvas = document.querySelector<HTMLCanvasElement>("#cosmos")!;
const ctx = canvas.getContext("2d")!;
const stars = [...document.querySelectorAll<HTMLButtonElement>("[data-form]")];
const pages = document.querySelectorAll<HTMLElement>(".feature a");
const toggle = document.querySelector<HTMLButtonElement>("#motion")!;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const sky = document.querySelector<HTMLElement>(".sky")!;
const orbit = galaxy(document.querySelector<HTMLCanvasElement>("#galaxy")!);
let turn = 0,
	inc = 0.61,
	angle = 0,
	pitch = 0.61,
	flash = -10;
let pointer: number | undefined,
	startX = 0,
	startY = 0;
const sample = starSequence(0x1d23c985);
const dust = Array.from({ length: 2400 }, () => ({
	x: sample(),
	y: sample(),
	d: sample() ** 4,
	offset: sample() * 6.28,
}));
let w = 0,
	h = 0,
	t = 0,
	frame = 0,
	last = 0,
	active = 0,
	paused = reduce.matches,
	visible = true;
let mx = 0,
	my = 0,
	tx = 0,
	ty = 0;
let nodes: number[][] = [];
function render() {
	orbit?.(
		w,
		h,
		t,
		turn + mx * 0.004,
		inc + my * 0.003,
		t - flash,
		nodes[active],
	);
	ctx.clearRect(0, 0, w, h);
	ctx.fillStyle = "#e7efff";
	for (let i = 0; i < Math.min(w * 1.55, dust.length); i++) {
		const p = dust[i],
			z = p.d;
		const x =
			(p.x * w + mx * z + Math.sin(t * 0.15 + p.offset) * z * 11 + w) % w;
		const y = (p.y * h + my * z + h) % h;
		const light = 0.54 + 0.38 * Math.sin(p.offset + t * (0.4 + z));
		ctx.globalAlpha = light * (0.54 + z * 0.45);
		const radius = 0.7 + z * 1.42;
		ctx.fillRect(x, y, radius, radius);
		if (z > 0.935) {
			ctx.globalAlpha = light * 0.22;
			ctx.fillRect(x - 4, y + 0.6, 10, 0.7);
			ctx.fillRect(x + 0.6, y - 4, 0.7, 10);
			ctx.globalAlpha = 0.07 * light;
			ctx.beginPath();
			ctx.arc(x + 1, y + 1, 5, 0, Math.PI * 2);
			ctx.fill();
		}
	}
	ctx.globalAlpha = 1;
	ctx.strokeStyle = "#e1eaff55";
	ctx.lineWidth = 0.8;
	for (let i = 0; i < nodes.length; i++) {
		const [x, y] = nodes[i],
			[a, b] = nodes[(i + 1) % nodes.length];
		const X = x + (a - x) * 0.45 + (i === 2 ? 0.03 : -0.024) * w,
			Y = y + (b - y) * 0.46 + (i === 1 ? -0.025 : 0.04) * h;
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(X, Y);
		ctx.lineTo(a, b);
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(X, Y, 1.7, 0, Math.PI * 2);
		ctx.fill();
		if (i === active) {
			const f = (t * 0.26) % 1;
			ctx.beginPath();
			ctx.arc(x + (X - x) * f, y + (Y - y) * f, 1.5, 0, Math.PI * 2);
			ctx.fill();
		}
	}
	const streak = t % 9;
	if (!paused && streak < 1.3) {
		const x = w * (0.87 - streak * 0.35),
			y = h * (0.06 + streak * 0.35);
		const tail = ctx.createLinearGradient(x, y, x + 120, y - 65);
		tail.addColorStop(0, "#fff");
		tail.addColorStop(1, "#a5caff00");
		ctx.strokeStyle = tail;
		ctx.globalAlpha = Math.sin((streak / 1.3) * Math.PI);
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + 120, y - 65);
		ctx.stroke();
		ctx.globalAlpha = 1;
	}
}
function resize() {
	w = canvas.clientWidth;
	h = canvas.clientHeight;
	const ratio = Math.min(window.devicePixelRatio, 2);
	canvas.width = w * ratio;
	canvas.height = h * ratio;
	ctx.scale(ratio, ratio);
	const bounds = canvas.getBoundingClientRect();
	nodes = stars.map((node) => {
		const r = node.querySelector("span")!.getBoundingClientRect();
		return [r.x - bounds.x + r.width / 2, r.y - bounds.y + r.height / 2];
	});
	render();
}
function tick(now: number) {
	frame = 0;
	if (paused || !visible || document.hidden) return;
	if (now - last > 30) {
		t += Math.min(60, now - last) / 1000;
		last = now;
		turn += (angle - turn) * 0.15;
		inc += (pitch - inc) * 0.13;
		mx += (tx - mx) * 0.06;
		my += (ty - my) * 0.06;
		sky.style.translate = mx * 0.33 + "px " + my * 0.33 + "px";
		render();
	}
	wake();
}
function wake() {
	if (!frame) frame = requestAnimationFrame(tick);
}
function select(i: number) {
	if (nodes.length && !paused) flash = t;
	active = (i + stars.length) % stars.length;
	stars.forEach((s, j) => {
		s.setAttribute("aria-pressed", String(active === j));
		pages[j].hidden = j !== active;
	});
	stage.querySelector(".current")!.textContent =
		"0" + (active + 1) + " / 0" + stars.length;
	document.querySelector<HTMLElement>("#galaxy")!.style.filter =
		sky.style.filter = ["none", "hue-rotate(-29deg)", "hue-rotate(32deg)"][
			active
		];
	render();
}
function pause(value: boolean) {
	paused = value;
	stage.classList.toggle("paused", value);
	toggle.textContent = value ? "▷" : "Ⅱ";
	toggle.setAttribute("aria-label", value ? "播放动画" : "暂停动画");
	render();
	wake();
}
stars.forEach((s, i) => (s.onclick = () => select(i)));
document.querySelector<HTMLButtonElement>("#previous")!.onclick = () =>
	select(active - 1);
document.querySelector<HTMLButtonElement>("#next")!.onclick = () =>
	select(active + 1);
toggle.onclick = () => pause(!paused);
reduce.onchange = () => pause(reduce.matches);
stage.onpointerdown = (e) => {
	if ((e.target as Element).closest("a,button,.identity") || e.button !== 0)
		return;
	pointer = e.pointerId;
	startX = e.clientX;
	startY = e.clientY;
	stage.setPointerCapture(pointer);
	stage.classList.add("dragging");
};
stage.onlostpointercapture = () => {
	pointer = undefined;
	stage.classList.remove("dragging");
};
stage.onpointermove = (e) => {
	if (pointer === e.pointerId) {
		angle += ((e.clientX - startX) * 5) / w;
		pitch = Math.max(
			0.14,
			Math.min(1.48, pitch + ((e.clientY - startY) * 3) / h),
		);
		startX = e.clientX;
		startY = e.clientY;
		if (paused) {
			turn = angle;
			inc = pitch;
			render();
		}
		return;
	}
	const box = stage.getBoundingClientRect();
	tx = (0.5 - (e.clientX - box.x) / w) * 55;
	ty = (0.5 - (e.clientY - box.y) / h) * 42;
};
stage.onpointerleave = () => {
	tx = 0;
	ty = 0;
};
new ResizeObserver(resize).observe(stage);
new IntersectionObserver(([entry]) => {
	visible = entry.isIntersecting;
	wake();
}).observe(stage);
document.addEventListener("visibilitychange", wake);
pause(paused);
if (stars.length) select(0);
document.fonts.ready.then(resize);
export {};
