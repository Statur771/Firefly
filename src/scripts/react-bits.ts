// Astro adaptations of React Bits Magnet, SpotlightCard and ClickSpark.
// https://github.com/DavidHDev/react-bits — David Haz, /react-bits-license.txt
const stage = document.querySelector<HTMLElement>(".stage");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const enabled = () => !motion.matches && !stage?.classList.contains("paused");

const magnet = stage?.querySelector<HTMLElement>(".go .primary");
function resetMagnet() {
	magnet?.style.removeProperty("translate");
}
magnet?.addEventListener("pointermove", (event) => {
	if (!enabled() || event.pointerType !== "mouse") return;
	const rect = magnet.getBoundingClientRect();
	const x = (event.clientX - rect.left - rect.width / 2) / 10;
	const y = (event.clientY - rect.top - rect.height / 2) / 5;
	magnet.style.translate = x + "px " + y + "px";
});
magnet?.addEventListener("pointerleave", resetMagnet);

for (const card of document.querySelectorAll<HTMLElement>(".cards .card")) {
	card.addEventListener("pointermove", (event) => {
		if (!enabled() || event.pointerType !== "mouse") return;
		const rect = card.getBoundingClientRect();
		card.style.setProperty("--sx", event.clientX - rect.left + "px");
		card.style.setProperty("--sy", event.clientY - rect.top + "px");
	});
}

stage?.querySelectorAll<HTMLElement>("[data-form]").forEach((button) => {
	button.addEventListener("click", () => {
		if (!enabled()) return;
		const anchor = button.querySelector("span");
		if (!anchor) return;
		for (let i = 0; i < 10; i++) {
			const ray = document.createElement("i");
			ray.className = "spark";
			ray.setAttribute("aria-hidden", "true");
			anchor.append(ray);
			const rotation = "rotate(" + i * 36 + "deg)";
			const animation = ray.animate([
				{ transform: rotation + " translateX(7px)", opacity: 1 },
				{ transform: rotation + " translateX(" + (i % 2 ? 28 : 40) + "px) scaleX(.1)", opacity: 0 },
			], {duration: 540, easing: "cubic-bezier(.18,.68,.32,1)"});
			animation.onfinish = animation.oncancel = () => ray.remove();
		}
	});
});
function syncMotion() {
	if (enabled()) return;
	resetMagnet();
	stage?.querySelectorAll(".spark").forEach(ray => ray.remove());
}
motion.addEventListener("change", syncMotion);
if (stage) new MutationObserver(syncMotion).observe(stage, {attributes:true, attributeFilter:["class"]});
export {};
