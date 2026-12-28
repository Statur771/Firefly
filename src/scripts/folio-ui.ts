// Global Folio UI Controller (Persisted across Astro ClientRouter transitions):
// - Obsidian <-> Paper Polarity Sync (CSS + Expressive Code + WebGL2)
// - Smooth View Transition Lifecycle + Sliding Glass Nav Capsule + 3D Particle Morph Sync
// - Blueprint Drafting Grid (Shortcut: B)
// - Ctrl+K / "/" Command Palette (zero keystroke leak!)
// - Four-Corner Damped Reticle Pointer ([data-cursor])
// - Interactive Meridian S Identity Verification Launch Console
// - Live RA/DEC Telemetry & Scroll Millimeter Needle

import { rollMoon } from "./lunar-surface";
import type { SceneKey } from "@/scripts/folio-gl";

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

function bindPageTints() {
	document.querySelectorAll<HTMLElement>("main [data-tint]").forEach((el) => {
		if (el.dataset.tintBound) return;
		el.dataset.tintBound = "1";
		el.addEventListener("mouseenter", () => {
			const c = el.dataset.tint;
			if (c) setGlobalTint(c);
		});
	});
}
bindPageTints();

// Sliding Glass Capsule Indicator + Active Route Sync
const navPill = document.querySelector<HTMLElement>(".f-nav-pill");
const navSlider = document.querySelector<HTMLElement>("#f-nav-slider");
const navLinks = [...document.querySelectorAll<HTMLAnchorElement>(".f-nav-link")];

function syncNavActive(instant = false) {
	const path = location.pathname;
	let activeLink: HTMLAnchorElement | null = null;
	for (const link of navLinks) {
		const href = link.getAttribute("href") || "/";
		const active =
			href === "/"
				? path === "/"
				: path.startsWith(href) ||
					(href === "/tags/" && path.startsWith("/categories/"));
		if (active) {
			link.setAttribute("aria-current", "page");
			activeLink = link;
		} else {
			link.removeAttribute("aria-current");
		}
	}

	if (!navPill || !navSlider) return;
	if (!activeLink || window.innerWidth <= 920) {
		navSlider.classList.remove("is-ready");
		navPill.classList.remove("has-slider");
		return;
	}

	if (instant) navSlider.classList.add("is-instant");
	navPill.classList.add("has-slider");
	navSlider.style.width = `${activeLink.offsetWidth}px`;
	navSlider.style.transform = `translate3d(${activeLink.offsetLeft}px, 0, 0)`;
	navSlider.classList.add("is-ready");
	if (instant) {
		requestAnimationFrame(() => navSlider.classList.remove("is-instant"));
	}
}
syncNavActive(true);
window.addEventListener("resize", () => syncNavActive(true), { passive: true });

// 2. Polarity Toggle (Obsidian <-> Archival Paper)
const polarityBtns = document.querySelectorAll<HTMLButtonElement>("[data-polarity-toggle]");
function syncPolarityUI() {
	const isPaper = root.dataset.polarity === "paper";
	root.dataset.theme = isPaper ? "one-light" : "one-dark-pro";
	window.__folioGL?.setPaper(isPaper);
	for (const btn of polarityBtns) {
		const aria = isPaper ? "切换至深空黑曜模式" : "切换至档案石纸模式";
		btn.setAttribute("aria-label", aria);
		btn.setAttribute("title", aria);
		btn.setAttribute("aria-pressed", String(isPaper));
	}
}
let activeWipe: ViewTransition | undefined;
let targetDay: boolean | undefined;
function endWipe() {
 activeWipe?.skipTransition();
 activeWipe=undefined;
 targetDay=undefined;
 delete root.dataset.eclipse;
 root.style.removeProperty("--eclipse-origin");
 root.style.removeProperty("--eclipse-radius");
}
document.addEventListener("astro:before-preparation",endWipe);
export function togglePolarity(): void {
 const day=!(targetDay ?? (root.dataset.polarity==="paper"));
 const next=day?"paper":"obsidian";
 const sun=Array.from(polarityBtns).find(btn=>btn.offsetWidth)?.querySelector(".sun");
 const apply=()=>{
  root.dataset.polarity=next;
  try{ localStorage.setItem("statur-polarity",next); }catch{}
  syncPolarityUI();
  rollMoon(day,!reduce.matches);
 };
 endWipe();
 if(!sun||reduce.matches){apply();return}
 const rect=sun.getBoundingClientRect();
 const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
 const begin=()=>{
  window.__folioGL?.eclipse(x/innerWidth,1-y/innerHeight,day);
  apply();
 };
 if(!document.startViewTransition){begin();return}
 root.dataset.eclipse=day?"day":"night";
 root.style.setProperty("--eclipse-origin",x+"px "+y+"px");
 root.style.setProperty("--eclipse-radius",Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+"px");
 targetDay=day;
 const wipe=document.startViewTransition(()=>{if(activeWipe===wipe)begin()});
 activeWipe=wipe;
 wipe.ready.catch(()=>{});
 wipe.finished.then(()=>{if(activeWipe===wipe)endWipe()});
}
rollMoon(root.dataset.polarity==="paper",false);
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

