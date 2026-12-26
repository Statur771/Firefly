const desk = document.querySelector<HTMLElement>(".station")!;
const tasks = desk.querySelector<HTMLElement>(".tasks")!;
const panels = [...desk.querySelectorAll<HTMLElement>(".panel")];
const get = (id: string) => document.getElementById("panel-" + id)!;
const terminal = get("shell").querySelector("input")!;
const log = get("shell").querySelector("pre")!;
const catalog = get("logs").querySelector<HTMLElement>(".catalog")!;
const reader = get("logs").querySelector<HTMLElement>(".reader")!;
const frame = reader.querySelector("iframe")!;
const articles = [
	...catalog.querySelectorAll<HTMLAnchorElement>("[data-read]"),
];
// The embedded reader uses same-origin pages. Only the path and scroll ratio
// are kept locally, with a separate text size preference.
const sizeButton = reader.querySelector<HTMLButtonElement>("[data-size]")!;
let scaleIndex = 0;
const fontSizes = [16, 18, 20];
try {
	scaleIndex = Number(localStorage.getItem("statur-reader-size")) || 0;
} catch {}
if (!fontSizes[scaleIndex]) scaleIndex = 0;
const savedPosition = (url: string) => {
	try {
		return Number(localStorage.getItem("statur-read:" + url)) || 0;
	} catch {
		return 0;
	}
};
function showPosition(link: HTMLAnchorElement, position: number) {
	link.querySelector(".history-label")!.textContent =
		position >= 0.98
			? "已读完"
			: position > 0.02
				? "读到 " + Math.round(position * 100) + "%"
				: "";
}
for (const link of articles) showPosition(link, savedPosition(link.pathname));
function setSize() {
	frame.contentDocument?.documentElement.style.setProperty(
		"--reader-size",
		fontSizes[scaleIndex] + "px",
	);
	sizeButton.textContent = "Aa · " + fontSizes[scaleIndex];
}
sizeButton.onclick = () => {
	scaleIndex = (scaleIndex + 1) % fontSizes.length;
	setSize();
	try {
		localStorage.setItem("statur-reader-size", String(scaleIndex));
	} catch {}
};
let save = () => {};
frame.addEventListener("load", () => {
	const doc = frame.contentDocument;
	const win = frame.contentWindow;
	if (!doc || !win || !doc.querySelector("article")) return;
	const link = articles.find((a) => a.pathname === doc.location.pathname);
	if (!link) return;
	setSize();
	doc.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
		if (!a.getAttribute("href")?.startsWith("#") && !a.target)
			a.target = "_top";
	});
	const root = doc.documentElement;
	const height = () => Math.max(0, root.scrollHeight - root.clientHeight);
	const pos = savedPosition(link.pathname);
	if (pos > 0 && pos < 0.98)
		win.scrollTo({ top: height() * pos, behavior: "instant" });
	let changed = false;
	let pending = 0;
	save = () => {
		clearTimeout(pending);
		if (!changed || !height()) return;
		const ratio = Math.min(1, Math.max(0, win.scrollY / height()));
		showPosition(link, ratio);
		try {
			localStorage.setItem("statur-read:" + link.pathname, String(ratio));
		} catch {}
		changed = false;
	};
	win.addEventListener(
		"scroll",
		() => {
			changed = true;
			clearTimeout(pending);
			pending = window.setTimeout(save, 240);
		},
		{ passive: true },
	);
	win.addEventListener("keydown", (e) => {
		if (e.key === "Escape") hide(get("logs"));
	});
});
window.addEventListener("pagehide", () => save());
const mobile = matchMedia("(max-width:800px)");
let layer = 5;
const key = (panel: HTMLElement) => panel.id.slice(6);
function update() {
	const top = panels
		.filter((p) => !p.hidden)
		.sort((a, b) => +b.style.zIndex - +a.style.zIndex)[0];
	for (const panel of panels) {
		const id = key(panel);
		panel.classList.toggle("foreground", panel === top);
		desk
			.querySelector('[data-launch="' + id + '"]')!
			.setAttribute("aria-expanded", String(!panel.hidden));
		const task = tasks.querySelector<HTMLButtonElement>(
			'[data-task="' + id + '"]',
		)!;
		task.hidden = !panel.hasAttribute("data-open");
		task.setAttribute("aria-pressed", String(panel === top));
	}
	desk.classList.toggle(
		"reading-mode",
		!!top &&
			(mobile.matches ||
				top.classList.contains("large") ||
				top.id === "panel-logs"),
	);
	tasks.hidden = !panels.some((p) => p.hasAttribute("data-open"));
}
function front(panel: HTMLElement) {
	if (mobile.matches) for (const p of panels) p.hidden = p !== panel;
	panel.hidden = false;
	panel.dataset.open = "";
	panel.style.zIndex = String(++layer);
	update();
}
function launch(id: string) {
	const panel = get(id);
	front(panel);
	(id === "shell" ? terminal : panel).focus({ preventScroll: true });
	const task = tasks.querySelector<HTMLElement>('[data-task="' + id + '"]')!;
	tasks.scrollLeft =
		task.offsetLeft - Math.max(0, tasks.clientWidth - task.offsetWidth) / 2;
}
function hide(panel: HTMLElement, close = false) {
	panel.hidden = true;
	if (close) {
		delete panel.dataset.open;
		panel.classList.remove("large");
		panel.querySelector("[data-max]")!.setAttribute("aria-label", "最大化");
		panel.style.removeProperty("left");
		panel.style.removeProperty("top");
		if (key(panel) === "logs") back();
	}
	update();
	(
		desk.querySelector<HTMLElement>(".foreground") ||
		desk.querySelector<HTMLElement>('[data-launch="' + key(panel) + '"]')
	)?.focus({ preventScroll: true });
}
function back() {
	save();
	save = () => {};
	reader.hidden = true;
	catalog.hidden = false;
	frame.removeAttribute("src");
}
function read(link: HTMLAnchorElement) {
	save();
	save = () => {};
	launch("logs");
	catalog.hidden = true;
	reader.hidden = false;
	reader.querySelector("a")!.href = link.href;
	frame.src = link.href + "?reader";
}
const randomPost = () =>
	read(articles[Math.floor(Math.random() * articles.length)]);
