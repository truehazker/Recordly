import { CURSOR_MOTION_PRESETS } from "./cursorMotionPresets";
import type { PersistedDevMotionBlurSettings } from "./projectPersistenceTypes";
import {
	type AutoCaptionAnimation,
	type CaptureSourceKind,
	type ZoomTransitionEasing,
} from "./types";
export const PROJECT_VERSION = 2;

export const MACOS_DEFAULT_BORDER_RADIUS_PERCENT = 4;
const WINDOWS_DEFAULT_BORDER_RADIUS_PERCENT = 1;
export const WINDOWS_WINDOW_BORDER_RADIUS_PERCENT = 4;

export const LEGACY_BORDER_RADIUS_REFERENCE_PX = 1080;

export function isWindowsWindowRecording(
	kind: CaptureSourceKind | null,
	platform = typeof navigator === "undefined" ? "" : navigator.platform,
): boolean {
	return kind === "window" && /^win/i.test(platform);
}

export function getDefaultBorderRadiusPercent(
	platform = typeof navigator === "undefined" ? "" : navigator.platform,
	kind: CaptureSourceKind | null = null,
): number {
	if (isWindowsWindowRecording(kind, platform)) return WINDOWS_WINDOW_BORDER_RADIUS_PERCENT;
	if (/^win/i.test(platform)) return WINDOWS_DEFAULT_BORDER_RADIUS_PERCENT;
	return /mac/i.test(platform) ? MACOS_DEFAULT_BORDER_RADIUS_PERCENT : 0;
}

export function legacyBorderRadiusPixelsToPercent(value: number): number {
	return (value / LEGACY_BORDER_RADIUS_REFERENCE_PX) * 100;
}

export function migrateLegacyBorderRadius(value: number): number {
	// Older macOS projects used zero to signal the platform default.
	const platform = typeof navigator === "undefined" ? "" : navigator.platform;
	return value === 0 && /mac/i.test(platform)
		? MACOS_DEFAULT_BORDER_RADIUS_PERCENT
		: legacyBorderRadiusPixelsToPercent(value);
}

/** Corner radius of a standard toolbar window, in points, per macOS major version. */
export function getMacWindowCornerRadiusPt(macosMajorVersion: number): number {
	if (macosMajorVersion >= 27) return 20;
	if (macosMajorVersion === 26) return 26;
	return 10;
}

/**
 * The frame radius that gives the cropped recording a macOS window's corners.
 * The radius is a percentage of the shorter cropped side; `pixelsPerPoint` is the
 * recorded display's backing scale.
 */
export function getMacWindowBorderRadiusPercent({
	sourceSize,
	cropRegion,
	macosMajorVersion,
	pixelsPerPoint,
}: {
	sourceSize: { width: number; height: number };
	cropRegion: { width: number; height: number };
	macosMajorVersion: number;
	pixelsPerPoint: number;
}): number | null {
	const shorterSide = Math.min(
		sourceSize.width * cropRegion.width,
		sourceSize.height * cropRegion.height,
	);
	if (!(shorterSide > 0) || !(pixelsPerPoint > 0)) return null;
	const percent =
		(getMacWindowCornerRadiusPt(macosMajorVersion) * pixelsPerPoint * 100) / shorterSide;
	// The radius slider moves in 0.1% steps.
	return clamp(Math.round(percent * 10) / 10, 0.1, 50);
}

export const DEFAULT_MOTION_PRESET = CURSOR_MOTION_PRESETS.focused;

export function isFiniteNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

export function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

export function stripPersistedDevMotionBlurSettings<T extends PersistedDevMotionBlurSettings>(
	editor: T,
): Omit<T, keyof PersistedDevMotionBlurSettings> {
	const { zoomMotionBlurTuning: _zoomMotionBlurTuning, ...persistedEditor } = editor;

	return persistedEditor;
}

export function normalizeZoomTransitionEasing(
	value: unknown,
	fallback: ZoomTransitionEasing,
): ZoomTransitionEasing {
	return value === "recordly" ||
		value === "glide" ||
		value === "smooth" ||
		value === "snappy" ||
		value === "linear"
		? value
		: fallback;
}

export function normalizeAutoCaptionAnimation(
	value: unknown,
	fallback: AutoCaptionAnimation,
): AutoCaptionAnimation {
	return value === "none" || value === "fade" || value === "rise" || value === "pop"
		? value
		: fallback;
}