// 5. Interactive Identity Verification Launch Console (Press-and-Hold / Space / Auto-Scan)
const bootEl = document.querySelector<HTMLElement>("#folio-boot");
const bootPad = document.querySelector<HTMLButtonElement>("#boot-pad");
const bootRing = document.querySelector<SVGCircleElement>("#boot-ring");
const bootPctEl = document.querySelector<HTMLElement>("#boot-pct");
const bootStepEl = document.querySelector<HTMLElement>("#boot-step");
const bootMainEl = document.querySelector<HTMLElement>("#boot-main");
const bootHintEl = document.querySelector<HTMLElement>("#boot-hint");
const bootProgEl = document.querySelector<HTMLElement>("#boot-prog");
const bootHashEl = document.querySelector<HTMLElement>("#boot-hash");
const bootStampText = document.querySelector<HTMLElement>("#boot-stamp-text");
const bootCallsign = document.querySelector<HTMLInputElement>("#boot-callsign");
const bootBgmBtn = document.querySelector<HTMLButtonElement>("#boot-bgm-btn");
const hudIdEl = document.querySelector<HTMLElement>("#f-hud-id");

let bootWantsBgm = true;
try {
	if (localStorage.getItem("statur-audio-pref") === "off") bootWantsBgm = false;
} catch {}

function syncBootBgmBtn() {
	if (!bootBgmBtn) return;
	bootBgmBtn.setAttribute("aria-pressed", String(bootWantsBgm));
	bootBgmBtn.textContent = bootWantsBgm ? "♪ BGM: ON" : "♪ BGM: OFF";
}
bootBgmBtn?.addEventListener("click", () => {
	bootWantsBgm = !bootWantsBgm;
	try {
		localStorage.setItem("statur-audio-pref", bootWantsBgm ? "on" : "off");
	} catch {}
	syncBootBgmBtn();
});
syncBootBgmBtn();

const bootStages = bootEl?.querySelectorAll(".gate-access span");
const bootSkip = document.getElementById("boot-skip");
let bootPauseUntil = 0;
let bootReturn: HTMLElement | null = null;
const bootBackground = new Set<HTMLElement>();
function isolateBoot(active: boolean) {
	if(active && bootEl){
		bootReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		for (const el of document.querySelectorAll<HTMLElement>("body > header, body > main, body > footer, #f-mobile-drawer")) {
			if(!el.inert){ el.inert=true;bootBackground.add(el); }
		}
		bootPad?.focus({preventScroll:true});
	} else {
		for(const el of bootBackground)el.inert=false;
		bootBackground.clear();
		bootReturn?.focus({preventScroll:true});
		bootReturn=null;
	}
}
const RING_CIRC = 465;
let bootProgress = 0;
let bootHolding = false;
let bootAuto = false;
let bootVerified = false;
let bootRaf = 0;
let bootLastTime = 0;
let bootAudioCtx: AudioContext | null = null;
let bootLastTickStep = -1;
let bootFinishTimers: number[] = [];

function getCallsign(): string {
	const raw = (bootCallsign?.value || "").trim().toUpperCase();
	return raw || "OBSERVER-771";
}

