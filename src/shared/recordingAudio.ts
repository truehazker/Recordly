export const ECHO_CANCELLATION_MODES = ["auto", "on", "off"] as const;
export type EchoCancellationMode = (typeof ECHO_CANCELLATION_MODES)[number];
export const DEFAULT_ECHO_CANCELLATION_MODE: EchoCancellationMode = "auto";

/** Where the Mac played sound during a recording, as reported by the native recorder. */
export type AudioOutputRoute = "speakers" | "headphones";

/** An app whose sound can be recorded on its own instead of all system sound. */
export interface SystemAudioApp {
	bundleId: string;
	name: string;
	iconDataUrl?: string | null;
}

export function parseEchoCancellationMode(value: unknown): EchoCancellationMode {
	return ECHO_CANCELLATION_MODES.includes(value as EchoCancellationMode)
		? (value as EchoCancellationMode)
		: DEFAULT_ECHO_CANCELLATION_MODE;
}

/**
 * Auto cancels unless every route seen was headphones: an unknown or mixed route
 * may have played through speakers, and cancelling without echo costs little.
 */
export function shouldCancelEcho(
	mode: EchoCancellationMode,
	routes: readonly AudioOutputRoute[],
): boolean {
	if (mode !== "auto") return mode === "on";
	return routes.length === 0 || routes.some((route) => route !== "headphones");
}
