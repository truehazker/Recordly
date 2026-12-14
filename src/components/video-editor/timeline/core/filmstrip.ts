import type { Span } from "dnd-timeline";

/** The shortest tile shows one frame of 30 fps footage. */
export const FILMSTRIP_BASE_TILE_MS = 1000 / 30;

export interface FilmstripTile {
	/** Source time of the tile's first frame, in ms. */
	sourceMs: number;
	/** Offset of the tile from the clip's start, in px. */
	left: number;
	width: number;
}

/**
 * Tiles are pinned to source time: tile `i` starts at `i * tileMs` of the source,
 * so trimming, moving, and zooming keep every frame at the moment it shows.
 * Tile lengths double per level, so a coarser level reuses half of the finer frames.
 */
export function getFilmstripTileMs(sourcePxPerMs: number, minTilePx: number): number {
	if (!(sourcePxPerMs > 0) || !(minTilePx > 0)) return FILMSTRIP_BASE_TILE_MS;
	const level = Math.max(
		0,
		Math.ceil(Math.log2(minTilePx / (FILMSTRIP_BASE_TILE_MS * sourcePxPerMs))),
	);
	return FILMSTRIP_BASE_TILE_MS * 2 ** level;
}

/** The tiles of a clip that fall inside the visible timeline range. */
export function getFilmstripTiles({
	span,
	source,
	visible,
	pxPerMs,
	minTilePx,
}: {
	span: Span;
	source: Span;
	visible: Span;
	pxPerMs: number;
	minTilePx: number;
}): { tileMs: number; tiles: FilmstripTile[] } {
	const spanMs = span.end - span.start;
	const sourceMs = source.end - source.start;
	const start = Math.max(span.start, visible.start);
	const end = Math.min(span.end, visible.end);
	if (spanMs <= 0 || sourceMs <= 0 || end <= start || !(pxPerMs > 0)) {
		return { tileMs: FILMSTRIP_BASE_TILE_MS, tiles: [] };
	}
	const sourcePerTimeline = sourceMs / spanMs;
	const tileMs = getFilmstripTileMs(pxPerMs / sourcePerTimeline, minTilePx);
	const toSource = (timelineMs: number) =>
		source.start + (timelineMs - span.start) * sourcePerTimeline;
	const toLeft = (sourceTime: number) =>
		((sourceTime - source.start) / sourcePerTimeline) * pxPerMs;
	const first = Math.floor(toSource(start) / tileMs);
	const last = Math.ceil(toSource(end) / tileMs) - 1;
	const tiles: FilmstripTile[] = [];
	for (let index = first; index <= last; index++) {
		const tileStart = index * tileMs;
		const left = toLeft(tileStart);
		tiles.push({ sourceMs: tileStart, left, width: toLeft(tileStart + tileMs) - left });
	}
	return { tileMs, tiles };
}