function syncCallsignHud() {
	const id = getCallsign();
	if (hudIdEl) hudIdEl.textContent = `ID: ${id}`;
	try {
		localStorage.setItem("statur-callsign", id);
	} catch {}
}

try {
	const savedId = localStorage.getItem("statur-callsign");
	if (savedId && bootCallsign) bootCallsign.value = savedId;
	else if (bootCallsign) {
		const code = String(100 + (Math.floor(Math.random() * 899)));
		bootCallsign.value = `OBSERVER-${code}`;
	}
	syncCallsignHud();
} catch {}

bootCallsign?.addEventListener("input", syncCallsignHud);

function bootTone(freq: number, dur = 0.045, gainVal = 0.025) {
	try {
		const AudioCtor =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext?: typeof AudioContext })
				.webkitAudioContext;
		if (!AudioCtor) return;
		if (!bootAudioCtx) bootAudioCtx = new AudioCtor();
		if (bootAudioCtx.state === "suspended") void bootAudioCtx.resume();
		const osc = bootAudioCtx.createOscillator();
		const g = bootAudioCtx.createGain();
		osc.type = "sine";
		osc.frequency.value = freq;
		g.gain.setValueAtTime(gainVal, bootAudioCtx.currentTime);
		g.gain.exponentialRampToValueAtTime(0.0001, bootAudioCtx.currentTime + dur);
		osc.connect(g);
		g.connect(bootAudioCtx.destination);
		osc.start();
		osc.stop(bootAudioCtx.currentTime + dur);
	} catch {}
}

function randomSig(): string {
	const chars = "0123456789ABCDEF";
	const seg = () =>
		Array.from(
			{ length: 4 },
			() => chars[Math.floor(Math.random() * chars.length)],
		).join("");
	return `SIG: ${seg()}-${seg()}-${seg()}`;
}

function isBootOpen(): boolean {
	return root.dataset.boot === "active";
}

function renderBootVisuals() {
	const p = Math.min(1, Math.max(0, bootProgress));
	const pct = Math.floor(p * 100);
	if (bootRing) {
		bootRing.style.strokeDashoffset = String(RING_CIRC * (1 - p));
	}
	if (bootPctEl) bootPctEl.textContent = `${String(pct).padStart(2, "0")}%`;
	if (bootProgEl) bootProgEl.style.width = `${pct}%`;

	bootEl?.style.setProperty("--charge",String(p));
	const stage = bootVerified ? 3 : p<.34 ? 0 : p<.74 ? 1 : 2;
	bootStages?.forEach((el,i)=>{
		el.classList.toggle("complete",i<stage);
		el.classList.toggle("current",i===stage);
	});
	if (bootVerified) return;
	const waiting = !bootHolding && !bootAuto;
	const title = waiting ? (p>0 ? "继续按住星盘" : "按住星盘进入") : ["读取访客代号","同步星盘","开启档案"][stage];
	const detail = waiting ? (p>0 ? "PAUSED" : "STANDBY") : ["IDENTIFYING","ALIGNING","AUTHORIZING"][stage];
	if(bootMainEl && bootMainEl.textContent!==title) bootMainEl.textContent=title;
	const label=detail+"　//　0"+(stage+1);
	if(bootStepEl && bootStepEl.textContent!==label)bootStepEl.textContent=label;
	if(waiting && p===0 && bootHintEl){
		bootEl?.classList.remove("is-warn");
		bootHintEl.textContent="长按约 1 秒，或按住空格键";
	}

	const step = Math.floor(p * 8);
	if ((bootHolding || bootAuto) && step > bootLastTickStep && step > 0) {
		bootLastTickStep = step;
		bootTone(340 + step * 52, 0.04, 0.022);
		if (bootHashEl) bootHashEl.textContent = randomSig();
	}
}

function clearBootTimers() {
	for (const id of bootFinishTimers) clearTimeout(id);
	bootFinishTimers = [];
	cancelAnimationFrame(bootRaf);
	bootRaf = 0;
}

