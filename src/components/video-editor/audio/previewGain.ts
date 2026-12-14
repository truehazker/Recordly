/** Slider range for volume; typed values may go higher. */
export const VOLUME_SLIDER_MAX = 2;

/** Negative or invalid gains are silent; there is deliberately no upper limit. */
export function clampGain(gain: number): number {
	return Number.isFinite(gain) ? Math.max(0, gain) : 0;
}

let context: AudioContext | null = null;
const boosts = new WeakMap<HTMLMediaElement, GainNode>();

function boostNode(element: HTMLMediaElement): GainNode {
	const existing = boosts.get(element);
	if (existing) return existing;
	context ??= new AudioContext({ latencyHint: "interactive" });
	// An element joins the graph for good, so only elements that ever exceed 100% are routed.
	const node = context.createGain();
	context.createMediaElementSource(element).connect(node).connect(context.destination);
	boosts.set(element, node);
	return node;
}

/** Plays an element at any gain; element volume stops at 1, so louder gains pass through Web Audio. */
export function applyPreviewGain(element: HTMLMediaElement, gain: number) {
	const safeGain = clampGain(gain);
	if (safeGain <= 1 && !boosts.has(element)) {
		element.volume = safeGain;
		return;
	}
	const node = boostNode(element);
	element.volume = 1;
	node.gain.value = safeGain;
	if (context?.state === "suspended") void context.resume().catch(() => undefined);
}
