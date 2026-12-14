import { createContext, useContext } from "react";
import { DEFAULT_MP4_EXPORT_FRAME_RATE } from "../../exportPreferences";

/** Timeline frames follow the export frame rate, like a sequence's frame rate in an NLE. */
export const TimelineFrameRateContext = createContext<number>(DEFAULT_MP4_EXPORT_FRAME_RATE);
export const useTimelineFrameRate = () => useContext(TimelineFrameRateContext);

/**
 * The frame showing at a time. Frame starts are stored rounded to whole milliseconds,
 * so half a millisecond of tolerance keeps a stored start on its own frame.
 */
export function frameAt(ms: number, fps: number): number {
	return Math.floor(((Math.max(0, ms) + 0.5) * fps) / 1000);
}

/** Start of a frame, in whole milliseconds. */
export function frameStartMs(frame: number, fps: number): number {
	return Math.round((frame * 1000) / fps);
}

/** The nearest frame start to a time. */
export function snapToFrame(ms: number, fps: number): number {
	return frameStartMs(Math.round((ms * fps) / 1000), fps);
}

/** Snaps one edge, or moves the whole span so its start lands on a frame. */
export function snapSpanToFrames<T extends { start: number; end: number }>(
	span: T,
	fps: number,
	edge?: "start" | "end",
): T {
	if (edge) return { ...span, [edge]: snapToFrame(span[edge], fps) };
	const delta = snapToFrame(span.start, fps) - span.start;
	return { ...span, start: span.start + delta, end: span.end + delta };
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Non-drop-frame SMPTE timecode, HH:MM:SS:FF. */
export function formatTimecode(ms: number, fps: number): string {
	const frames = frameAt(ms, fps);
	const totalSeconds = Math.floor(frames / fps);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor(totalSeconds / 60) % 60;
	return `${pad(hours)}:${pad(minutes)}:${pad(totalSeconds % 60)}:${pad(frames % fps)}`;
}