function closeBoot(immediate = false) {
	if(bootEl?.classList.contains("is-opening"))return;
	clearBootTimers();
	bootHolding = false;
	bootAuto = false;
	try {
		sessionStorage.setItem("statur-verified", "1");
	} catch {}
	syncCallsignHud();
	if (!bootEl) {
		delete root.dataset.boot;
		isolateBoot(false);
		return;
	}
	if (immediate || reduce.matches) {
		bootEl.classList.remove("is-holding", "is-verified", "is-warn", "is-opening");
		delete root.dataset.boot;
		isolateBoot(false);
		return;
	}
	bootEl.classList.add("is-opening");
	window.__folioGL?.setFluid(1.35);
	bootFinishTimers.push(
		window.setTimeout(() => {
			const scene = root.dataset.scene;
			const baseFluid =
				scene === "observatory"
					? 0.78
					: scene === "post"
						? 0.08
						: scene === "error"
							? 0.65
							: 0.38;
			window.__folioGL?.setFluid(baseFluid);
			bootEl.classList.remove("is-holding", "is-verified", "is-warn", "is-opening");
			delete root.dataset.boot;
		isolateBoot(false);
		}, 680),
	);
}

function completeVerification() {
	if (bootVerified || !bootEl) return;
	bootVerified = true;
	bootHolding = false;
	bootAuto = false;
	bootProgress = 1;
	renderBootVisuals();

	const id = getCallsign();
	syncCallsignHud();
	bootEl.classList.remove("is-holding", "is-warn");
	bootEl.classList.add("is-verified");
	if (bootStepEl) bootStepEl.textContent = "ACCESS GRANTED";
	if (bootMainEl) bootMainEl.textContent = "核验通过";
	if (bootHintEl) bootHintEl.textContent = `欢迎，${id}`;
	if (bootStampText) bootStampText.textContent = `ID CONFIRMED : ${id} // WELCOME`;
	if (bootHashEl) bootHashEl.textContent = "SIG: VERIFIED-OK-2026";

	bootTone(523.25, 0.14, 0.032);
	try {
		navigator.vibrate?.([14, 32, 22]);
	} catch {}
	if (bootWantsBgm) {
		window.__folioAudio?.play();
	}
	bootFinishTimers.push(window.setTimeout(() => bootTone(659.25, 0.18, 0.03), 90));
	bootFinishTimers.push(window.setTimeout(() => bootTone(783.99, 0.24, 0.028), 180));
	bootFinishTimers.push(window.setTimeout(() => closeBoot(false), 620));
}

function tickBoot(now: number) {
	bootRaf = 0;
	const dt = Math.max(0, (now - bootLastTime) / 1000);
	bootLastTime = Math.max(bootLastTime, now);

	if (bootVerified) return;

	if (bootHolding || bootAuto) {
		const speed = bootAuto ? 1.05 : 1;
		bootProgress = Math.min(1, bootProgress + dt * speed);
		renderBootVisuals();
		if (bootProgress >= 1) {
			completeVerification();
			return;
		}
		bootRaf = requestAnimationFrame(tickBoot);
	} else if (bootProgress > 0) {
		if (now >= bootPauseUntil) bootProgress = Math.max(0, bootProgress - dt * 1.25);
		renderBootVisuals();
		if (bootProgress > 0) bootRaf = requestAnimationFrame(tickBoot);
	}
}

function startBootHold() {
	if (!isBootOpen() || bootVerified || !bootEl || bootEl.classList.contains("is-opening")) return;
	bootLastTime = performance.now();
	bootHolding = true;
	bootEl.classList.remove("is-warn");
	bootEl.classList.add("is-holding");
	try {
		navigator.vibrate?.(10);
	} catch {}
	if (bootHintEl) bootHintEl.textContent = "保持按住，直到光环闭合";
	if (!bootRaf) {
		bootLastTime = performance.now();
		bootRaf = requestAnimationFrame(tickBoot);
	}
}

