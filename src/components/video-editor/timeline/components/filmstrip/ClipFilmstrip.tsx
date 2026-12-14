import { type Span, useTimelineContext } from "dnd-timeline";
import { useEffect, useMemo, useRef, useState } from "react";
import { getFilmstripTiles } from "../../core/filmstrip";
import { extractFrames, getCachedFrame } from "./frameCache";

// A coarser level holds every other frame of the finer one, so it can stand in while decoding.
const FALLBACK_LEVELS = 8;

function getFrameOrCoarser(path: string, sourceMs: number, tileMs: number) {
	for (let level = 0; level <= FALLBACK_LEVELS; level++) {
		const levelMs = tileMs * 2 ** level;
		const frame = getCachedFrame(path, Math.floor(sourceMs / levelMs + 1e-6) * levelMs);
		if (frame) return frame;
	}
	return undefined;
}

export function ClipFilmstrip({
	path,
	span,
	sourceSpan,
}: {
	path: string;
	span: Span;
	sourceSpan: Span;
}) {
	const { range, valueToPixels } = useTimelineContext();
	const ref = useRef<HTMLDivElement>(null);
	const [height, setHeight] = useState(0);
	const [, setDecodedCount] = useState(0);
	useEffect(() => {
		const node = ref.current;
		if (!node) return;
		const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	const pxPerMs = valueToPixels(1000) / 1000;
	const { tileMs, tiles } = useMemo(
		() =>
			height > 0
				? getFilmstripTiles({
						span,
						source: sourceSpan,
						visible: range,
						pxPerMs,
						minTilePx: Math.max(60, (height * 16) / 9),
					})
				: { tileMs: 0, tiles: [] },
		[height, span, sourceSpan, range, pxPerMs],
	);
	// dnd-timeline pads the content past an offscreen start, so this box begins at the visible edge.
	const contentStartPx = Math.max(0, range.start - span.start) * pxPerMs;
	const wantedTimes = tiles.map((tile) => tile.sourceMs).join(",");
	useEffect(() => {
		if (!wantedTimes) return;
		const controller = new AbortController();
		// Wait for zooming and scrolling to settle before decoding.
		const timer = setTimeout(() => {
			void extractFrames(path, wantedTimes.split(",").map(Number), controller.signal, () =>
				setDecodedCount((count) => count + 1),
			).catch(() => {
				/* Keep the clip's color when a source cannot be decoded. */
			});
		}, 120);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	}, [path, wantedTimes]);
	return (
		<div
			ref={ref}
			data-testid="clip-filmstrip"
			className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
			aria-hidden="true"
		>
			{tiles.map((tile) => {
				const frame = getFrameOrCoarser(path, tile.sourceMs, tileMs);
				return (
					<div
						key={tile.sourceMs}
						data-source-ms={Math.round(tile.sourceMs)}
						data-loaded={frame ? "" : undefined}
						className="absolute inset-y-0 bg-foreground/5"
						style={{
							left: tile.left - contentStartPx,
							width: tile.width,
							// A tile wider than one thumbnail repeats its frame, like other editors.
							backgroundImage: frame ? `url(${frame})` : undefined,
							backgroundSize: "auto 100%",
							backgroundRepeat: "repeat-x",
						}}
					/>
				);
			})}
		</div>
	);
}
