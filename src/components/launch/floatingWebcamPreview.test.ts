import { describe, expect, it } from "vitest";

import {
	canShowFloatingWebcamPreview,
	canToggleFloatingWebcamPreview,
	getFloatingWebcamCornerPosition,
	getFloatingWebcamReleaseCorner,
} from "./floatingWebcamPreview";

describe("canShowFloatingWebcamPreview", () => {
	it("shows the floating preview only when it was requested and passthrough is supported", () => {
		expect(canShowFloatingWebcamPreview(true, true)).toBe(true);
		expect(canShowFloatingWebcamPreview(false, true)).toBe(false);
		expect(canShowFloatingWebcamPreview(true, false)).toBe(false);
		expect(canShowFloatingWebcamPreview(true, null)).toBe(false);
	});
});

describe("canToggleFloatingWebcamPreview", () => {
	it("keeps the toggle visible while support is unknown or available", () => {
		expect(canToggleFloatingWebcamPreview(null)).toBe(true);
		expect(canToggleFloatingWebcamPreview(true)).toBe(true);
	});

	it("hides the toggle when the platform cannot support the floating preview", () => {
		expect(canToggleFloatingWebcamPreview(false)).toBe(false);
	});
});

describe("floating webcam corners", () => {
	const camera = { width: 230, height: 230 };

	it("insets each corner from the screen edges", () => {
		const viewport = { width: 1440, height: 900 };
		expect(getFloatingWebcamCornerPosition("top-left", camera, viewport)).toEqual({
			x: 24,
			y: 24,
		});
		expect(getFloatingWebcamCornerPosition("bottom-right", camera, viewport)).toEqual({
			x: 1186,
			y: 646,
		});
	});

	it("keeps the camera on screen when the screen is barely larger than it", () => {
		const viewport = { width: 250, height: 240 };
		expect(getFloatingWebcamCornerPosition("top-left", camera, viewport)).toEqual({
			x: 20,
			y: 10,
		});
		expect(getFloatingWebcamCornerPosition("bottom-right", camera, viewport)).toEqual({
			x: 0,
			y: 0,
		});
	});

	it("lets a slow release settle in the quadrant it was dropped in", () => {
		const viewport = { width: 1000, height: 800 };
		expect(
			getFloatingWebcamReleaseCorner({ x: 600, y: 100 }, { x: -50, y: 0 }, camera, viewport),
		).toBe("top-right");
	});
});