desk
	.querySelectorAll<HTMLElement>("[data-launch]")
	.forEach((b) => (b.onclick = () => launch(b.dataset.launch!)));
tasks.querySelectorAll<HTMLElement>("button").forEach(
	(b) =>
		(b.onclick = () => {
			const p = get(b.dataset.task!);
			if (p.classList.contains("foreground")) hide(p);
			else launch(key(p));
		}),
);
function move(p: HTMLElement, x: number, y: number) {
	p.style.left =
		Math.max(6, Math.min(desk.clientWidth - p.offsetWidth - 6, x)) + "px";
	p.style.top =
		Math.max(86, Math.min(desk.clientHeight - p.offsetHeight - 84, y)) + "px";
}
panels.forEach((panel, i) => {
	panel.style.setProperty("--n", String(i));
	panel.addEventListener("pointerdown", () => {
		if (!panel.classList.contains("foreground")) front(panel);
	});
	panel.addEventListener("focusin", () => {
		if (!panel.classList.contains("foreground")) front(panel);
	});
	panel.querySelector<HTMLButtonElement>("[data-close]")!.onclick = () =>
		hide(panel, true);
	panel.querySelector<HTMLButtonElement>("[data-min]")!.onclick = () =>
		hide(panel);
	const max = panel.querySelector<HTMLButtonElement>("[data-max]")!;
	max.onclick = () => {
		max.setAttribute(
			"aria-label",
			panel.classList.toggle("large") ? "还原" : "最大化",
		);
		update();
	};
	const bar = panel.querySelector<HTMLElement>(".rail")!;
	bar.ondblclick = (e) => {
		if (!mobile.matches && !(e.target as Element).closest("button"))
			max.click();
	};
	bar.onpointerdown = (e) => {
		if (
			mobile.matches ||
			panel.classList.contains("large") ||
			e.button ||
			(e.target as Element).closest("button")
		)
			return;
		const dx = e.clientX - panel.offsetLeft,
			dy = e.clientY - panel.offsetTop;
		bar.setPointerCapture(e.pointerId);
		bar.onpointermove = (ev) => move(panel, ev.clientX - dx, ev.clientY - dy);
		bar.onlostpointercapture = () => (bar.onpointermove = null);
	};
});
addEventListener("resize", () => {
	const top = desk.querySelector<HTMLElement>(".foreground");
	if (mobile.matches && top) front(top);
	for (const p of panels) {
		if (mobile.matches || p.hidden) {
			p.style.removeProperty("left");
			p.style.removeProperty("top");
		} else if (p.style.left) move(p, p.offsetLeft, p.offsetTop);
	}
});
document.addEventListener("keydown", (e) => {
	if (
		e.key === "Escape" &&
		!e.defaultPrevented &&
		!desk.classList.contains("observing")
	) {
		const top = desk.querySelector<HTMLElement>(".foreground");
		if (top) hide(top);
	}
});
catalog.querySelector("input")!.oninput = (e) => {
	const q = (e.target as HTMLInputElement).value.toLowerCase().trim();
	articles.forEach(
		(a) =>
			(a.hidden = !(a.textContent + " " + a.dataset.keywords)
				.toLowerCase()
				.includes(q)),
	);
	catalog.querySelector("p")!.hidden = articles.some((a) => !a.hidden);
};
articles.forEach(
	(a) =>
		(a.onclick = (e) => {
			if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
			e.preventDefault();
			read(a);
		}),
);
reader.querySelector("button")!.onclick = back;
const observe = () =>
	desk.querySelector<HTMLButtonElement>(".scope-switch")!.click();
