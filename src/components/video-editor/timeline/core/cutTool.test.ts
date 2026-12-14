import { describe, expect, it } from "vitest";
import { CUT_SNAP_PX, canCutAt, resolveCutLinePx } from "./cutTool";

describe("cut tool", () => {
	it("follows the pointer and snaps onto a nearby playhead", () => {
		expect(resolveCutLinePx(100, 300)).toEqual({ px: 100, snapped: false });
		expect(resolveCutLinePx(300 - CUT_SNAP_PX, 300)).toEqual({ px: 300, snapped: true });
		expect(resolveCutLinePx(300 + CUT_SNAP_PX + 1, 300)).toEqual({
			px: 300 + CUT_SNAP_PX + 1,
			snapped: false,
		});
		expect(resolveCutLinePx(300, null)).toEqual({ px: 300, snapped: false });
	});

	it("only cuts inside a clip, never on its edges or in a gap", () => {
		const clips = [
			{ start: 0, end: 1000 },
			{ start: 2000, end: 3000 },
		];
		expect(canCutAt(500, clips)).toBe(true);
		expect(canCutAt(1000, clips)).toBe(false);
		expect(canCutAt(1500, clips)).toBe(false);
		expect(canCutAt(2000, clips)).toBe(false);
	});
});
