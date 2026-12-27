// Original four-corner pointer, inspired by Funkierry/the-masses-travels.
(() => {
	const root = document.documentElement;
	const study = !!document.querySelector(".art .astrolabe");
	const option = document.getElementById("pointer-option");
	const media = matchMedia(
		"(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)",
	);
	let enabled = true;
	try {
		enabled = localStorage.getItem("statur-pointer") !== "native";
	} catch {}
	const layer = document.createElement("div");
	layer.id = "ink-pointer";
	layer.hidden = true;
	layer.setAttribute("aria-hidden", "true");
	const dot = document.createElement("i");
	const corners = Array.from({ length: 4 }, () => document.createElement("b"));
	const label = document.createElement("span");
	layer.append(...corners, dot);
	if (study) layer.append(label);
	document.body.append(layer);

	let x = 0,
		y = 0,
		last = 0,
		raf = 0,
		pressed = false;
	let current = [],
		goal = [];
	const place = (a, b) => "translate3d(" + a + "px," + b + "px,0)";
	function draw(now) {
		raf = 0;
		const amount = 1 - Math.exp(-Math.min(60, Math.max(1, now - last)) / 42);
		last = now;
		let moving = false;
		for (let i = 0; i < 4; i++) {
			const delta = goal[i] - current[i];
			if (Math.abs(delta) > 0.22) moving = true;
			current[i] += Math.abs(delta) > 0.22 ? delta * amount : delta;
		}
		const [l, t, r, b] = current;
		corners.forEach((el, i) => {
			el.style.transform =
				place(
					Math.round(i === 1 || i === 2 ? r : l),
					Math.round(i >= 2 ? b : t),
				) +
				" rotate(" +
				i * 90 +
				"deg)";
		});
		if (moving) raf = requestAnimationFrame(draw);
	}
	function hide() {
		root.classList.remove("ink-on");
		layer.hidden = true;
		pressed = false;
		cancelAnimationFrame(raf);
		raf = 0;
	}
	function aim(node) {
		if (
			!media.matches ||
			!enabled ||
			!(node instanceof Element) ||
			document.querySelector("dialog[open]") ||
			node.closest(
				"input,textarea,select,iframe,video,audio,[contenteditable],.prose,.expressive-code,pre,code,[data-native-pointer]",
			) ||
			(!study &&
				node.closest(
					".reading:not(.directory) p,.reading h1,.welcome,.byline",
				)) ||
			x >= root.clientWidth ||
			y >= root.clientHeight
		) {
			hide();
			return;
		}
		const link = node.closest(
			"a[href],button:not(:disabled),summary,[role=button]",
		);
		const rect = link?.getBoundingClientRect();
		const lock =
			rect &&
			rect.width < Math.min(innerWidth * 0.75, 370) &&
			rect.height < 120;
		const pad = pressed ? 1 : 5;
		const radius = pressed ? 9 : link ? 17 : 13;
		goal = lock
			? [rect.left - pad, rect.top - pad, rect.right + pad, rect.bottom + pad]
			: [x - radius, y - radius, x + radius, y + radius];
		if (layer.hidden) {
			current = [x - 13, y - 13, x + 13, y + 13];
			last = performance.now();
			layer.hidden = false;
			root.classList.add("ink-on");
		}
		layer.classList.toggle("lock", !!link);
		dot.style.transform =
			place(Math.round(x), Math.round(y)) + (pressed ? " scale(.65)" : "");
		if (study) {
			const title = link?.querySelector(".no")?.textContent;
			label.textContent = title
				? "READ  /  " + title
				: link
					? "OPEN  ↗"
					: "X " +
						String(Math.round(x)).padStart(4, "0") +
						"  Y " +
						String(Math.round(y)).padStart(4, "0");
			label.style.transform = place(
				x > innerWidth - 155 ? x - 146 : x + 18,
				y > innerHeight - 50 ? y - 40 : y + 21,
			);
		}
		if (!raf) raf = requestAnimationFrame(draw);
	}
	function move(event) {
		if (event.pointerType !== "mouse" || !media.matches || !enabled) {
			hide();
			return;
		}
		x = event.clientX;
		y = event.clientY;
		pressed = event.buttons === 1;
		aim(event.target);
	}
	for (const type of ["pointermove", "pointerdown", "pointerup"])
		document.addEventListener(type, move, { passive: true, capture: true });
	for (const type of [
		"pointerleave",
		"pointercancel",
		"dragstart",
		"visibilitychange",
	])
		document.addEventListener(type, hide);
	for (const type of ["blur", "pagehide", "resize"])
		window.addEventListener(type, hide);
	document.addEventListener("keydown", hide, true);
	document.addEventListener(
		"scroll",
		() => {
			if (!layer.hidden) aim(document.elementFromPoint(x, y));
		},
		true,
	);
	document.addEventListener("click", () => {
		if (!layer.hidden) aim(document.elementFromPoint(x, y));
	});
	function refresh() {
		hide();
		if (!option) return;
		option.hidden = !media.matches;
		option.setAttribute("aria-pressed", String(enabled));
		option.textContent = enabled ? "切换系统光标" : "启用图录光标";
	}
	if (option)
		option.onclick = () => {
			enabled = !enabled;
			try {
				localStorage.setItem("statur-pointer", enabled ? "ink" : "native");
			} catch {}
			refresh();
		};
	media.addEventListener("change", refresh);
	refresh();
})();
