const art = document.querySelector(".art"),
	toggle = document.querySelector("#toggle");
toggle.onclick = () => {
	const on = art.classList.toggle("plan");
	toggle.textContent = on ? "收起构造线" : "显示构造线";
	toggle.setAttribute("aria-pressed", String(on));
};
art.onpointermove = (e) => {
	const r = art.getBoundingClientRect();
	art.style.setProperty(
		"--x",
		((e.clientX - r.left) / r.width - 0.5) * 14 + "px",
	);
	art.style.setProperty(
		"--y",
		((e.clientY - r.top) / r.height - 0.5) * 10 + "px",
	);
};
art.onpointerleave = () => art.removeAttribute("style");
const dial = art.querySelector(".dial"),
	motion = document.querySelector(".motion"),
	reduce = matchMedia("(prefers-reduced-motion:reduce)");
let paused = false,
	visible = true,
	spin = 0,
	frame = 0,
	last = 0,
	elapsed = 0;
const degree = art.querySelector(".degree"),
	orbits = [...art.querySelectorAll(".sat")].map((g) => ({
		rx: +g.dataset.rx,
		ry: +g.dataset.ry,
		speed: +g.dataset.speed,
		dots: [...g.children],
	}));
function paint() {
	for (const { rx, ry, speed, dots } of orbits) {
		const angle = (elapsed * 2 * Math.PI) / speed + (speed > 0 ? 0.42 : 3.3);
		dots.forEach((dot, i) => {
			const a = angle - (i === 12 ? 0 : i) * 0.042 * Math.sign(speed);
			dot.setAttribute(
				"transform",
				"translate(" +
					(rx * Math.cos(a)).toFixed(2) +
					" " +
					(ry * Math.sin(a)).toFixed(2) +
					")",
			);
		});
	}
	degree.textContent = ((elapsed * 40) % 360).toFixed(1).padStart(5, "0") + "°";
}
function tick(t) {
	if (last) elapsed += (t - last) / 1000;
	last = t;
	paint();
	frame = requestAnimationFrame(tick);
}
function refreshDial() {
	cancelAnimationFrame(frame);
	last = 0;
	const stop = paused || reduce.matches || document.hidden || !visible;
	art.classList.toggle("paused", stop);
	if (!stop) frame = requestAnimationFrame(tick);
	motion.textContent = paused ? "▶ 播放" : "Ⅱ 暂停";
	dial.disabled = false;
}
motion.onclick = () => {
	paused = !paused;
	refreshDial();
};
const picks = [...document.querySelectorAll(".story a")];
const picked = document.querySelector(".picked");
let pick = 0;
document.querySelector(".select-route").onclick = () => dial.click();
dial.onclick = () => {
	if (picks.length) {
		pick = (pick + 1) % picks.length;
		picked.href = picks[pick].href;
		picked.textContent = picks[pick].querySelector("h2").textContent + "　→";
		if (!reduce.matches)
			picked.animate(
				[
					{ opacity: 0.25, transform: "translateY(6px)" },
					{ opacity: 1, transform: "none" },
				],
				{ duration: 350 },
			);
	}
	if (paused) {
		paused = false;
		refreshDial();
	}
	dial.style.setProperty("--spin", (spin += 360) + "deg");
};
dial.addEventListener("pointermove", (e) => {
	if (e.pointerType === "touch" || paused) return;
	const r = dial.getBoundingClientRect();
	dial.style.setProperty(
		"--turn",
		((e.clientX - r.left) / r.width - 0.5) * 78 + "deg",
	);
});
dial.onpointerleave = () => dial.style.removeProperty("--turn");
new IntersectionObserver(([entry]) => {
	visible = entry.isIntersecting;
	refreshDial();
}).observe(art);
document.addEventListener("visibilitychange", refreshDial);
reduce.addEventListener("change", refreshDial);
paint();
refreshDial();
// Each assembly wraps live components so their underlying motion never resets.
const introButton = art.querySelector(".replay"),
	instrument = dial.querySelector(".ink>g");
