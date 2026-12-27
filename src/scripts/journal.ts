const finder = document.querySelector<HTMLDialogElement>("#finder")!;
const field = finder.querySelector("input")!;
const deep = finder.querySelector<HTMLAnchorElement>(".deep-link")!;
const items = [...finder.querySelectorAll<HTMLAnchorElement>(".results a")];
let current = 0;
let visible = items;
function highlight(n: number) {
	current = (n + visible.length) % visible.length;
	for (const item of items)
		item.classList.toggle("selected", item === visible[current]);
	visible[current].scrollIntoView({ block: "nearest" });
}
function filter() {
	const q = field.value.toLowerCase().trim();
	deep.href = "/search/?q=" + encodeURIComponent(field.value.trim());
	deep.querySelector("span")!.textContent = q
		? "在全文中搜索「" + field.value.trim() + "」"
		: "搜索全文";
	visible = items.filter((a) => {
		a.hidden =
			a !== deep &&
			!(a.textContent + " " + (a.dataset.keys || "")).toLowerCase().includes(q);
		return !a.hidden;
	});
	highlight(0);
}
function openFinder() {
	field.value = "";
	finder.showModal();
	field.focus();
	filter();
}
const trigger = document.querySelector<HTMLAnchorElement>(
	'.tools a[href="/search/"]',
)!;
trigger.onclick = (e) => {
	if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
	e.preventDefault();
	openFinder();
};
document.addEventListener("keydown", (e) => {
	if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
		e.preventDefault();
		if (finder.open) finder.close();
		else openFinder();
	}
});
field.oninput = filter;
field.onkeydown = (e) => {
	if (e.isComposing) return;
	if (e.key === "ArrowDown" || e.key === "ArrowUp") {
		e.preventDefault();
		highlight(current + (e.key === "ArrowDown" ? 1 : -1));
	}
	if (e.key === "Enter") {
		e.preventDefault();
		visible[current].click();
	}
};
finder.querySelector("button")!.onclick = () => finder.close();
finder.onclick = (e) => {
	if (e.target === finder || (e.target as Element).closest("a")) finder.close();
};
const stories = [...document.querySelectorAll<HTMLElement>(".story")];
const filters = [
	...document.querySelectorAll<HTMLButtonElement>("[data-filter]"),
];
const cat = document.querySelector<HTMLButtonElement>(".cat");
const reduce = matchMedia("(prefers-reduced-motion:reduce)");
for (const choice of filters)
	choice.onclick = () => {
		for (const b of filters)
			b.setAttribute("aria-pressed", String(b === choice));
		for (const card of stories) {
			card.hidden =
				!!choice.dataset.filter && choice.dataset.filter !== card.dataset.topic;
			if (!card.hidden && !reduce.matches)
				card.animate(
					[
						{ opacity: 0.5, translate: "0 5px" },
						{ opacity: 1, translate: "0 0" },
					],
					{ duration: 230 },
				);
		}
	};
// Pointer spotlight adapted from React Bits, David Haz, /react-bits-license.txt
for (const card of stories)
	card.onpointermove = (e) => {
		if (reduce.matches || e.pointerType !== "mouse") return;
		const r = card.getBoundingClientRect();
		card.style.setProperty("--light-x", e.clientX - r.left + "px");
		card.style.setProperty("--light-y", e.clientY - r.top + "px");
	};
if (cat) {
	const note = document.querySelector<HTMLElement>("#cat-note")!;
	function closeCat() {
		note.hidden = true;
		cat?.setAttribute("aria-expanded", "false");
	}
	cat.onclick = () => {
		if (!note.hidden) {
			closeCat();
			return;
		}
		const posts = items.filter((a) => a.dataset.keys !== undefined);
		const chosen = posts[Math.floor(Math.random() * posts.length)];
		if (chosen)
			document.querySelector<HTMLAnchorElement>("#surprise")!.href =
				chosen.href;
		note.hidden = false;
		cat.setAttribute("aria-expanded", "true");
		if (!reduce.matches)
			cat.animate(
				[
					{ rotate: "0deg" },
					{ rotate: "-14deg", translate: "0 -5px" },
					{ rotate: "0deg" },
				],
				{ duration: 370 },
			);
	};
	document.addEventListener("click", (e) => {
		if (!(e.target as Element).closest(".cat,#cat-note")) closeCat();
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && !note.hidden) {
			closeCat();
			cat.focus();
		}
	});
	const resume = document.querySelector<HTMLAnchorElement>("#resume")!;
	function refresh() {
		try {
			resume.hidden = true;
			const last = localStorage.getItem("statur-last");
			const match = items.find((a) => a.pathname === last);
			if (match && last) {
				const percent = Math.round(
					Number(localStorage.getItem("statur-read:" + last)) * 100,
				);
				resume.textContent =
					"继续阅读　" +
					match.querySelector("span")!.textContent +
					"　·　" +
					percent +
					"% →";
				resume.href = match.href;
				resume.hidden = false;
			}
			for (const story of stories) {
				const url = story.querySelector("a")!.pathname;
				const ratio = Number(localStorage.getItem("statur-read:" + url));
				story.querySelector(".read-mark")!.textContent =
					ratio >= 0.98 ? "已读完" : "";
			}
		} catch {}
	}
	refresh();
	addEventListener("pageshow", refresh);
	addEventListener("storage", refresh);
}
const outline = document.querySelector<HTMLElement>("#outline");
if (outline) {
	const headings = [
		...document.querySelectorAll<HTMLElement>(".prose h2[id],.prose h3[id]"),
	];
	const control = outline.querySelector("button")!;
	const links = headings.map((h) => {
		const a = document.createElement("a");
		a.href = "#" + encodeURIComponent(h.id);
		a.textContent = h.textContent?.replace(/#$/, "").trim() || h.id;
		a.classList.toggle("sub", h.tagName === "H3");
		outline.querySelector("#chapters")!.append(a);
		return a;
	});
	outline.hidden = !links.length;
	const toggle = (value: boolean) =>
		control.setAttribute("aria-expanded", String(value));
	control.onclick = () =>
		toggle(control.getAttribute("aria-expanded") !== "true");
	document.addEventListener("click", (e) => {
		if (!control.contains(e.target as Node)) toggle(false);
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") toggle(false);
	});
	function track() {
		const bottom =
			scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
		let index = 0;
		headings.forEach((h, i) => {
			if (bottom || h.getBoundingClientRect().top <= innerHeight * 0.3)
				index = i;
		});
		links.forEach((a, i) => {
			if (i === index) a.setAttribute("aria-current", "location");
			else a.removeAttribute("aria-current");
		});
		control.querySelector("span")!.textContent =
			index + 1 + " / " + links.length;
	}
	if (links.length) {
		track();
		addEventListener("scroll", track, { passive: true });
		addEventListener("resize", track);
	}
}
export {};
