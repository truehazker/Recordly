import { describe, expect, it, vi } from "vitest";

const sources: unknown[] = [];
class FakeGain {
	gain = { value: 1 };
	connect = (target: unknown) => target;
}
class FakeContext {
	state = "running";
	destination = {};
	createGain = () => new FakeGain();
	createMediaElementSource = (element: unknown) => {
		sources.push(element);
		return { connect: (node: unknown) => node };
	};
}
vi.stubGlobal("AudioContext", FakeContext);
const { applyPreviewGain, clampGain } = await import("./previewGain");

const element = () => ({ volume: 1 }) as HTMLMediaElement;

describe("preview gain", () => {
	it("uses element volume up to 100% without touching Web Audio", () => {
		const video = element();
		applyPreviewGain(video, 0.4);
		expect(video.volume).toBe(0.4);
		expect(sources).not.toContain(video);
	});

	it("boosts above 100% through a gain node and keeps that route afterwards", () => {
		const audio = element();
		applyPreviewGain(audio, 3.5);
		expect(sources.filter((source) => source === audio)).toHaveLength(1);
		expect(audio.volume).toBe(1);
		applyPreviewGain(audio, 0.5);
		applyPreviewGain(audio, 2);
		// Turning it down again reuses the same node; an element can only be routed once.
		expect(sources.filter((source) => source === audio)).toHaveLength(1);
		expect(audio.volume).toBe(1);
	});

	it("treats negative and invalid gains as silence but sets no upper limit", () => {
		expect(clampGain(-1)).toBe(0);
		expect(clampGain(Number.NaN)).toBe(0);
		expect(clampGain(12)).toBe(12);
	});
});