function stopBootHold() {
	if (!bootHolding || bootVerified || !bootEl) return;
	bootProgress=Math.min(1,bootProgress+Math.max(0,performance.now()-bootLastTime)/1000);
	if(bootProgress===1){completeVerification();return;}
	bootHolding = false;
	if (!bootAuto) {
		bootEl.classList.remove("is-holding");
		bootPauseUntil = performance.now()+650;
	if(bootProgress===0) renderBootVisuals();
		if (bootProgress > 0 && bootProgress < 1) {
			bootEl.classList.add("is-warn");
			renderBootVisuals();
			if (bootHintEl) {
				bootHintEl.textContent = "再次按住即可继续，或点右上角直接进入";
			}
			bootTone(210, 0.09, 0.024);
		}
		bootLastTickStep = -1;
		if (!bootRaf) {
			bootLastTime = performance.now();
			bootRaf = requestAnimationFrame(tickBoot);
		}
	}
}

function playBoot() {
	if (!bootEl) return;
	clearBootTimers();
	bootProgress = 0;
	bootHolding = false;
	bootAuto = false;
	bootVerified = false;
	bootLastTickStep = -1;
	bootEl.classList.remove("is-holding", "is-verified", "is-warn", "is-opening");
	root.dataset.boot = "active";
	isolateBoot(true);

	renderBootVisuals();
}

bootEl?.addEventListener(
	"pointermove",
	(e: PointerEvent) => {
		bootEl.style.setProperty("--boot-mx", `${e.clientX}px`);
		bootEl.style.setProperty("--boot-my", `${e.clientY}px`);
	},
	{ passive: true },
);

bootSkip?.addEventListener("click",()=>closeBoot(false));
bootPad?.addEventListener("click",(e)=>{if(e.detail===0 && !bootHolding)startBootAuto()});
window.addEventListener("blur",stopBootHold);
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopBootHold()});
bootPad?.addEventListener("pointerdown", (e) => {
	if(!e.isPrimary || e.button!==0)return;
	bootPad.setPointerCapture(e.pointerId);
	bootPad.focus({preventScroll:true});
	e.preventDefault();
	startBootHold();
});
bootPad?.addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("pointerup", stopBootHold);
window.addEventListener("pointercancel", stopBootHold);

function startBootAuto() {
	if (!isBootOpen() || bootVerified || !bootEl) return;
	bootAuto = true;
	bootEl.classList.remove("is-warn");
	bootEl.classList.add("is-holding");
	if (bootHintEl) bootHintEl.textContent = "正在同步，请稍候…";
	if (!bootRaf) {
		bootLastTime = performance.now();
		bootRaf = requestAnimationFrame(tickBoot);
	}
}

document.querySelector("#boot-skip")?.addEventListener("click", () => closeBoot(false));
document.querySelectorAll("[data-boot-trigger]").forEach((btn) => {
	btn.addEventListener("click", playBoot);
});

window.addEventListener("keydown", (e) => {
	if (!isBootOpen() || bootVerified) return;
	if ((e.target as Element)?.closest("input,textarea")) {
		if (e.key === "Enter" && !e.isComposing) {
			e.preventDefault();
			bootCallsign?.blur();
			startBootAuto();
		}
		return;
	}
	if((e.target as Element)?.closest("button:not(#boot-pad)"))return;
	if (e.code === "Space" && !e.repeat) {
		e.preventDefault();
		startBootHold();
	}
});

window.addEventListener("keyup", (e) => {
	if (e.code === "Space") stopBootHold();
});

if (isBootOpen()) {isolateBoot(true); renderBootVisuals();}