for (const b of desk.querySelectorAll<HTMLButtonElement>("[data-explore]"))
	b.onclick = () => {
		for (const p of panels) if (!p.hidden) hide(p);
		observe();
	};
desk.querySelector<HTMLButtonElement>("[data-random]")!.onclick = randomPost;
const tips = [
	"按 / 搜索全站。输入一段正文里的话也能找到文章。",
	"点一次星团看摘要，再点选中的星团就能读文章。",
	"在终端输入 random，我会帮你抽一篇文章。",
	"打开星际档案，旧版小岛上的猫还在等你。",
	"点倍率数字就能回到原来的视野。",
];
let tip = 0;
get("guide").querySelector("h2")!.textContent =
	(new Date().getHours() < 6
		? "夜深了"
		: new Date().getHours() < 18
			? "你好"
			: "晚上好") + "，我是小弦。";
desk.querySelector<HTMLButtonElement>("[data-tip]")!.onclick = () =>
	(get("guide").querySelector("p")!.textContent = tips[tip++ % tips.length]);
for (const command of get("shell").querySelectorAll<HTMLButtonElement>(
	"[data-cmd]",
)) {
	command.onclick = () => {
		terminal.value = command.dataset.cmd!;
		terminal.form!.requestSubmit();
	};
}
const history: string[] = [];
let cursor = 0;
terminal.onkeydown = (e) => {
	if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
	e.preventDefault();
	cursor = Math.min(
		history.length,
		Math.max(0, cursor + (e.key === "ArrowUp" ? -1 : 1)),
	);
	terminal.value = history[cursor] || "";
};
terminal.form!.onsubmit = (e) => {
	e.preventDefault();
	const cmd = terminal.value.trim().toLowerCase();
	terminal.value = "";
	if (!cmd) return;
	history.push(cmd);
	cursor = history.length;
	let answer = "";
	switch (cmd) {
		case "clear":
			log.textContent = "";
			return;
		case "help":
			answer =
				"ls 日志列表 · read 1 阅读第一篇\nrandom 随机阅读 · sky 全景观测\nzoom 放大 · reset 还原倍率\nlogs 日志 · radio 通讯 · vault 档案\nhistory 航行记录 · guide 助手 · clear 清屏";
			break;
		case "ls":
			answer = articles
				.map((a, i) => i + 1 + "  " + a.querySelector("strong")!.textContent)
				.join("\n");
			break;
		case "random":
			randomPost();
			break;
		case "sky":
			observe();
			break;
		case "zoom":
		case "reset":
			desk
				.querySelector<HTMLButtonElement>(
					cmd === "zoom" ? '[data-zoom="1"]' : '[data-zoom="0"]',
				)!
				.click();
			break;
		case "logs":
		case "radio":
		case "vault":
		case "history":
		case "guide":
			launch(cmd);
			break;
		default: {
			const n = Number(/^read (\d+)$/.exec(cmd)?.[1]);
			if (articles[n - 1]) read(articles[n - 1]);
			else answer = "未找到这条指令，输入 help 查看列表。";
		}
	}
	log.textContent = (log.textContent + "\n❯ " + cmd + "\n" + answer).slice(
		-6000,
	);
	log.parentElement!.scrollTop = log.parentElement!.scrollHeight;
};
export {};
