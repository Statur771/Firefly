import { galaxy, starSequence } from "./galaxy";
const stage = document.querySelector<HTMLElement>(".stage")!;
const canvas = document.querySelector<HTMLCanvasElement>("#cosmos")!;
const ctx = canvas.getContext("2d")!;
const stars = [...document.querySelectorAll<HTMLButtonElement>("[data-form]")];
const pages = [...document.querySelectorAll<HTMLElement>(".feature a")];
const marks = [...document.querySelectorAll<HTMLButtonElement>(".timeline button")];
const needle = document.querySelector<SVGElement>(".needle")!;
const group = (i:number) => Number(pages[i]?.dataset.group);
const toggle = document.querySelector<HTMLButtonElement>("#motion")!;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const sky = document.querySelector<HTMLElement>(".sky")!;
const orbit = galaxy(document.querySelector<HTMLCanvasElement>("#galaxy")!);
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
	ctx.strokeStyle = "#d5e1fe35";
	ctx.setLineDash([2,5]);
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
	needle.style.transform = "rotate(" + Math.atan2(x,-y) + "rad)";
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
	pointNeedle();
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
	active = (i + pages.length) % pages.length;
	const selected = group(active);
	stars.forEach((s, j) => s.setAttribute("aria-pressed", String(selected === j)));
	pages.forEach((page, j) => {
		page.hidden = j !== active;
		marks[j].setAttribute("aria-pressed", String(j === active));
	});
	pointNeedle();
	const strip = marks[active].parentElement!;
	strip.scrollLeft = marks[active].offsetLeft - marks[0].offsetLeft - strip.clientWidth / 2 + 25;
	stage.querySelector(".current")!.textContent =
		String(active+1).padStart(2,"0")+" / "+String(pages.length).padStart(2,"0");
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
marks.forEach((mark,i) => mark.onclick = () => select(i));
stars.forEach((s,i) => s.onclick = () => {
	if (group(active) === i && pages.filter((_,j)=>group(j)===i).length===1) { pages[active].click(); return; }
	const next = pages.findIndex((_,j) => j > active && group(j) === i);
	select(next < 0 ? pages.findIndex((_,j) => group(j) === i) : next);
});
document.querySelector<HTMLButtonElement>("#previous")!.onclick = () =>
	select(active - 1);
document.querySelector<HTMLButtonElement>("#next")!.onclick = () =>
	select(active + 1);
const controls = stage.querySelectorAll<HTMLButtonElement>("[data-zoom]");
for (const control of controls) {
	control.onclick = () => {
		const step = Number(control.dataset.zoom);
		zoom = step ? Math.max(.6,Math.min(2,zoom+.2*step)) : 1;
		controls[1].textContent = zoom.toFixed(1)+"×";
		sky.style.scale = String(zoom);
		render();
	};
}
toggle.onclick = () => pause(!paused);
reduce.onchange = () => pause(reduce.matches);
stage.onpointerdown = (e) => {
	if ((e.target as Element).closest("a,button,.identity,.panel,.tasks") || e.button !== 0)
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
	if ((e.target as Element).closest(".panel,.tasks")) return;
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
let initial = 0;
try {
	const path = sessionStorage.getItem("sky-article");
	initial = Math.max(0, pages.findIndex(a=>a.getAttribute("href")===path));
	sessionStorage.removeItem("sky-article");
} catch {}
if (pages.length) select(initial);

// Project streaks from the core only during navigation, without another canvas.
function travel(inbound:boolean) {
	const start = performance.now();
	function draw(now:number) {
		if (paused || reduce.matches || document.hidden) return;
		const progress = Math.min(1,(now-start)/(inbound ? 720 : 480));
		const zoom = inbound ? 1-progress : progress;
		const cx = w * (w <= 800 ? .5 : .7);
		const cy = h * (w <= 800 ? .39 : .49);
		render();
		ctx.strokeStyle = "#d7e4ff";
		for (const star of dust.slice(0,450)) {
			const x = star.x*w-cx, y = star.y*h-cy;
			const k = .18 + zoom*zoom*(1+star.d);
			ctx.globalAlpha = Math.sin(progress*Math.PI)*(.2+star.d*.68);
			ctx.beginPath();
			ctx.moveTo(cx+x*k,cy+y*k);
			ctx.lineTo(cx+x*k*(1+zoom*.43),cy+y*k*(1+zoom*.43));
			ctx.stroke();
		}
		ctx.globalAlpha = 1;
		if (progress<1) requestAnimationFrame(draw);
	}
	requestAnimationFrame(draw);
}
function arrive() {
	stage.classList.remove("departing");
	if (paused || !visible || reduce.matches) return;
	travel(true);
	for (const layer of stage.querySelectorAll("#galaxy.live, #cosmos, .sky")) {
		layer.animate([{scale:"1.65",opacity:0},{scale:"1",opacity:1}],{duration:780,easing:"cubic-bezier(.2,.8,.2,1)"});
	}
}
if (initial || document.referrer.startsWith(location.origin+"/posts/")) arrive();
window.addEventListener("pageshow", event => {
	if(event.persisted) { arrive(); resize(); wake(); }
});
stage.querySelectorAll<HTMLAnchorElement>(".feature a").forEach((link) => {
	link.addEventListener("click",event=>{
		if(event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button) return;
		try {sessionStorage.setItem("sky-article",link.getAttribute("href")!)} catch {}
		if (paused || reduce.matches) return;
		event.preventDefault();
		if(stage.classList.contains("departing")) return;
		stage.classList.add("departing");
		travel(false);
		window.setTimeout(()=>location.assign(link.href),480);
	});
});
document.fonts.ready.then(resize);
export {};