// 6. Global Ctrl+K / "/" Command Palette (Deferred Focus — Zero Leaked "/")
const cmdDialog = document.querySelector<HTMLDialogElement>("#folio-cmd");
const cmdInput = cmdDialog?.querySelector<HTMLInputElement>("input");
const cmdFullSearch = cmdDialog?.querySelector<HTMLAnchorElement>("#f-cmd-fullsearch");
const cmdFullLabel = cmdDialog?.querySelector<HTMLElement>("#f-cmd-fullsearch-label");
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
	const rawQ = cmdInput.value.trim();
	const q = rawQ.toLowerCase();
	if (cmdFullSearch && cmdFullLabel) {
		if (rawQ) {
			cmdFullSearch.href = `/search/?q=${encodeURIComponent(rawQ)}`;
			cmdFullLabel.textContent = `在全文检索中查找「${rawQ}」`;
			cmdFullSearch.hidden = false;
		} else {
			cmdFullSearch.hidden = true;
		}
	}
	cmdVisible = cmdItems.filter((el) => {
		if (el === cmdFullSearch) return !el.hidden;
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
		else if (act === "music-search") {
			window.__folioAudio?.openPanel("search");
			requestAnimationFrame(() =>
				document.querySelector<HTMLInputElement>("#f-music-input")?.focus(),
			);
		} else if (act === "audio-toggle") window.__folioAudio?.toggle();
		else if (act === "audio-next") window.__folioAudio?.next();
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
		if (isBootOpen() && e.key !== "Escape") return;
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
			if (isBootOpen()) closeBoot(false);
			return;
		}
		if (typing || document.querySelector("dialog[open]") || isBootOpen() || e.ctrlKey || e.metaKey || e.altKey)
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

// 7. Scroll Progress + Millimeter Needle + Live 3D Depth + Floating Top Cue
const readBar = document.querySelector<HTMLElement>("#f-read-bar");
const vertNeedle = document.querySelector<HTMLElement>(".f-vert-needle");
const vertPct = document.querySelector<HTMLElement>(".f-vert-pct");
const coordEl = document.querySelector<HTMLElement>("#f-hud-coord");
const floatTop = document.querySelector<HTMLButtonElement>("#f-float-top");

floatTop?.addEventListener("click", () => {
	window.scrollTo({ top: 0, behavior: "smooth" });
});

function updateScroll() {
	const max = Math.max(1, root.scrollHeight - innerHeight);
	const ratio = Math.min(1, Math.max(0, scrollY / max));
	if (readBar) readBar.style.transform = `scaleX(${ratio})`;
	if (vertNeedle) vertNeedle.style.top = `${(ratio * 100).toFixed(1)}%`;
	if (vertPct) vertPct.textContent = `${String(Math.round(ratio * 100)).padStart(2, "0")}%`;
	window.__folioGL?.setScroll(ratio);
	if (floatTop) floatTop.hidden = scrollY < 420;
	const cue = document.querySelector<HTMLElement>(".f-scroll-cue");
	if (cue) cue.classList.toggle("is-gone", scrollY > 60);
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

// 8. Scroll-Triggered Editorial Reveal (Re-run on every Astro ClientRouter page load)
let revealObserver: IntersectionObserver | null = null;
function initReveals() {
	revealObserver?.disconnect();
	const targets = document.querySelectorAll<HTMLElement>(".f-reveal");
	if (!targets.length) return;
	if (reduce.matches || !("IntersectionObserver" in window)) {
		targets.forEach((el) => el.classList.add("is-in"));
		return;
	}
	revealObserver = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					entry.target.classList.add("is-in");
					revealObserver?.unobserve(entry.target);
				}
			}
		},
		{ rootMargin: "0px 0px -48px 0px", threshold: 0.05 },
	);
	targets.forEach((el) => revealObserver?.observe(el));
}
initReveals();

// Astro ClientRouter Seamless Transition Hooks (WebGL2 Morph + Polarity Preservation + Sweep Bar)
const navSweep = document.querySelector<HTMLElement>("#f-nav-sweep");
let sweepTimer = 0;

document.addEventListener("astro:before-preparation", () => {
	setDrawer(false);
	if (cmdDialog?.open) cmdDialog.close();
	if (lbDialog?.open) lbDialog.close();
	if (navSweep) {
		clearTimeout(sweepTimer);
		navSweep.classList.remove("is-done");
		void navSweep.offsetWidth;
		navSweep.classList.add("is-loading");
	}
});

document.addEventListener("astro:before-swap", (ev: Event) => {
	const swapEv = ev as Event & { newDocument?: Document };
	const nextRoot = swapEv.newDocument?.documentElement;
	if (!nextRoot) return;
	// Preserve live polarity, Expressive Code theme, Blueprint drafting grid, and verified boot state
	nextRoot.dataset.polarity = root.dataset.polarity || "obsidian";
	nextRoot.dataset.theme = root.dataset.theme || "one-dark-pro";
	if (root.classList.contains("blueprint")) nextRoot.classList.add("blueprint");
	if (root.classList.contains("reticle-on")) nextRoot.classList.add("reticle-on");
	if (root.classList.contains("audio-on")) nextRoot.classList.add("audio-on");
	try {
		if (sessionStorage.getItem("statur-verified") === "1") {
			delete nextRoot.dataset.boot;
		}
	} catch {}
});

