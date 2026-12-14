import { describe, expect, it } from "vitest";
import { parseAudioOutputRoutes, parseSystemAudioAppStop } from "./helperAudioEvents";

describe("parseAudioOutputRoutes", () => {
	it("reads every route the recorder reported", () => {
		const output =
			"Recording started\nAUDIO_OUTPUT_ROUTE: speakers\nfoo\nAUDIO_OUTPUT_ROUTE: headphones\n";
		expect(parseAudioOutputRoutes(output)).toEqual(["speakers", "headphones"]);
		expect(parseAudioOutputRoutes("Recording started\n")).toEqual([]);
	});
});

describe("parseSystemAudioAppStop", () => {
	it("tells a switch to all computer audio from lost audio", () => {
		const stopped = "SYSTEM_AUDIO_APP_STREAM_STOPPED: The app quit\n";
		expect(parseSystemAudioAppStop(`${stopped}SYSTEM_AUDIO_APP_FALLBACK: all\n`)).toBe(
			"all-audio",
		);
		expect(
			parseSystemAudioAppStop(`${stopped}SYSTEM_AUDIO_APP_FALLBACK_FAILED: denied\n`),
		).toBe("silent");
		expect(parseSystemAudioAppStop("Recording started\n")).toBeNull();
	});
});
