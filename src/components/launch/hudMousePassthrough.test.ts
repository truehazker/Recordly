import { describe, expect, it } from "vitest";

import { getHudInteractiveBounds, isPointerOverHudSurface } from "./hudMousePassthrough";

const hudBounds = { left: 100, top: 200, right: 300, bottom: 260 };

describe("HUD DOM surface collection", () => {
	it("reads live camera and popup rectangles separately and preserves the circular hit shape", () => {
		let cameraLeft = 500;
		const camera = {
			dataset: { floatingWebcamPreview: "circle", cornerRadius: "115", cornerExponent: "2" },
			getBoundingClientRect: () => ({
				left: cameraLeft,
				top: 100,
				right: cameraLeft + 230,
				bottom: 330,
			}),
		};
		const popup = { dataset: {}, getBoundingClientRect: () => hudBounds };
		const root = { querySelectorAll: () => [camera, popup] } as unknown as Document;
		const first = getHudInteractiveBounds(root);
		expect(first).toHaveLength(2);
		expect(first[0]).toEqual({
			left: 500,
			top: 100,
			right: 730,
			bottom: 330,
			corner: { radius: 115, exponent: 2 },
		});
		expect(isPointerOverHudSurface(first, 400, 230)).toBe(false);
		expect(isPointerOverHudSurface(first, 295, 255)).toBe(true);
		cameraLeft = 550;
		expect(getHudInteractiveBounds(root)[0].left).toBe(550);
	});
	it("follows a smoothed camera's corners, which fill more of the box than a circle", () => {
		const camera = {
			dataset: { cornerRadius: "105.8", cornerExponent: "3" },
			getBoundingClientRect: () => ({ left: 500, top: 100, right: 730, bottom: 330 }),
		};
		const bounds = getHudInteractiveBounds({
			querySelectorAll: () => [camera],
		} as unknown as Document);
		expect(isPointerOverHudSurface(bounds, 505, 105)).toBe(false);
		// Outside a circle of the same radius, inside the superellipse.
		expect(isPointerOverHudSurface(bounds, 530, 130)).toBe(true);
		expect(isPointerOverHudSurface(bounds, 615, 215)).toBe(true);
	});
	it("drops exiting and hidden toast cards while retaining the visible card's full bounds", () => {
		const cards = [{}, { hidden: "true" }, { exiting: "true" }].map((dataset) => ({
			dataset,
			getBoundingClientRect: () => hudBounds,
		}));
		const root = { querySelectorAll: () => cards } as unknown as Document;
		const bounds = getHudInteractiveBounds(root);
		expect(bounds).toHaveLength(1);
		expect(isPointerOverHudSurface(bounds, 101, 201)).toBe(true);
		expect(isPointerOverHudSurface(bounds, 301, 201)).toBe(false);
	});
});

describe("visible HUD hit areas", () => {
	it("passes through transparent side areas at the same height as the idle bar", () => {
		expect(isPointerOverHudSurface([hudBounds], 99, 230)).toBe(false);
		expect(isPointerOverHudSurface([hudBounds], 301, 230)).toBe(false);
		expect(isPointerOverHudSurface([hudBounds], 180, 230)).toBe(true);
	});
	it("keeps complete popover and webcam surfaces interactive without filling their gaps", () => {
		const popup = { left: 90, top: 20, right: 400, bottom: 180 };
		const camera = { left: 500, top: 150, right: 730, bottom: 380 };
		expect(isPointerOverHudSurface([hudBounds, popup, camera], 390, 170)).toBe(true);
		expect(isPointerOverHudSurface([hudBounds, popup, camera], 615, 260)).toBe(true);
		expect(isPointerOverHudSurface([hudBounds, popup, camera], 420, 230)).toBe(false);
	});
	it("ignores missing, hidden-sized and invalid layout bounds", () => {
		expect(
			isPointerOverHudSurface(
				[null, undefined, { left: 0, top: 0, right: 0, bottom: 0 }],
				0,
				0,
			),
		).toBe(false);
		expect(isPointerOverHudSurface([{ ...hudBounds, right: Number.NaN }], 180, 230)).toBe(
			false,
		);
	});
	it("passes clicks through the transparent corners around the circular camera", () => {
		const camera = {
			left: 500,
			top: 150,
			right: 730,
			bottom: 380,
			corner: { radius: 115, exponent: 2 },
		};
		expect(isPointerOverHudSurface([camera], 501, 151)).toBe(false);
		expect(isPointerOverHudSurface([camera], 615, 265)).toBe(true);
		expect(isPointerOverHudSurface([camera, hudBounds], 180, 230)).toBe(true);
	});
});
