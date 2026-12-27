// Global Folio UI Controller:
// - Obsidian <-> Paper Polarity Sync (CSS + Expressive Code + WebGL2)
// - Blueprint Drafting Grid (Shortcut: B)
// - Ctrl+K / "/" Command Palette (zero keystroke leak!)
// - Four-Corner Damped Reticle Pointer ([data-cursor])
// - On-Demand Deterministic Rhine Boot Verification
// - Live RA/DEC Telemetry & Scroll Millimeter Needle

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

// 1. Dynamic uUIColor Ambient Sync
export function setGlobalTint(hex: string): void {
	root.style.setProperty("--f-nav-tint", hex);
	window.__folioGL?.setTint(hex);
	const dot = document.querySelector<HTMLElement>("#f-tint-dot");
	const label = document.querySelector<HTMLElement>("#f-tint-hex");
	if (dot) dot.style.background = hex;
	if (label) label.textContent = hex.toUpperCase();
}

document.querySelectorAll<HTMLElement>("[data-tint]").forEach((el) => {
	el.addEventListener("mouseenter", () => {
		const c = el.dataset.tint;
		if (c) setGlobalTint(c);
	});
});

// 2. Polarity Toggle (Obsidian <-> Archival Paper)
const polarityBtns = document.querySelectorAll<HTMLButtonElement>("[data-polarity-toggle]");
function syncPolarityUI() {
	const isPaper = root.dataset.polarity === "paper";
	root.dataset.theme = isPaper ? "one-light" : "one-dark-pro";
	window.__folioGL?.setPaper(isPaper);
	for (const btn of polarityBtns) {
		btn.textContent = isPaper ? "黑曜" : "石纸";
		const aria = isPaper ? "切换至深空黑曜模式" : "切换至档案石纸模式";
		btn.setAttribute("aria-label", aria);
		btn.setAttribute("title", aria);
		btn.setAttribute("aria-pressed", String(isPaper));
	}
}
export function togglePolarity(): void {
	const next = root.dataset.polarity === "paper" ? "obsidian" : "paper";
	root.dataset.polarity = next;
	try {
		localStorage.setItem("statur-polarity", next);
	} catch {}
	syncPolarityUI();
}
for (const btn of polarityBtns) btn.addEventListener("click", togglePolarity);
syncPolarityUI();

// 3. Blueprint Drafting Mode (Shortcut: B)
const bpBtns = document.querySelectorAll<HTMLButtonElement>("[data-blueprint-toggle]");
function toggleBlueprint() {
	const on = root.classList.toggle("blueprint");
	for (const btn of bpBtns) {
		btn.classList.toggle("is-on", on);
		btn.setAttribute("aria-pressed", String(on));
	}
}
for (const btn of bpBtns) btn.addEventListener("click", toggleBlueprint);

// 4. Mobile Navigation Drawer
const drawer = document.querySelector<HTMLElement>("#f-mobile-drawer");
const menuBtn = document.querySelector<HTMLButtonElement>("#f-menu-btn");
function setDrawer(open: boolean) {
	if (!drawer || !menuBtn) return;
	drawer.hidden = !open;
	menuBtn.setAttribute("aria-expanded", String(open));
	menuBtn.textContent = open ? "CLOSE ×" : "MENU ≡";
}
menuBtn?.addEventListener("click", () => setDrawer(Boolean(drawer?.hidden)));
drawer?.querySelectorAll("a").forEach((a) => {
	a.addEventListener("click", () => setDrawer(false));
});

