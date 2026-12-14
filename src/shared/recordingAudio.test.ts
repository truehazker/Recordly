import { describe, expect, it } from "vitest";
import { parseEchoCancellationMode, shouldCancelEcho } from "./recordingAudio";

describe("echo cancellation", () => {
	it("cancels in auto mode unless only headphones played", () => {
		expect(shouldCancelEcho("auto", ["speakers"])).toBe(true);
		expect(shouldCancelEcho("auto", ["headphones"])).toBe(false);
		expect(shouldCancelEcho("auto", ["headphones", "speakers"])).toBe(true);
		expect(shouldCancelEcho("auto", [])).toBe(true);
	});

	it("follows an explicit choice regardless of the route", () => {
		expect(shouldCancelEcho("on", ["headphones"])).toBe(true);
		expect(shouldCancelEcho("off", ["speakers"])).toBe(false);
	});

	it("falls back to auto for unknown saved values", () => {
		expect(parseEchoCancellationMode("off")).toBe("off");
		expect(parseEchoCancellationMode("loud")).toBe("auto");
		expect(parseEchoCancellationMode(undefined)).toBe("auto");
	});
});
