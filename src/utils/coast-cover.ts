import type { CollectionEntry } from "astro:content";
import { posix } from "node:path";
import { processCoverImageSync } from "@/utils/image-utils";

const images = import.meta.glob<{default: ImageMetadata}>(
	"/src/content/posts/**/*.{png,jpg,jpeg,avif,webp,gif,svg}",
	{ eager: true },
);

export function coastCover(entry: CollectionEntry<"posts">): string | undefined {
	const source = processCoverImageSync(entry.data.image, entry.id);
	if (!source) return;
	if (/^(https?:)?\//.test(source)) return source;
	const file = (entry.filePath || "").replaceAll("\\", "/");
	const base = file.slice(file.indexOf("src/content/posts/"));
	return images[posix.resolve("/", posix.dirname(base), source)]?.default.src;
}