// 5. Replayable Rhine Deterministic Boot Overlay
const bootEl = document.querySelector<HTMLElement>("#folio-boot");
let bootTimers: number[] = [];
function closeBoot() {
	for (const id of bootTimers) clearTimeout(id);
	bootTimers = [];
	if (!bootEl) return;
	bootEl.classList.remove("is-fading");
	bootEl.hidden = true;
}
function playBoot() {
	if (!bootEl) return;
	closeBoot();
	bootEl.hidden = false;
	const step = bootEl.querySelector<HTMLElement>("#boot-step")!;
	const main = bootEl.querySelector<HTMLElement>("#boot-main")!;
	const bar = bootEl.querySelector<HTMLElement>("#boot-bar")!;
	const prog = bootEl.querySelector<HTMLElement>("#boot-prog")!;
	step.textContent = "ACCESS PERMISSION REQUIRED";
	main.textContent = "SYNTHESIZE INFORMATION";
	bar.style.opacity = "0";
	prog.style.width = "18%";

	bootTimers.push(
		window.setTimeout(() => {
			step.textContent = "ID CONFIRMED : STATUR · REQUEST RECEIVED";
			main.textContent = "START PROCESSING...";
			prog.style.width = "58%";
		}, 620),
	);
	bootTimers.push(
		window.setTimeout(() => {
			step.textContent = "PERMISSION AUTHORIZED // ORBITAL SCAN OK";
			main.textContent = "WELCOME TO";
			bar.style.opacity = "1";
			prog.style.width = "100%";
		}, 1350),
	);
	bootTimers.push(
		window.setTimeout(() => {
			bootEl.classList.add("is-fading");
		}, 2250),
	);
	bootTimers.push(window.setTimeout(closeBoot, 2850));
}
document.querySelectorAll("[data-boot-trigger]").forEach((btn) => {
	btn.addEventListener("click", playBoot);
});
document.querySelector("#boot-skip")?.addEventListener("click", closeBoot);

// 6. Global Ctrl+K / "/" Command Palette (Deferred Focus — Zero Leaked "/")
const cmdDialog = document.querySelector<HTMLDialogElement>("#folio-cmd");
const cmdInput = cmdDialog?.querySelector<HTMLInputElement>("input");
const cmdItems = cmdDialog
	? [...cmdDialog.querySelectorAll<HTMLElement>(".f-cmd-item")]
	: [];
let cmdSel = 0;
let cmdVisible = cmdItems;

function highlightCmd(idx: number) {
	if (!cmdVisible.length) return;
	cmdSel = (idx + cmdVisible.length) % cmdVisible.length;
	for (const el of cmdItems)
		el.classList.toggle("is-selected", el === cmdVisible[cmdSel]);
	cmdVisible[cmdSel].scrollIntoView({ block: "nearest" });
}

function filterCmd() {
	if (!cmdInput) return;
	const q = cmdInput.value.trim().toLowerCase();
	cmdVisible = cmdItems.filter((el) => {
		const text = (el.textContent + " " + (el.dataset.keys || "")).toLowerCase();
		el.hidden = !!q && !text.includes(q);
		return !el.hidden;
	});
	highlightCmd(0);
}

function openCmd() {
	if (!cmdDialog || !cmdInput) return;
	window.setTimeout(() => {
		if (!cmdDialog.open) cmdDialog.showModal();
		cmdInput.value = "";
		filterCmd();
		cmdInput.focus();
	}, 0);
}

document.querySelectorAll("[data-cmd-open]").forEach((btn) => {
	btn.addEventListener("click", (e) => {
		e.preventDefault();
		openCmd();
	});
});
cmdDialog?.querySelector("#f-cmd-close")?.addEventListener("click", () => cmdDialog.close());
cmdDialog?.addEventListener("click", (e) => {
	if (e.target === cmdDialog) cmdDialog.close();
});
cmdInput?.addEventListener("input", filterCmd);
cmdInput?.addEventListener("keydown", (e) => {
	if (e.isComposing) return;
	if (e.key === "Escape") {
		e.preventDefault();
		cmdDialog?.close();
	} else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
		e.preventDefault();
		highlightCmd(cmdSel + (e.key === "ArrowDown" ? 1 : -1));
	} else if (e.key === "Enter" && cmdVisible[cmdSel]) {
		e.preventDefault();
		cmdVisible[cmdSel].click();
	}
});

