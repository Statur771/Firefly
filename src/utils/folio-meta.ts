import { formatDateToYYYYMMDD } from "@/utils/date-utils";

export const MINERAL_PALETTE = [
	"#8da8bd", // Cerulean Sky
	"#d5a07f", // Copper Mars Ochre
	"#b5c8bc", // CleanRoom Mint
	"#afa6bf", // Twilight Nebula
	"#ddb788", // Warm Signal Amber
] as const;

const CATEGORY_TINTS: Record<string, string> = {
	技术笔记: "#8da8bd",
	设计随笔: "#d5a07f",
	写作手记: "#b5c8bc",
};

export function getCategoryTint(
	category?: string | null,
	fallbackIndex = 0,
): string {
	if (category && CATEGORY_TINTS[category]) return CATEGORY_TINTS[category];
	return MINERAL_PALETTE[
		Math.abs(fallbackIndex) % MINERAL_PALETTE.length
	];
}

export function getPostMinutes(body?: string): number {
	return Math.max(1, Math.ceil((body?.length || 0) / 350));
}

export function formatDotDate(date: Date): string {
	return formatDateToYYYYMMDD(date).replaceAll("-", ".");
}