document.addEventListener("astro:after-swap", () => {
	const nextScene = (root.dataset.scene as SceneKey) || "home";
	const nextTint = root.dataset.tint || "#8da8bd";
	window.__folioGL?.setScene(nextScene, nextTint);
	setGlobalTint(nextTint);
	syncPolarityUI();
	syncNavActive(false);
	if (navSweep) {
		navSweep.classList.remove("is-loading");
		navSweep.classList.add("is-done");
		sweepTimer = window.setTimeout(() => {
			navSweep.classList.remove("is-done");
		}, 460);
	}
});

// 8.5 Zero-Dependency Fullscreen Image Lightbox + Mouse-Tracking Surface Sheen + Magnetic CTA
const lbDialog = document.querySelector<HTMLDialogElement>("#folio-lightbox");
const lbImg = document.querySelector<HTMLImageElement>("#f-lb-img");
const lbCap = document.querySelector<HTMLElement>("#f-lb-cap");

function openLightbox(src: string, caption?: string) {
	if (!lbDialog || !lbImg || !src) return;
	lbImg.src = src;
	lbImg.alt = caption || "";
	if (lbCap) lbCap.textContent = caption || "IMAGE PREVIEW";
	if (!lbDialog.open) lbDialog.showModal();
}

lbDialog?.querySelector("#f-lb-close")?.addEventListener("click", () => lbDialog.close());
lbDialog?.addEventListener("click", (e) => {
	if (e.target === lbDialog || (e.target as Element)?.classList.contains("f-lb-stage")) {
		lbDialog.close();
	}
});

document.addEventListener("click", (e) => {
	const el = e.target as Element | null;
	if (!el) return;
	const trigger = el.closest<HTMLElement>("[data-lightbox-trigger]");
	if (trigger) {
		e.preventDefault();
		openLightbox(
			trigger.dataset.lightboxTrigger || "",
			trigger.dataset.lightboxCap,
		);
		return;
	}
	const img = el.closest<HTMLImageElement>(
		".f-reader-cover, .f-about-banner, .f-prose img",
	);
	if (img && img.src) {
		e.preventDefault();
		openLightbox(img.currentSrc || img.src, img.dataset.lightboxCap || img.alt);
	}
});

const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
function bindInteractivePolish() {
	if (!finePointer.matches || reduce.matches) return;

	// Spotlight Surface Sheen (--mx / --my)
	document
		.querySelectorAll<HTMLElement>(
			".f-card, .f-cluster-card, .f-obs-rail, .f-avatar-card",
		)
		.forEach((card) => {
			if (card.dataset.sheenBound) return;
			card.dataset.sheenBound = "1";
			card.addEventListener(
				"pointermove",
				(e: PointerEvent) => {
					const r = card.getBoundingClientRect();
					card.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
					card.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
				},
				{ passive: true },
			);
		});

	// Subtle Damped Magnetic Pull on Primary Solid CTAs
	document.querySelectorAll<HTMLElement>("main .f-btn-solid").forEach((btn) => {
		if (btn.dataset.magBound) return;
		btn.dataset.magBound = "1";
		btn.addEventListener(
			"pointermove",
			(e: PointerEvent) => {
				const r = btn.getBoundingClientRect();
				const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 4.5;
				const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 3.5;
				btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
			},
			{ passive: true },
		);
		btn.addEventListener("pointerleave", () => {
			btn.style.transform = "";
		});
	});
}
bindInteractivePolish();

document.addEventListener("astro:page-load", () => {
	bindPageTints();
	initReveals();
	bindInteractivePolish();
	syncNavActive(false);
	updateScroll();
});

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
	document.addEventListener("astro:after-swap", () => {
		if (!document.body.contains(layer)) document.body.append(layer);
	});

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
			isBootOpen() ||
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