cmdItems.forEach((el) => {
	el.addEventListener("click", () => {
		const act = el.dataset.action;
		if (act === "polarity") togglePolarity();
		else if (act === "blueprint") toggleBlueprint();
		else if (act === "boot") playBoot();
		cmdDialog?.close();
	});
});

// Unified Global Keyboard Shortcuts
document.addEventListener(
	"keydown",
	(e) => {
		const typing = !!(e.target as Element)?.closest(
			"input,textarea,[contenteditable]",
		);
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
			e.preventDefault();
			e.stopPropagation();
			if (cmdDialog?.open) cmdDialog.close();
			else openCmd();
			return;
		}
		if (e.key === "Escape") {
			if (cmdDialog?.open) {
				e.preventDefault();
				cmdDialog.close();
			}
			setDrawer(false);
			closeBoot();
			return;
		}
		if (typing || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey)
			return;
		if (e.key === "/") {
			e.preventDefault();
			e.stopPropagation();
			const pageSearch = document.querySelector<HTMLInputElement>("#f-search-input");
			if (pageSearch) requestAnimationFrame(() => pageSearch.focus());
			else openCmd();
		} else if (e.key.toLowerCase() === "b") {
			toggleBlueprint();
		}
	},
	true,
);

// 7. Scroll Progress + Millimeter Needle + Live RA/DEC Telemetry
const readBar = document.querySelector<HTMLElement>("#f-read-bar");
const vertNeedle = document.querySelector<HTMLElement>(".f-vert-needle");
const vertPct = document.querySelector<HTMLElement>(".f-vert-pct");
const coordEl = document.querySelector<HTMLElement>("#f-hud-coord");

function updateScroll() {
	const max = Math.max(1, root.scrollHeight - innerHeight);
	const ratio = Math.min(1, Math.max(0, scrollY / max));
	if (readBar) readBar.style.transform = `scaleX(${ratio})`;
	if (vertNeedle) vertNeedle.style.top = `${(ratio * 100).toFixed(1)}%`;
	if (vertPct) vertPct.textContent = `${String(Math.round(ratio * 100)).padStart(2, "0")}%`;
}
addEventListener("scroll", updateScroll, { passive: true });
addEventListener("resize", updateScroll, { passive: true });
updateScroll();

window.addEventListener(
	"pointermove",
	(e: PointerEvent) => {
		if (!coordEl) return;
		const nx = e.clientX / Math.max(innerWidth, 1);
		const ny = e.clientY / Math.max(innerHeight, 1);
		const raH = String(Math.floor(nx * 23)).padStart(2, "0");
		const raM = String(Math.floor((nx * 59) % 60)).padStart(2, "0");
		const dec = Math.floor(45 - ny * 90);
		coordEl.textContent = `RA ${raH}h ${raM}m · DEC ${dec >= 0 ? "+" : ""}${dec}°`;
	},
	{ passive: true },
);

// 8. Scroll-Triggered Editorial Reveal
(() => {
	const targets = document.querySelectorAll<HTMLElement>(".f-reveal");
	if (!targets.length) return;
	if (reduce.matches || !("IntersectionObserver" in window)) {
		targets.forEach((el) => el.classList.add("is-in"));
		return;
	}
	const io = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					entry.target.classList.add("is-in");
					io.unobserve(entry.target);
				}
			}
		},
		{ rootMargin: "0px 0px -48px 0px", threshold: 0.05 },
	);
	targets.forEach((el) => io.observe(el));
})();

