/** How close, in pixels, the cut line must come to the playhead to snap onto it. */
export const CUT_SNAP_PX = 8;

/** Where the cut line sits for a pointer position; it jumps onto the playhead when close. */
export function resolveCutLinePx(pointerPx: number, playheadPx: number | null) {
	if (playheadPx !== null && Math.abs(pointerPx - playheadPx) <= CUT_SNAP_PX)
		return { px: playheadPx, snapped: true };
	return { px: pointerPx, snapped: false };
}

/** A cut must leave footage on both sides of it. */
export function canCutAt(timeMs: number, clips: readonly { start: number; end: number }[]) {
	return clips.some(({ start, end }) => timeMs > start && timeMs < end);
}
