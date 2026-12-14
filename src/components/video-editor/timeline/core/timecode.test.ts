import { describe, expect, it } from "vitest";
import { formatTimecode, frameAt, snapSpanToFrames, snapToFrame } from "./timecode";

describe("timecode", () => {
	it("formats HH:MM:SS:FF at the timeline frame rate", () => {
		expect(formatTimecode(0, 30)).toBe("00:00:00:00");
		expect(formatTimecode(1500, 30)).toBe("00:00:01:15");
		expect(formatTimecode(1500, 24)).toBe("00:00:01:12");
		expect(formatTimecode(3_723_000 + 500, 60)).toBe("01:02:03:30");
	});

	it("shows the frame on screen until the next frame starts", () => {
		expect(formatTimecode(33, 30)).toBe("00:00:00:01");
		expect(formatTimecode(66, 30)).toBe("00:00:00:01");
		expect(formatTimecode(999, 30)).toBe("00:00:00:29");
		expect(formatTimecode(1000, 30)).toBe("00:00:01:00");
	});

	it("snaps times to whole-millisecond frame starts that keep their frame", () => {
		expect(snapToFrame(40, 30)).toBe(33);
		expect(snapToFrame(60, 30)).toBe(67);
		expect(snapToFrame(1000, 24)).toBe(1000);
		for (let frame = 0; frame < 600; frame++) {
			for (const fps of [24, 30, 60]) {
				const start = snapToFrame((frame * 1000) / fps, fps);
				expect(frameAt(start, fps)).toBe(frame);
			}
		}
	});

	it("snaps the moved edge of a resize, or the start of a move without changing length", () => {
		expect(snapSpanToFrames({ start: 40, end: 1012 }, 30, "end")).toEqual({
			start: 40,
			end: 1000,
		});
		expect(snapSpanToFrames({ start: 40, end: 1040 }, 30)).toEqual({ start: 33, end: 1033 });
	});
});
