const places = [...document.querySelectorAll<HTMLAnchorElement>("[data-stop]")];
const stamps = [
	...document.querySelectorAll<HTMLButtonElement>("[data-stamp]"),
];
const walker = document.querySelector<HTMLElement>(".walker")!;
const story = document.querySelector<HTMLElement>(".island-story")!;
const action = document.querySelector<HTMLAnchorElement>("#visit")!;
const posts: string[] = JSON.parse(
	document.querySelector<HTMLElement>(".passport")!.dataset.posts!,
);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const key = "statur-stamps-v1";
const visited = new Set<string>();
try {
	const saved = localStorage.getItem(key)?.split(",") ?? [];
	for (const place of places) {
		if (saved.includes(place.dataset.stop!)) visited.add(place.dataset.stop!);
	}
} catch {
	// The whole tour also works with browser storage disabled.
}

function refreshAlbum() {
	for (const stamp of stamps) {
		const collected = visited.has(stamp.dataset.stamp!);
		stamp.classList.toggle("collected", collected);
		stamp.setAttribute(
			"aria-label",
			stamp.title + (collected ? "，已收集" : "，未收集"),
		);
	}
	document.querySelector("output")!.textContent =
		`${visited.size} / ${places.length}`;
	const complete = visited.size === places.length;
	document.querySelector<HTMLElement>("#prize")!.hidden = complete;
	document.querySelector<HTMLElement>("#souvenir")!.hidden = !complete;
}

function arrive(place: HTMLAnchorElement) {
	const { stop, x, y, title, line, action: label } = place.dataset;
	for (const item of places) item.classList.toggle("selected", item === place);
	walker.style.left = x + "%";
	walker.style.top = y + "%";
	if (!reduced.matches) {
		walker
			.querySelector("img")!
			.animate(
				[
					{ transform: "translateY(0)" },
					{ transform: "translateY(-22%)" },
					{ transform: "translateY(0)" },
				],
				{ duration: 190, iterations: 3, easing: "steps(6)" },
			);
	}
	story.querySelector("h2")!.textContent = title!;
	story.querySelector("p")!.textContent = line!;
	action.querySelector("span")!.textContent = label!;
	action.href =
		stop === "boat" && posts.length
			? posts[Math.floor(Math.random() * posts.length)]
			: place.href;
	action.onclick =
		stop === "light"
			? (event) => {
					event.preventDefault();
					document.querySelector<HTMLButtonElement>("#theme")!.click();
				}
			: null;
	visited.add(stop!);
	try {
		localStorage.setItem(key, [...visited].join(","));
	} catch {}
	refreshAlbum();
}

refreshAlbum();
for (const place of places) {
	place.onclick = (event) => {
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
			return;
		event.preventDefault();
		arrive(place);
		if (event.detail === 0) action.focus();
	};
}
for (const stamp of stamps) {
	stamp.onclick = () =>
		arrive(places.find((place) => place.dataset.stop === stamp.dataset.stamp)!);
}
action.onclick = (event) => {
	event.preventDefault();
	arrive(places.find((place) => place.dataset.stop === "books")!);
};

const meadow = document.querySelector<HTMLButtonElement>(".meadow")!;
const petals = ["#fffbe0", "#ff93a4", "#ffe26a", "#99eaff"];
let lastX = -100;
let lastY = -100;

function bloom(event: MouseEvent) {
	const rect = meadow.getBoundingClientRect();
	const keyboard = event.type === "click" && event.detail === 0;
	const x = keyboard ? Math.random() : (event.clientX - rect.left) / rect.width;
	const y = keyboard ? Math.random() : (event.clientY - rect.top) / rect.height;
	if (
		event.type === "pointermove" &&
		Math.hypot((x - lastX) * rect.width, (y - lastY) * rect.height) < 21
	)
		return;
	lastX = x;
	lastY = y;
	const flower = document.createElement("i");
	flower.style.left = x * 100 + "%";
	flower.style.top = y * 100 + "%";
	flower.style.color = petals[Math.floor(Math.random() * petals.length)];
	meadow.append(flower);
	if (meadow.childElementCount > 28) meadow.firstElementChild?.remove();
}
meadow.onclick = bloom;
meadow.onpointermove = (event) => {
	if (!reduced.matches && event.pointerType !== "touch") bloom(event);
};

export {};