const elements = Array.from(instrument.children);
const stages = [
	[0, 1, 0, 550, "scale(.03)"],
	[2, 3, 90, 770, "rotate(-42deg) scale(.28)"],
	[4, 5, 160, 680, "scale(1.24)"],
	[6, 6, 210, 900, "rotate(90deg) scale(.68)"],
	[7, 7, 260, 1080, "rotate(-135deg) scale(1.1)"],
	[8, 8, 330, 1100, "rotate(160deg) scale(.45)"],
	[9, 10, 350, 800, "rotate(-64deg) scale(.04)"],
	[11, 11, 730, 600, "translate(28px,-24px)"],
	[12, 13, 700, 890, "rotate(-75deg) scale(.35)"],
	[14, 14, 760, 1210, "rotate(205deg) scale(.1)"],
	[15, 16, 940, 1000, "rotate(96deg) scale(.38)"],
	[17, 19, 0, 720, "rotate(-180deg) scale(.12)"],
	[20, 20, 1040, 830, "translate(100px,-60px) scale(.55)"],
	[21, 21, 1140, 790, "translate(-105px,64px) scale(.55)"],
	[22, 22, 1550, 480, "translate(0,6px)"],
].map(([first, end, delay, duration, from]) => {
	const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
	instrument.insertBefore(g, elements[first]);
	g.append(...elements.slice(first, end + 1));
	return { g, delay, duration, from };
});
let sequence = [];
function finishIntro() {
	sequence.forEach((a) => a.cancel());
	sequence = [];
	introButton.textContent = "↻ 重播开场";
	art.classList.remove("starting");
}
function playIntro() {
	if (reduce.matches || !instrument.animate) return;
	if (art.classList.contains("plan")) toggle.click();
	if (paused) {
		paused = false;
		refreshDial();
	}
	art.classList.add("starting");
	introButton.textContent = "跳过开场 ›";
	sequence = stages.map(({ g, delay, duration, from }) =>
		g.animate(
			[
				{ opacity: 0, transform: from },
				{ opacity: 1, offset: 0.72, transform: "rotate(0deg) scale(1.025)" },
				{ opacity: 1, transform: "none" },
			],
			{
				duration,
				delay,
				fill: "backwards",
				easing: "cubic-bezier(.24,.68,.28,1)",
			},
		),
	);
	const end = sequence.at(-1);
	end.onfinish = () => {
		if (sequence.includes(end)) finishIntro();
	};
}

for (const control of [motion, toggle, dial])
	control.addEventListener("click", finishIntro, true);
reduce.addEventListener("change", finishIntro);
const gate = document.querySelector("#gate"),
	step = gate.querySelector(".step"),
	counter = gate.querySelector(".counter");
const optic = gate.querySelector("canvas"),
	ctx = optic.getContext("2d"),
	sweep = gate.querySelector(".sweep"),
	target = gate.querySelector(".target");
const statusLines = gate.querySelectorAll(".sysright div"),
	wave = gate.querySelector(".pulse");
wave.innerHTML = "<b></b>".repeat(32);
const tau = Math.PI * 2,
	unit = (x) => Math.max(0, Math.min(1, x)),
	ease = (x) => 1 - (1 - unit(x)) ** 3;
let gateFrame = 0,
	iris;
function makeIris() {
	const plate = document.createElement("canvas");
	plate.width = plate.height = 1000;
	const c = plate.getContext("2d");
	c.translate(500, 500);
	const glow = c.createRadialGradient(0, 0, 100, 0, 0, 480);
	["#181c26", "#f5f3ec", "#4c79ff", "#143fc6", "#112356"].forEach((v, i) =>
		glow.addColorStop([0, 0.08, 0.35, 0.8, 1][i], v),
	);
	c.fillStyle = glow;
	c.fillRect(-500, -500, 1000, 1000);
	let seed = 61;
	const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	for (let i = 0; i < 3900; i++) {
		const a = rand() * tau,
			base = 105 + rand() * 130,
			len = 60 + rand() * 200;
		c.rotate(a);
		c.beginPath();
		c.moveTo(base, 0);
		c.bezierCurveTo(
			base + len * 0.38,
			Math.sin(22 * a) * 24,
			base + len * 0.6,
			rand() * 38 - 17,
			base + len,
			Math.cos(a * 16) * 17,
		);
		c.strokeStyle = i % 3 ? "#f2f6ff" : "#001750";
		c.globalAlpha = 0.08 + rand() * 0.48;
		c.lineWidth = 0.35 + rand() * 1.85;
		c.stroke();
		c.rotate(-a);
	}
	return plate;
}

const knob = gate.querySelector(".optic");
let bearing = 315,
	goal = 45,
	unlocked = 0,
	dragId = null;
