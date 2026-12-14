import { describe, expect, it } from "vitest";

import { resizeTimelineRange, zoomTimelineRangeAt } from "../core/time";
import { resolveTimelineWheelAction } from "./useTimelineRange";

describe("resizeTimelineRange", () => {
	it("keeps the selected zoom and position when a clip is shortened", () => {
		expect(resizeTimelineRange({ start: 2000, end: 5000 }, 10000, 8000, 300)).toEqual({
			start: 2000,
			end: 5000,
		});
	});

	it("moves a zoomed viewport back into bounds without shrinking it", () => {
		expect(resizeTimelineRange({ start: 7000, end: 10000 }, 10000, 8000, 300)).toEqual({
			start: 5000,
			end: 8000,
		});
	});

	it("continues to fit the whole timeline when it was already fully visible", () => {
		expect(resizeTimelineRange({ start: 0, end: 10000 }, 10000, 12000, 300)).toEqual({
			start: 0,
			end: 12000,
		});
	});
});

describe("resolveTimelineWheelAction", () => {
	it("zooms on vertical scrolling and pans on sideways scrolling", () => {
		expect(resolveTimelineWheelAction({ deltaX: 0, deltaY: 3, deltaMode: 1 })).toEqual({
			type: "zoom",
			deltaPx: 48,
		});
		expect(resolveTimelineWheelAction({ deltaX: 24, deltaY: 4, deltaMode: 0 })).toEqual({
			type: "pan",
			deltaPx: 24,
		});
	});

	it("pans on Shift-scroll and leaves Cmd/Ctrl and Option scrolling alone", () => {
		expect(
			resolveTimelineWheelAction({ deltaX: 0, deltaY: 20, deltaMode: 0, shiftKey: true }),
		).toEqual({ type: "pan", deltaPx: 20 });
		expect(
			resolveTimelineWheelAction({ deltaX: 0, deltaY: 20, deltaMode: 0, metaKey: true }),
		).toBeNull();
		expect(
			resolveTimelineWheelAction({ deltaX: 0, deltaY: 20, deltaMode: 0, altKey: true }),
		).toBeNull();
	});
});

describe("zoomTimelineRangeAt", () => {
	it("keeps the time under the pointer in place", () => {
		const zoomed = zoomTimelineRangeAt({ start: 0, end: 10000 }, 10000, 300, 0.5, 0.8);
		expect(zoomed).toEqual({ start: 4000, end: 9000 });
		expect(zoomed.start + (zoomed.end - zoomed.start) * 0.8).toBe(8000);
	});

	it("stays inside the timeline and its zoom limits", () => {
		expect(zoomTimelineRangeAt({ start: 4000, end: 9000 }, 10000, 300, 4, 0.5)).toEqual({
			start: 0,
			end: 10000,
		});
		expect(zoomTimelineRangeAt({ start: 0, end: 1000 }, 10000, 300, 0.01, 0)).toEqual({
			start: 0,
			end: 300,
		});
	});
});
