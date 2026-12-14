import type { Range } from "dnd-timeline";
import { FALLBACK_RANGE_MS, TARGET_MARKER_COUNT } from "./constants";

export interface TimelineScaleConfig {
	minItemDurationMs: number;
	defaultItemDurationMs: number;
	minVisibleRangeMs: number;
}

const TARGET_TIMESTAMP_SPACING_PX = 160;

// Labelled steps are whole frames below a second and whole seconds above it.
const SECOND_INTERVALS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];

function largestDivisorAtMost(value: number, limit: number) {
	for (let divisor = Math.floor(limit); divisor > 1; divisor--) {
		if (value % divisor === 0) return divisor;
	}
	return 1;
}

/** Ruler steps in frames: labels about every 160px, each split into a few even grid steps. */
export function calculateAxisScale(
	visibleRangeMs: number,
	widthPx: number | undefined,
	fps: number,
): {
	intervalMs: number;
	gridMs: number;
} {
	const markerCount = widthPx
		? Math.max(2, Math.floor(widthPx / TARGET_TIMESTAMP_SPACING_PX))
		: TARGET_MARKER_COUNT;
	const candidates = [
		...new Set([
			...[1, 2, 5, 10, fps / 2].filter((frames) => Number.isInteger(frames) && frames < fps),
			...SECOND_INTERVALS.map((seconds) => seconds * fps),
		]),
	].sort((left, right) => left - right);
	const visibleFrames = (visibleRangeMs * fps) / 1000;
	const intervalFrames =
		candidates.find((frames) => visibleFrames <= 0 || visibleFrames / frames <= markerCount) ??
		candidates[candidates.length - 1];
	// Four to six grid steps per label, always a whole number of frames.
	const gridFrames = largestDivisorAtMost(intervalFrames, intervalFrames / 4);
	return {
		intervalMs: (intervalFrames * 1000) / fps,
		gridMs: (gridFrames * 1000) / fps,
	};
}

export interface TimelineDivision {
	timeMs: number;
	/** Labelled ticks; the others subdivide the interval between them. */
	major: boolean;
}

/** Ticks of the grid inside the visible range; zooming in picks a finer grid. */
export function getTimelineDivisions(
	range: Range,
	durationMs: number,
	scale: { intervalMs: number; gridMs: number },
): TimelineDivision[] {
	const { intervalMs, gridMs } = scale;
	if (durationMs <= 0 || gridMs <= 0 || range.end <= range.start) return [];
	const stepsPerInterval = Math.max(1, Math.round(intervalMs / gridMs));
	const first = Math.ceil(Math.max(0, range.start) / gridMs);
	const last = Math.floor(Math.min(durationMs, range.end) / gridMs);
	const divisions: TimelineDivision[] = [];
	for (let index = first; index <= last; index++) {
		divisions.push({ timeMs: index * gridMs, major: index % stepsPerInterval === 0 });
	}
	return divisions;
}

export function calculateTimelineScale(durationSeconds: number): TimelineScaleConfig {
	const totalMs = Math.max(0, Math.round(durationSeconds * 1000));
	const minItemDurationMs = 100;

	const defaultItemDurationMs =
		totalMs > 0
			? Math.max(minItemDurationMs, Math.min(Math.round(totalMs * 0.05), 30000))
			: Math.max(minItemDurationMs, 1000);

	const minVisibleRangeMs = 300;

	return {
		minItemDurationMs,
		defaultItemDurationMs,
		minVisibleRangeMs,
	};
}

export function createInitialRange(totalMs: number): Range {
	if (totalMs > 0) {
		return { start: 0, end: totalMs };
	}

	return { start: 0, end: FALLBACK_RANGE_MS };
}

export function scaleTimelineRange(
	range: Range,
	totalMs: number,
	minimumSpanMs: number,
	factor: number,
): Range {
	if (totalMs <= 0) return range;

	const span = range.end - range.start;
	const scaledSpan = Math.min(totalMs, Math.max(minimumSpanMs, span * factor));
	const center = range.start + span / 2;
	const start = Math.max(0, Math.min(center - scaledSpan / 2, totalMs - scaledSpan));
	return { start, end: start + scaledSpan };
}

/** Scale the visible span while the time under `anchorFraction` of the width stays put. */
export function zoomTimelineRangeAt(
	range: Range,
	totalMs: number,
	minimumSpanMs: number,
	factor: number,
	anchorFraction: number,
): Range {
	if (totalMs <= 0) return range;
	const span = range.end - range.start;
	const fraction = Math.max(0, Math.min(1, anchorFraction));
	const anchorMs = range.start + span * fraction;
	const scaledSpan = Math.min(totalMs, Math.max(minimumSpanMs, span * factor));
	const start = Math.max(0, Math.min(anchorMs - scaledSpan * fraction, totalMs - scaledSpan));
	return { start, end: start + scaledSpan };
}

export function resizeTimelineRange(
	range: Range,
	previousTotalMs: number,
	totalMs: number,
	minimumSpanMs: number,
): Range {
	if (
		totalMs <= 0 ||
		previousTotalMs <= 0 ||
		(range.start <= 0 && range.end >= previousTotalMs)
	) {
		return createInitialRange(totalMs);
	}
	return scaleTimelineRange(range, totalMs, minimumSpanMs, 1);
}

export function normalizeWheelDeltaToPixels(delta: number, deltaMode: number) {
	if (deltaMode === 1) {
		return delta * 16;
	}

	if (deltaMode === 2) {
		return delta * 240;
	}

	return delta;
}

export function formatTimeLabel(milliseconds: number, intervalMs: number) {
	// Quarter seconds need two decimals, or 1.75 s would read as 1.8.
	const digits = intervalMs < 250 || intervalMs % 100 !== 0 ? 2 : intervalMs % 1000 !== 0 ? 1 : 0;
	const factor = 10 ** digits;
	const safeMs = Number.isFinite(milliseconds) ? Math.max(0, milliseconds) : 0;
	const total =
		(digits ? Math.round((safeMs / 1000) * factor) : Math.floor(safeMs / 1000)) / factor;
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor(total / 60) % 60;
	const seconds = (total % 60).toFixed(digits).padStart(digits ? 3 + digits : 2, "0");
	return hours
		? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
		: `${minutes}:${seconds}`;
}

export function formatPlayheadTime(ms: number): string {
	const rounded = Math.round(Math.max(0, ms) / 100) * 100;
	return rounded < 60000 ? `${(rounded / 1000).toFixed(1)}s` : formatTimeLabel(rounded, 500);
}