// 9. Four-Corner Damped Reticle Pointer (Desktop Fine Mouse)
(() => {
	const media = matchMedia(
		"(hover:hover) and (pointer:fine) and (min-width:921px) and (prefers-reduced-motion:no-preference)",
	);
	const layer = document.createElement("div");
	layer.id = "folio-reticle";
	layer.hidden = true;
	layer.setAttribute("aria-hidden", "true");
	const dot = document.createElement("i");
	const corners = Array.from({ length: 4 }, () => document.createElement("b"));
	const label = document.createElement("span");
	layer.append(...corners, dot, label);
	document.body.append(layer);

	let x = 0;
	let y = 0;
	let last = 0;
	let raf = 0;
	let pressed = false;
	let cur = [0, 0, 0, 0];
	let goal = [0, 0, 0, 0];
	const place = (a: number, b: number) => `translate3d(${a}px,${b}px,0)`;

	function draw(now: number) {
		raf = 0;
		const k = 1 - Math.exp(-Math.min(60, Math.max(1, now - last)) / 38);
		last = now;
		let moving = false;
		for (let i = 0; i < 4; i++) {
			const d = goal[i] - cur[i];
			if (Math.abs(d) > 0.22) moving = true;
			cur[i] += Math.abs(d) > 0.22 ? d * k : d;
		}
		const [l, t, r, b] = cur;
		corners.forEach((el, i) => {
			el.style.transform =
				place(
					Math.round(i === 1 || i === 2 ? r : l),
					Math.round(i >= 2 ? b : t),
				) + ` rotate(${i * 90}deg)`;
		});
		if (moving) raf = requestAnimationFrame(draw);
	}

	function hide() {
		root.classList.remove("reticle-on");
		layer.hidden = true;
		cancelAnimationFrame(raf);
		raf = 0;
	}

	function aim(node: EventTarget | null) {
		if (
			!media.matches ||
			!(node instanceof Element) ||
			document.querySelector("dialog[open]") ||
			!bootEl?.hidden ||
			node.closest(
				"input,textarea,select,iframe,.f-prose,.expressive-code,pre,code",
			)
		) {
			hide();
			return;
		}
		const target = node.closest<HTMLElement>(
			"a[href],button:not(:disabled),[role=button]",
		);
		const rect = target?.getBoundingClientRect();
		const lock =
			rect &&
			rect.width < Math.min(innerWidth * 0.72, 380) &&
			rect.height < 130;
		const pad = pressed ? 1 : 5;
		const rad = pressed ? 9 : target ? 16 : 12;
		goal = lock
			? [rect.left - pad, rect.top - pad, rect.right + pad, rect.bottom + pad]
			: [x - rad, y - rad, x + rad, y + rad];
		if (layer.hidden) {
			cur = [x - 12, y - 12, x + 12, y + 12];
			last = performance.now();
			layer.hidden = false;
			root.classList.add("reticle-on");
		}
		layer.classList.toggle("is-lock", !!target);
		dot.style.transform =
			place(Math.round(x), Math.round(y)) + (pressed ? " scale(.65)" : "");

		const txt =
			target?.getAttribute("data-cursor") ||
			(target?.tagName === "A"
				? target.getAttribute("href")?.startsWith("/posts/")
					? "READ  ↗"
					: target.getAttribute("target") === "_blank"
						? "EXT  ↗"
						: "GO  →"
				: target
					? "ACT"
					: "");
		label.hidden = !txt;
		if (txt) {
			label.textContent = txt;
			label.style.transform = place(
				x > innerWidth - 150 ? x - 140 : x + 16,
				y > innerHeight - 48 ? y - 36 : y + 18,
			);
		}
		if (!raf) raf = requestAnimationFrame(draw);
	}

	const onPointer = (e: PointerEvent) => {
		if (e.pointerType !== "mouse" || !media.matches || reduce.matches) {
			hide();
			return;
		}
		x = e.clientX;
		y = e.clientY;
		pressed = e.buttons === 1;
		aim(e.target);
	};
	for (const ev of ["pointermove", "pointerdown", "pointerup"] as const)
		document.addEventListener(ev, onPointer, { passive: true, capture: true });
	for (const ev of ["pointerleave", "visibilitychange"] as const)
		document.addEventListener(ev, hide);
	addEventListener("blur", hide);
	addEventListener("resize", hide);
})();
