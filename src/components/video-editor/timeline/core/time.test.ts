import { describe, expect, it } from "vitest";
import {
	calculateAxisScale,
	calculateTimelineScale,
	createInitialRange,
	formatPlayheadTime,
	formatTimeLabel,
	getTimelineDivisions,
	normalizeWheelDeltaToPixels,
	scaleTimelineRange,
} from "./time";

describe("timeline core/time", () => {
	it("creates fallback range for empty or invalid duration", () => {
		expect(createInitialRange(0)).toEqual({ start: 0, end: 1000 });
		expect(createInitialRange(-10)).toEqual({ start: 0, end: 1000 });
		expect(createInitialRange(2500)).toEqual({ start: 0, end: 2500 });
	});

	it("computes scale defaults and caps", () => {
		expect(calculateTimelineScale(0)).toEqual({
			minItemDurationMs: 100,
			defaultItemDurationMs: 1000,
			minVisibleRangeMs: 300,
		});
		expect(calculateTimelineScale(1).defaultItemDurationMs).toBe(100);
		expect(calculateTimelineScale(100).defaultItemDurationMs).toBe(5000);
		expect(calculateTimelineScale(10_000).defaultItemDurationMs).toBe(30000);
	});

	it("zooms the timeline around its center and reverses the step", () => {
		const range = { start: 1000, end: 5000 };
		const zoomed = scaleTimelineRange(range, 6000, 300, 0.75);
		expect(zoomed).toEqual({ start: 1500, end: 4500 });
		expect(scaleTimelineRange(zoomed, 6000, 300, 4 / 3)).toEqual(range);
	});

	it("clamps the visible range at the timeline edges and on short clips", () => {
		expect(scaleTimelineRange({ start: 0, end: 3000 }, 6000, 300, 4 / 3)).toEqual({
			start: 0,
			end: 4000,
		});
		expect(scaleTimelineRange({ start: 3000, end: 6000 }, 6000, 300, 4 / 3)).toEqual({
			start: 2000,
			end: 6000,
		});
		expect(scaleTimelineRange({ start: 0, end: 200 }, 200, 300, 0.75)).toEqual({
			start: 0,
			end: 200,
		});
	});

	it("formats timeline labels in fractional, whole-second, and hour modes", () => {
		expect(formatTimeLabel(1234, 100)).toBe("0:01.23");
		expect(formatTimeLabel(1234, 500)).toBe("0:01.2");
		expect(formatTimeLabel(61_900, 1000)).toBe("1:01");
		expect(formatTimeLabel(3_661_999, 1000)).toBe("1:01:01");
	});

	it("formats playhead labels for sub-minute and minute timelines", () => {
		expect(formatPlayheadTime(1234)).toBe("1.2s");
		expect(formatPlayheadTime(61_400)).toBe("1:01.4");
	});

	it("normalizes wheel delta by deltaMode", () => {
		expect(normalizeWheelDeltaToPixels(2, 0)).toBe(2);
		expect(normalizeWheelDeltaToPixels(2, 1)).toBe(32);
		expect(normalizeWheelDeltaToPixels(2, 2)).toBe(480);
		expect(normalizeWheelDeltaToPixels(-3, 1)).toBe(-48);
	});

	it("picks fine and coarse axis scales based on visible range", () => {
		const tiny = calculateAxisScale(1, undefined, 30);
		const typical = calculateAxisScale(2000, undefined, 30);
		const huge = calculateAxisScale(24 * 60 * 60 * 1000, undefined, 30);

		expect(tiny.intervalMs).toBeGreaterThan(0);
		expect(tiny.gridMs).toBeGreaterThan(0);
		expect(typical.intervalMs).toBeGreaterThanOrEqual(tiny.intervalMs);
		expect(huge.intervalMs).toBeGreaterThanOrEqual(typical.intervalMs);
	});
});

describe("readable timeline ruler", () => {
	it("carries fractional rounding into the next minute", () => {
		expect(formatTimeLabel(59999, 100)).toBe("1:00.00");
		expect(formatPlayheadTime(59999)).toBe("1:00.0");
		expect(formatTimeLabel(3599999, 100)).toBe("1:00:00.00");
	});
	it("shows quarter-second labels exactly", () => {
		expect(formatTimeLabel(1750, 250)).toBe("0:01.75");
		expect(formatTimeLabel(1500, 500)).toBe("0:01.5");
		expect(formatTimeLabel(2000, 1000)).toBe("0:02");
	});
	it("reduces tick density in narrow windows", () => {
		expect(calculateAxisScale(10000, 400, 30).intervalMs).toBeGreaterThan(
			calculateAxisScale(10000, 1600, 30).intervalMs,
		);
	});
});

describe("timeline divisions", () => {
	it("subdivides each labelled interval and only covers the visible range", () => {
		const divisions = getTimelineDivisions({ start: 900, end: 3100 }, 6000, {
			intervalMs: 1000,
			gridMs: 250,
		});
		expect(divisions.map(({ timeMs }) => timeMs)).toEqual([
			1000, 1250, 1500, 1750, 2000, 2250, 2500, 2750, 3000,
		]);
		expect(divisions.filter(({ major }) => major).map(({ timeMs }) => timeMs)).toEqual([
			1000, 2000, 3000,
		]);
	});

	it("adds divisions when zooming in and stops at the end of the video", () => {
		const count = (visibleMs: number) =>
			getTimelineDivisions(
				{ start: 0, end: visibleMs },
				60000,
				calculateAxisScale(visibleMs, 1200, 30),
			).length;
		expect(count(4000)).toBeGreaterThan(0);
		expect(count(4000) / 4000).toBeGreaterThan(count(60000) / 60000);
		expect(
			getTimelineDivisions({ start: 0, end: 10000 }, 2000, {
				intervalMs: 1000,
				gridMs: 500,
			}).at(-1)?.timeMs,
		).toBe(2000);
	});

	it("steps in whole frames, down to single frames when zoomed in", () => {
		for (const fps of [24, 30, 60]) {
			const frameMs = 1000 / fps;
			for (const visibleMs of [100, 1000, 10000, 60000, 600000, 3600000, 36000000]) {
				const { intervalMs, gridMs } = calculateAxisScale(visibleMs, 1200, fps);
				const intervalFrames = intervalMs / frameMs;
				const gridFrames = gridMs / frameMs;
				expect(intervalFrames).toBeCloseTo(Math.round(intervalFrames), 9);
				expect(gridFrames).toBeCloseTo(Math.round(gridFrames), 9);
				expect(Math.round(intervalFrames) % Math.round(gridFrames)).toBe(0);
			}
			expect(calculateAxisScale(100, 1200, fps).gridMs).toBeCloseTo(frameMs, 9);
		}
	});
});
