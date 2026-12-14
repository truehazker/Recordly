import { describe, expect, it } from "vitest";
import { FILMSTRIP_BASE_TILE_MS, getFilmstripTileMs, getFilmstripTiles } from "./filmstrip";

describe("filmstrip tiles", () => {
	it("picks the shortest doubling of one frame that is wide enough", () => {
		// 0.1 px per ms: one 30 fps frame is 3.3 px, so 60 px needs 32 frames.
		expect(getFilmstripTileMs(0.1, 60)).toBeCloseTo(FILMSTRIP_BASE_TILE_MS * 32);
		expect(getFilmstripTileMs(10, 60)).toBe(FILMSTRIP_BASE_TILE_MS);
	});

	it("keeps frames at their source time when the clip start is trimmed", () => {
		const tilesFor = (start: number) =>
			getFilmstripTiles({
				span: { start, end: 4000 },
				source: { start, end: 4000 },
				visible: { start: 0, end: 4000 },
				pxPerMs: 0.1,
				minTilePx: 60,
			}).tiles;
		const tileAt = (
			tiles: ReturnType<typeof tilesFor>,
			sourceMs: number,
			clipStart: number,
		) => {
			const tile = tiles.find((candidate) => Math.abs(candidate.sourceMs - sourceMs) < 1e-6);
			return tile && tile.left + clipStart * 0.1;
		};
		const untrimmed = tilesFor(0);
		const trimmed = tilesFor(1500);
		const sourceMs = trimmed[1].sourceMs;
		expect(tileAt(trimmed, sourceMs, 1500)).toBeCloseTo(tileAt(untrimmed, sourceMs, 0)!);
		// The first tile starts before the trimmed edge and is clipped by the block.
		expect(trimmed[0].left).toBeLessThanOrEqual(0);
	});

	it("maps a sped-up clip to its source and only covers the visible part", () => {
		const { tileMs, tiles } = getFilmstripTiles({
			span: { start: 2000, end: 4000 },
			source: { start: 10000, end: 14000 },
			visible: { start: 3000, end: 4000 },
			pxPerMs: 0.5,
			minTilePx: 60,
		});
		expect(tiles[0].sourceMs).toBeLessThanOrEqual(12000);
		expect(tiles[0].sourceMs + tileMs).toBeGreaterThan(12000);
		expect(tiles.at(-1)!.sourceMs).toBeLessThan(14000);
		// Half a timeline ms per source ms: each tile is half as wide in px as its source length.
		expect(tiles[0].width).toBeCloseTo(tileMs * 0.25);
	});

	it("has no tiles offscreen or for empty clips", () => {
		const base = { pxPerMs: 0.1, minTilePx: 60 };
		expect(
			getFilmstripTiles({
				...base,
				span: { start: 0, end: 1000 },
				source: { start: 0, end: 1000 },
				visible: { start: 2000, end: 3000 },
			}).tiles,
		).toEqual([]);
		expect(
			getFilmstripTiles({
				...base,
				span: { start: 0, end: 0 },
				source: { start: 0, end: 1000 },
				visible: { start: 0, end: 1000 },
			}).tiles,
		).toEqual([]);
	});
});
