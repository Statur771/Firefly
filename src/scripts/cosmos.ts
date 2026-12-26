import { galaxy, starSequence } from "./galaxy";
const stage = document.querySelector<HTMLElement>(".stage")!;
const canvas = document.querySelector<HTMLCanvasElement>("#cosmos")!;
const ctx = canvas.getContext("2d")!;
const stars = [...document.querySelectorAll<HTMLButtonElement>("[data-form]")];
const pages = [...document.querySelectorAll<HTMLElement>(".feature a")];
const marks = [
	...document.querySelectorAll<HTMLButtonElement>(".timeline button"),
];
const needle = document.querySelector<SVGElement>(".needle")!;
const group = (i: number) => Number(pages[i]?.dataset.group);
const toggle = document.querySelector<HTMLButtonElement>("#motion")!;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const sky = document.querySelector<HTMLElement>(".sky")!;
const glCanvas = document.querySelector<HTMLCanvasElement>("#galaxy")!;
function fallback() {
	if (sky.querySelector("img")) return;
	const image = new Image();
	image.alt = "";
	image.src = "/stars/galaxy.webp";
	sky.append(image);
}
glCanvas.addEventListener("webglcontextlost", fallback);
const orbit = galaxy(glCanvas);
let panorama = false;
const switchView = stage.querySelector<HTMLButtonElement>(".scope-switch")!;
const presets = [...stage.querySelectorAll<HTMLButtonElement>("[data-preset]")];
const touchPoints = new Map<number, { x: number; y: number }>();
let pinch = 0;
let saved = { angle: 0, pitch: 0, zoom: 1, scroll: 0 };
let zoom = 1;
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
		nodes[group(active)],
		zoom,
		panorama,
	);
	if (w && h && !glCanvas.classList.contains("live")) fallback();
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
		const radius = 0.6 + z * 1.32;
		ctx.fillRect(x, y, radius, radius);
		if (z > 0.935) {
			ctx.globalAlpha = light * 0.22;
			ctx.fillRect(x - 4, y + 0.6, 10, 0.7);
			ctx.fillRect(x + 0.6, y - 4, 0.7, 10);
			if (z > 0.982) {
				ctx.globalAlpha = 0.64 * light;
				ctx.fillRect(x - 8, y + 0.6, 17, 0.6);
				ctx.fillRect(x + 0.6, y - 8, 0.6, 17);
				ctx.fillStyle = "#fffffc";
				ctx.fillRect(x, y, 1.5, 1.5);
				ctx.fillStyle = "#e7efff";
			}
			ctx.globalAlpha = 0.07 * light;
			ctx.beginPath();
			ctx.arc(x + 1, y + 1, 5, 0, Math.PI * 2);
			ctx.fill();
		}
	}
	ctx.globalAlpha = 1;
	ctx.strokeStyle = "#d5e1fe35";
	ctx.setLineDash([2, 5]);
	ctx.lineWidth = 0.8;
	for (let i = 0; i < nodes.length && !panorama; i++) {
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
		if (i === group(active)) {
			const f = (t * 0.26) % 1;
			ctx.beginPath();
			ctx.arc(x + (X - x) * f, y + (Y - y) * f, 1.5, 0, Math.PI * 2);
			ctx.fill();
		}
	}
	ctx.setLineDash([]);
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
function pointNeedle() {
	const target = nodes[group(active)];
	if (!target) return;
	const dial = needle.ownerSVGElement!.getBoundingClientRect();
	const box = canvas.getBoundingClientRect();
	const x = target[0] + box.left - dial.left - dial.width / 2;
	const y = target[1] + box.top - dial.top - dial.height / 2;
	needle.style.transform = "rotate(" + Math.atan2(x, -y) + "rad)";
}
function resize() {
	w = canvas.clientWidth;
	h = canvas.clientHeight;
	const ratio = Math.min(window.devicePixelRatio, 2);
	canvas.width = w * ratio;
	canvas.height = h * ratio;
	ctx.scale(ratio, ratio);
	const bounds = canvas.getBoundingClientRect();
	if (panorama) {
		render();
		return;
	}
	nodes = stars.map((node) => {
		const r = node.querySelector("span")!.getBoundingClientRect();
		return [r.x - bounds.x + r.width / 2, r.y - bounds.y + r.height / 2];
	});
	pointNeedle();
	render();
}
function tick(now: number) {
	frame = 0;
	if (paused || !visible || document.hidden) return;
	if (
		now - last >
		(!panorama && stage.classList.contains("reading-mode") ? 100 : 30)
	) {
		t += Math.min(60, now - last) / 1000;
		last = now;
		turn += (angle - turn) * 0.15;
		inc += (pitch - inc) * 0.13;
		mx += (tx - mx) * 0.06;
		my += (ty - my) * 0.06;
		if (!glCanvas.classList.contains("live"))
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
	active = (i + pages.length) % pages.length;
	const selected = group(active);
	stars.forEach((s, j) =>
		s.setAttribute("aria-pressed", String(selected === j)),
	);
	pages.forEach((page, j) => {
		page.hidden = j !== active;
		marks[j].setAttribute("aria-pressed", String(j === active));
	});
	pointNeedle();
	const strip = marks[active].parentElement!;
	strip.scrollLeft =
		marks[active].offsetLeft - marks[0].offsetLeft - strip.clientWidth / 2 + 25;
	stage.querySelector(".current")!.textContent =
		String(active + 1).padStart(2, "0") +
		" / " +
		String(pages.length).padStart(2, "0");
	if (!paused) {
		angle = selected * 1.1;
		pitch = [0.57, 0.89, 0.38][selected % 3];
	}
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
marks.forEach((mark, i) => (mark.onclick = () => select(i)));
stars.forEach(
	(s, i) =>
		(s.onclick = () => {
			if (
				group(active) === i &&
				pages.filter((_, j) => group(j) === i).length === 1
			) {
				pages[active].click();
				return;
			}
			const next = pages.findIndex((_, j) => j > active && group(j) === i);
			select(next < 0 ? pages.findIndex((_, j) => group(j) === i) : next);
		}),
);
document.querySelector<HTMLButtonElement>("#previous")!.onclick = () =>
	select(active - 1);
document.querySelector<HTMLButtonElement>("#next")!.onclick = () =>
	select(active + 1);
const controls = stage.querySelectorAll<HTMLButtonElement>("[data-zoom]");
function setZoom(amount: number) {
	zoom = Math.max(0.6, Math.min(panorama ? 3 : 2, amount));
	controls[1].textContent = zoom.toFixed(1) + "×";
	sky.style.scale = String(zoom);
	if (paused || !glCanvas.classList.contains("live")) render();
}
for (const control of controls) {
	control.onclick = () => {
		const step = Number(control.dataset.zoom);
		setZoom(step ? zoom + 0.2 * step : 1);
	};
}
function orientation(index: number) {
	pitch = [0.57, 1.46, 0.14][index];
	angle = [0.35, 1.38, -0.44][index];
	presets.forEach((b, i) =>
		b.setAttribute("aria-pressed", String(i === index)),
	);
	sky.style.transform =
		"translate(-50%,-50%) rotate(-24deg) scaleY(" + Math.sin(pitch) + ")";
	if (paused) {
		inc = pitch;
		turn = angle;
		render();
	}
}
presets.forEach((b, i) => (b.onclick = () => orientation(i)));
function setView(next: boolean) {
	if (next === panorama) return;
	panorama = next;
	if (next) saved = { angle, pitch, zoom, scroll: window.scrollY };
	stage.classList.toggle("observing", next);
	document.documentElement.classList.toggle("wide-field", next);
	switchView.setAttribute("aria-pressed", String(next));
	switchView.querySelector("span")!.textContent = next
		? "退出观测"
		: "全景观测";
	switchView.title = next ? "退出观测 (Esc)" : "全景观测 (F)";
	for (const el of stage.querySelectorAll<HTMLElement>(
		".perspectives,.scope-info",
	))
		el.hidden = !next;
	for (const el of document.querySelectorAll<HTMLElement>(".mast,.feed,.foot"))
		el.inert = next;
	if (next) {
		orientation(0);
		setZoom(1);
	} else {
		turn = angle = saved.angle;
		inc = pitch = saved.pitch;
		setZoom(saved.zoom);
		sky.style.removeProperty("transform");
		window.scrollTo({ top: saved.scroll, behavior: "instant" });
	}
	switchView.focus({ preventScroll: true });
	resize();
	wake();
}
switchView.onclick = () => setView(!panorama);
stage.addEventListener(
	"wheel",
	(e) => {
		if (!panorama || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		const change = e.deltaMode === 0 ? e.deltaY : e.deltaY * 20;
		setZoom(zoom * Math.exp(-Math.max(-180, Math.min(180, change)) * 0.0018));
	},
	{ passive: false },
);
document.addEventListener(
	"keydown",
	(e) => {
		if (
			e.defaultPrevented ||
			e.repeat ||
			e.ctrlKey ||
			e.metaKey ||
			e.altKey ||
			(e.target as Element).closest("input,textarea,[contenteditable]")
		)
			return;
		if (
			e.key.toLowerCase() === "f" &&
			visible &&
			!document.querySelector("dialog[open]")
		)
			setView(!panorama);
		else if (panorama) {
			if (e.key === "Escape") {
				e.preventDefault();
				setView(false);
			} else if (e.key === "+" || e.key === "=") setZoom(zoom + 0.2);
			else if (e.key === "-") setZoom(zoom - 0.2);
			else if (e.key === "0") setZoom(1);
			else if (e.key === " " && e.target === document.body) {
				e.preventDefault();
				pause(!paused);
			} else if (e.key === "/") e.preventDefault();
		}
	},
	true,
);
function separation() {
	const [a, b] = touchPoints.values();
	return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
}
toggle.onclick = () => pause(!paused);
reduce.onchange = () => pause(reduce.matches);
stage.onpointerdown = (e) => {
	if (
		(e.target as Element).closest("a,button,.identity,.panel,.tasks") ||
		e.button !== 0
	)
		return;
	if (panorama) {
		touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
		pinch = separation();
	}
	pointer = e.pointerId;
	startX = e.clientX;
	startY = e.clientY;
	stage.setPointerCapture(pointer);
	stage.classList.add("dragging");
};
stage.onlostpointercapture = (e) => {
	if (e.target !== stage) return;
	touchPoints.delete(e.pointerId);
	for (const [id, pt] of touchPoints) {
		pointer = id;
		startX = pt.x;
		startY = pt.y;
		return;
	}
	pointer = undefined;
	stage.classList.remove("dragging");
};
stage.onpointermove = (e) => {
	if ((e.target as Element).closest(".panel,.tasks")) return;
	if (touchPoints.has(e.pointerId)) {
		touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
		const dist = separation();
		if (dist && pinch) {
			setZoom((zoom * dist) / pinch);
			pinch = dist;
			return;
		}
	}
	if (pointer === e.pointerId) {
		if (panorama)
			presets.forEach((b) => b.setAttribute("aria-pressed", "false"));
		angle += ((e.clientX - startX) * 5) / w;
		pitch = Math.max(
			0.14,
			Math.min(1.48, pitch + ((e.clientY - startY) * 3) / h),
		);
		if (!glCanvas.classList.contains("live")) {
			sky.style.transform =
				"translate(-50%,-50%) rotate(" +
				(angle - 0.42) +
				"rad) scaleY(" +
				Math.sin(pitch) +
				")";
		}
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
let initial = 0;
try {
	const path = sessionStorage.getItem("sky-article");
	initial = Math.max(
		0,
		pages.findIndex((a) => a.getAttribute("href") === path),
	);
	sessionStorage.removeItem("sky-article");
} catch {}
if (pages.length) select(initial);

// Project streaks from the core only during navigation, without another canvas.
function travel(inbound: boolean) {
	const start = performance.now();
	function draw(now: number) {
		if (paused || reduce.matches || document.hidden) return;
		const progress = Math.min(1, (now - start) / (inbound ? 720 : 480));
		const zoom = inbound ? 1 - progress : progress;
		const cx = w * (w <= 800 ? 0.5 : 0.7);
		const cy = h * (w <= 800 ? 0.39 : 0.49);
		render();
		ctx.strokeStyle = "#d7e4ff";
		for (const star of dust.slice(0, 450)) {
			const x = star.x * w - cx,
				y = star.y * h - cy;
			const k = 0.18 + zoom * zoom * (1 + star.d);
			ctx.globalAlpha = Math.sin(progress * Math.PI) * (0.2 + star.d * 0.68);
			ctx.beginPath();
			ctx.moveTo(cx + x * k, cy + y * k);
			ctx.lineTo(
				cx + x * k * (1 + zoom * 0.43),
				cy + y * k * (1 + zoom * 0.43),
			);
			ctx.stroke();
		}
		ctx.globalAlpha = 1;
		if (progress < 1) requestAnimationFrame(draw);
	}
	requestAnimationFrame(draw);
}
function arrive() {
	stage.classList.remove("departing");
	if (paused || !visible || reduce.matches) return;
	travel(true);
	for (const layer of stage.querySelectorAll("#galaxy.live, #cosmos, .sky")) {
		layer.animate(
			[
				{ scale: "1.65", opacity: 0 },
				{ scale: "1", opacity: 1 },
			],
			{ duration: 780, easing: "cubic-bezier(.2,.8,.2,1)" },
		);
	}
}
if (initial || document.referrer.startsWith(location.origin + "/posts/"))
	arrive();
window.addEventListener("pageshow", (event) => {
	if (event.persisted) {
		arrive();
		resize();
		wake();
	}
});
stage.querySelectorAll<HTMLAnchorElement>(".feature a").forEach((link) => {
	link.addEventListener("click", (event) => {
		if (
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey ||
			event.metaKey ||
			event.button
		)
			return;
		try {
			sessionStorage.setItem("sky-article", link.getAttribute("href")!);
		} catch {}
		if (paused || reduce.matches) return;
		event.preventDefault();
		if (stage.classList.contains("departing")) return;
		stage.classList.add("departing");
		travel(false);
		window.setTimeout(() => location.assign(link.href), 480);
	});
});
document.fonts.ready.then(resize);
export {};
