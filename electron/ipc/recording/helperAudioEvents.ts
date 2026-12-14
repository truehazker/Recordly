import type { AudioOutputRoute } from "../../../src/shared/recordingAudio";

/** Routes the native recorder reported while the microphone was recording. */
export function parseAudioOutputRoutes(helperOutput: string): AudioOutputRoute[] {
	return [...helperOutput.matchAll(/^AUDIO_OUTPUT_ROUTE: (speakers|headphones)$/gmu)].map(
		(match) => match[1] as AudioOutputRoute,
	);
}

/**
 * What happened when the chosen app's audio stream stopped mid-recording:
 * "all-audio" means the rest has all computer audio, "silent" that system audio was lost.
 */
export function parseSystemAudioAppStop(helperOutput: string): "all-audio" | "silent" | null {
	if (!/^SYSTEM_AUDIO_APP_STREAM_STOPPED:/mu.test(helperOutput)) return null;
	return /^SYSTEM_AUDIO_APP_FALLBACK:/mu.test(helperOutput) ? "all-audio" : "silent";
}
