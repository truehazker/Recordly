import { describe, expect, it } from "vitest";
import { SOURCE_AUDIO_NORMALIZE_GAIN } from "@/components/video-editor/audio/audioTypes";
import {
	applySourceAudioTrackVolumes,
	applySourceAudioTrackVolumesForExport,
	resolveSourceTrackGain,
} from "./audioProcessorShared";

describe("source track gain", () => {
	it("multiplies track volume, clip volume and the normalize boost without an upper limit", () => {
		const clip = {
			mic: { volume: 1.5, normalize: true },
			system: { volume: 0.5, normalize: false },
		};
		const effective = applySourceAudioTrackVolumes(clip, { mic: 2, system: 0 });
		expect(resolveSourceTrackGain(effective, "mic")).toBeCloseTo(
			2 * 1.5 * SOURCE_AUDIO_NORMALIZE_GAIN,
		);
		expect(resolveSourceTrackGain(effective, "system")).toBe(0);
		expect(clip.mic.volume).toBe(1.5);
	});

	it("applies a track volume to clips without their own setting and leaves other tracks at unity", () => {
		const effective = applySourceAudioTrackVolumes({}, { mic: 0.25 });
		expect(resolveSourceTrackGain(effective, "mic")).toBe(0.25);
		expect(resolveSourceTrackGain(effective, "system")).toBe(1);
		expect(applySourceAudioTrackVolumes({}, { mic: -3 }).mic.volume).toBe(0);
	});

	it("folds track volumes into export defaults and clip overrides exactly once", () => {
		const defaults = { mic: { volume: 0.8, normalize: true } };
		const { sourceAudioTrackSettings, sourceAudioTrackSettingsByClip } =
			applySourceAudioTrackVolumesForExport(
				defaults,
				{
					quiet: { mic: { volume: 0.5, normalize: false } },
					systemOnly: { system: { volume: 2, normalize: false } },
				},
				{ mic: 2 },
			);
		// Exporters resolve a clip as its override merged over the defaults.
		const clipGain = (clipId: string) =>
			resolveSourceTrackGain(
				{ ...sourceAudioTrackSettings, ...sourceAudioTrackSettingsByClip[clipId] },
				"mic",
			);
		expect(clipGain("quiet")).toBe(1);
		expect(clipGain("systemOnly")).toBeCloseTo(1.6 * SOURCE_AUDIO_NORMALIZE_GAIN);
		expect(clipGain("unedited")).toBeCloseTo(1.6 * SOURCE_AUDIO_NORMALIZE_GAIN);
	});
});