const gap = () => Math.abs(((bearing - goal + 540) % 360) - 180);
function adjust(value) {
	if (unlocked || !gate.open) return;
	bearing = (Math.round(value) + 360) % 360;
	if (gap() <= 9) {
		bearing = goal;
		unlocked = performance.now();
	}
	knob.setAttribute("aria-valuenow", String(bearing));
	knob.setAttribute("aria-valuetext", bearing + " 度，目标 " + goal + " 度");
}
function trackPointer(e) {
	const box = knob.getBoundingClientRect();
	const x = e.clientX - box.left - box.width / 2,
		y = e.clientY - box.top - box.height / 2;
	if (Math.hypot(x, y) < box.width * 0.13) return;
	adjust((Math.atan2(x, -y) * 360) / tau);
}
knob.onpointerdown = (e) => {
	if (!e.isPrimary || e.button !== 0) return;
	knob.setPointerCapture(e.pointerId);
	dragId = e.pointerId;
	trackPointer(e);
};
knob.onpointermove = (e) => {
	if (e.pointerId === dragId) trackPointer(e);
};
knob.onlostpointercapture = () => {
	dragId = null;
};
gate.onkeydown = (e) => {
	if (!["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(e.key))
		return;
	e.preventDefault();
	adjust(bearing + (["ArrowLeft", "ArrowDown"].includes(e.key) ? -15 : 15));
};
function renderEye(ms, granted, since) {
	const c = ctx,
		t = ms / 1000,
		show = ease(t / 0.58),
		release = ease(since / 650),
		pulse = ease(since / 180) - ease((since - 200) / 580);
	const accent = granted ? "#143fc6" : "#df451b";
	c.setTransform(2, 0, 0, 2, 600, 600);
	c.clearRect(-300, -300, 600, 600);
	c.scale(0.65 + 0.35 * show, 0.65 + 0.35 * show);
	c.globalAlpha = show;
	function arc(r, start, end, color, width = 1) {
		c.beginPath();
		c.arc(0, 0, r, start, end);
		c.lineWidth = width;
		c.strokeStyle = color;
		c.stroke();
	}
	function ring(r, color, w) {
		arc(r, 0, tau, color, w);
	}
	c.save();
	c.rotate(t * 0.13);
	c.beginPath();
	c.arc(0, 0, 152, 0, tau);
	c.clip();
	c.drawImage(iris, -157, -157, 314, 314);
	c.restore();
	for (let i = 0; i < 3; i++) {
		c.save();
		c.rotate(
			(i === 1 ? -1 : 1) *
				(t * 0.19 + (1 - ease((t - i * 0.1) / 0.88)) * 2.8 + release * 1.4),
		);
		const r = [169, 209, 260][i];
		ring(r, "#143fc684");
		for (let j = 0; j < 120; j++) {
			c.rotate(tau / 120);
			c.fillStyle = j % 5 ? "#143fc68a" : "#181c26";
			c.fillRect(r + 2, -0.62, j % 5 ? 3 : j % 15 ? 8 : 15, 1.24);
		}
		for (let j = 0; j < 4; j++) {
			let a = (j * tau) / 4;
			arc(
				r - 4,
				a,
				a + 0.39,
				i === 1 ? "#143fc685" : "#143fc6",
				i === 1 ? 4 : 2,
			);
		}
		c.restore();
	}
	for (let i = 0; i < 12; i++) {
		c.save();
		c.rotate((i * tau) / 12);
		c.translate(0, -release * 32);
		arc(233, -1.79, -1.35, "#143fc61e", 18);
		arc(242, -1.77, -1.36, "#143fc68a");
		c.fillStyle = "#181c26";
		c.font = "11px monospace";
		c.textAlign = "center";
		c.fillText(String(i * 30).padStart(3, "0"), 0, -229);
		if (granted && i % 3 === 0) {
			c.fillStyle = accent;
			c.beginPath();
			c.moveTo(0, -189);
			c.lineTo(-6, -201);
			c.lineTo(6, -201);
			c.fill();
		}
		c.restore();
	}
	if (!granted) {
		const rad = (angle) => (angle * tau) / 360 - Math.PI / 2;
		const delta = ((goal - bearing + 540) % 360) - 180;
		arc(
			263,
			rad(delta > 0 ? bearing : goal),
			rad(delta > 0 ? goal : bearing),
			"#143fc64d",
			8,
		);
		arc(263, rad(goal - 9), rad(goal + 9), "#ef4c24", 21);
		c.save();
		c.rotate(rad(goal));
		c.fillStyle = "#fff";
		c.fillRect(253, -1.5, 20, 3);
		c.restore();
		c.save();
		c.rotate(rad(bearing));
		c.fillStyle = "#143fc6";
		c.beginPath();
		c.moveTo(190, 0);
		c.lineTo(260, -14);
		c.lineTo(260, 14);
		c.fill();
		c.beginPath();
		c.arc(263, 0, 20, 0, tau);
		c.fill();
		c.strokeStyle = "#fff";
		c.lineWidth = 3;
		c.stroke();
		c.fillStyle = "#fff";
		c.fillRect(256, -6, 3, 12);
		c.fillRect(264, -6, 3, 12);
		c.restore();
	}
	const pupil = 45 + Math.sin(t * 5) * 4 + 22 * (1 - show) + release * 46;
	c.beginPath();
	c.arc(0, 0, pupil, 0, tau);
	c.fillStyle = "#f5f3ec";
	c.fill();
	c.shadowColor = accent;
	c.shadowBlur = 5 + 15 * pulse;
	ring(pupil, accent, 2.2);
	ring(153, accent, 1 + pulse * 3);
	c.shadowBlur = 0;
	ring(pupil + 6, "#143fc6ab");
	ring(120, "#eaefff88");
	c.strokeStyle = accent;
	c.lineWidth = 3;
	c.beginPath();
	if (granted) {
		c.moveTo(-18, 0);
		c.lineTo(-5, 13);
		c.lineTo(20, -14);
	} else {
		c.moveTo(-9, 0);
		c.lineTo(9, 0);
		c.moveTo(0, -9);
		c.lineTo(0, 9);
	}
	c.stroke();
}
function dismiss() {
	cancelAnimationFrame(gateFrame);
	dragId = null;
	if (gate.open) gate.close();
	gate.classList.remove("granted");
	gate.style.maskImage = "";
}
function authorize() {
	if (reduce.matches || !gate.showModal || !ctx) return;
	finishIntro();
	iris ||= makeIris();
	if (art.classList.contains("plan")) toggle.click();
	gate.showModal();
	unlocked = 0;
	goal = [45, 120, 225, 300][Math.floor(Math.random() * 4)];
	adjust(goal - 90);
	const start = performance.now();
	let previous = -1,
		lastDraw = -100;
	function advance(now) {
		const ms = Math.max(0, now - start),
			since = unlocked ? Math.max(0, now - unlocked) : 0,
			phase = unlocked ? 3 : ms < 320 ? 0 : ms < 650 ? 1 : 2,
			ok = phase === 3;
		if (phase !== previous) {
			previous = phase;
			gate.classList.toggle("granted", ok);
			step.textContent = [
				"建立连接",
				"识别访问者",
				"拖动蓝色指针，对准橙色标记",
				"访客权限已确认",
			][phase];
			gate.querySelector(".code").textContent = [
				"INITIALIZING",
				"VISITOR IDENTIFICATION",
				"ALIGN  /  ←  →",
				"ACCESS GRANTED",
			][phase];
			target.style.inset = ["9%", "21%", "31%", "37%"][phase];
			statusLines.forEach(
				(el, i) =>
					(el.className = i < phase ? "done" : i === phase ? "active" : ""),
			);
		}
		if (now - lastDraw < 32) {
			gateFrame = requestAnimationFrame(advance);
			return;
		}
		const progress = 1 - gap() / 180;
		counter.textContent = ok ? "READ ONLY" : bearing + "°  /  " + goal + "°";
		gate.querySelector(".trackbar").style.setProperty("--progress", progress);
		sweep.style.opacity = phase === 1 ? "1" : "0";
		sweep.style.top = 50 - 26 * Math.cos(((ms - 320) / 330) * Math.PI) + "%";
		for (let i = 0; i < 32; i++)
			wave.children[i].style.height =
				(ok
					? 4
					: 3 +
						Math.abs(Math.sin(ms * 0.008 + i * 0.42) * Math.cos(i * 0.3)) *
							22) + "px";
		renderEye(ms, ok, since);
		lastDraw = now;
		if (since > 680) {
			const r = unit((since - 680) / 520) ** 2 * 80;
			gate.style.maskImage =
				"radial-gradient(circle at 50% 43%,transparent " +
				r +
				"vmax,black " +
				(r + 1) +
				"vmax)";
		}
		if (since >= 1200) {
			dismiss();
			playIntro();
			return;
		}
		gateFrame = requestAnimationFrame(advance);
	}
	advance(start);
}
gate.querySelector(".bypass").onclick = dismiss;
gate.oncancel = (e) => {
	e.preventDefault();
	dismiss();
};
reduce.addEventListener("change", dismiss);
introButton.onclick = () => (sequence.length ? finishIntro() : authorize());
let seen = false;
try {
	const key = "statur-access-v4:" + location.pathname;
	seen = sessionStorage.getItem(key) === "1";
	if (!reduce.matches) sessionStorage.setItem(key, "1");
} catch {}
if (!seen && !location.hash) authorize();
