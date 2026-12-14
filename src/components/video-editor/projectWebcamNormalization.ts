import type { ProjectEditorState } from "./projectPersistenceTypes";
import { clamp, isFiniteNumber } from "./projectPersistenceUtils";
import {
	DEFAULT_WEBCAM_MARGIN,
	DEFAULT_WEBCAM_OVERLAY,
	DEFAULT_WEBCAM_POSITION_PRESET,
	DEFAULT_WEBCAM_POSITION_X,
	DEFAULT_WEBCAM_POSITION_Y,
	DEFAULT_WEBCAM_REACT_TO_ZOOM,
	DEFAULT_WEBCAM_ROUNDNESS,
	DEFAULT_WEBCAM_SHADOW,
	DEFAULT_WEBCAM_SIZE,
	DEFAULT_WEBCAM_TIME_OFFSET_MS,
	WEBCAM_ROUNDNESS_VERSION,
	WEBCAM_SHAPE_PRESETS,
	type WebcamOverlaySettings,
	type WebcamShapeGeometry,
} from "./types";
import { isWebcamCorner, normalizeWebcamCropRegion } from "./webcamOverlay";

// Saves before corner smoothing drew squircles with superellipse exponent 2.4.
const LEGACY_SQUIRCLE_CORNER_SMOOTHING = 26;

/** Saves before corner smoothing stored a shape name; keep how they looked. */
function normalizeWebcamShapeGeometry(
	webcam: Partial<WebcamOverlaySettings> & { shape?: unknown },
	hasSavedWebcam: boolean,
	width: number,
	height: number,
): WebcamShapeGeometry {
	const roundness =
		webcam.roundnessVersion === WEBCAM_ROUNDNESS_VERSION && isFiniteNumber(webcam.roundness)
			? clamp(webcam.roundness, 0, 100)
			: DEFAULT_WEBCAM_ROUNDNESS;
	if (isFiniteNumber(webcam.cornerSmoothing))
		return { width, height, roundness, cornerSmoothing: clamp(webcam.cornerSmoothing, 0, 100) };
	if (!hasSavedWebcam || webcam.shape === "circle")
		return { ...WEBCAM_SHAPE_PRESETS.circle, width, height: width };
	if (webcam.shape === "rectangle") return { width, height, roundness, cornerSmoothing: 0 };
	return { width, height, roundness, cornerSmoothing: LEGACY_SQUIRCLE_CORNER_SMOOTHING };
}

export function normalizeProjectWebcam(editor: Partial<ProjectEditorState>): WebcamOverlaySettings {
	const webcam: Partial<WebcamOverlaySettings> & { shape?: unknown } =
		editor.webcam && typeof editor.webcam === "object" ? editor.webcam : {};

	const webcamSourcePath = typeof webcam.sourcePath === "string" ? webcam.sourcePath : null;
	const geometry = normalizeWebcamShapeGeometry(
		webcam,
		Boolean(editor.webcam),
		isFiniteNumber(webcam.width)
			? clamp(webcam.width, 10, 100)
			: isFiniteNumber(webcam.size)
				? clamp(webcam.size, 10, 100)
				: DEFAULT_WEBCAM_SIZE,
		isFiniteNumber(webcam.height)
			? clamp(webcam.height, 10, 100)
			: isFiniteNumber(webcam.size)
				? clamp(webcam.size, 10, 100)
				: DEFAULT_WEBCAM_SIZE,
	);

	const legacyZoomScaleEffect = isFiniteNumber(
		(webcam as Partial<{ zoomScaleEffect: number }>).zoomScaleEffect,
	)
		? (webcam as Partial<{ zoomScaleEffect: number }>).zoomScaleEffect
		: null;
	return {
		previewFrame: webcam.previewFrame === "standard" ? "standard" : "soft-blur",
		visibleRanges: Array.isArray(webcam.visibleRanges)
			? webcam.visibleRanges
					.filter(
						(range) =>
							isFiniteNumber(range?.startMs) &&
							isFiniteNumber(range?.endMs) &&
							range.startMs >= 0 &&
							range.endMs > range.startMs,
					)
					.map(({ startMs, endMs }) => ({ startMs, endMs }))
			: undefined,
		enabled:
			typeof webcam.enabled === "boolean" ? webcam.enabled : DEFAULT_WEBCAM_OVERLAY.enabled,
		sourcePath: webcamSourcePath,
		loop: typeof webcam.loop === "boolean" ? webcam.loop : undefined,
		mirror: typeof webcam.mirror === "boolean" ? webcam.mirror : DEFAULT_WEBCAM_OVERLAY.mirror,
		cropRegion: normalizeWebcamCropRegion(webcam.cropRegion),
		positionPreset:
			webcam.positionPreset === "top-left" ||
			webcam.positionPreset === "top-center" ||
			webcam.positionPreset === "top-right" ||
			webcam.positionPreset === "center-left" ||
			webcam.positionPreset === "center" ||
			webcam.positionPreset === "center-right" ||
			webcam.positionPreset === "bottom-left" ||
			webcam.positionPreset === "bottom-center" ||
			webcam.positionPreset === "bottom-right" ||
			webcam.positionPreset === "custom"
				? webcam.positionPreset
				: isWebcamCorner(webcam.corner)
					? webcam.corner
					: DEFAULT_WEBCAM_POSITION_PRESET,
		positionX: isFiniteNumber(webcam.positionX)
			? clamp(webcam.positionX, 0, 1)
			: DEFAULT_WEBCAM_POSITION_X,
		positionY: isFiniteNumber(webcam.positionY)
			? clamp(webcam.positionY, 0, 1)
			: DEFAULT_WEBCAM_POSITION_Y,
		corner: isWebcamCorner(webcam.corner) ? webcam.corner : DEFAULT_WEBCAM_OVERLAY.corner,
		size: isFiniteNumber(webcam.size) ? clamp(webcam.size, 10, 100) : DEFAULT_WEBCAM_SIZE,
		...geometry,
		reactToZoom:
			typeof webcam.reactToZoom === "boolean"
				? webcam.reactToZoom
				: legacyZoomScaleEffect != null
					? legacyZoomScaleEffect > 0
					: DEFAULT_WEBCAM_REACT_TO_ZOOM,
		roundnessVersion: WEBCAM_ROUNDNESS_VERSION,
		shadow: isFiniteNumber(webcam.shadow) ? clamp(webcam.shadow, 0, 1) : DEFAULT_WEBCAM_SHADOW,
		timeOffsetMs: isFiniteNumber(webcam.timeOffsetMs)
			? Math.round(webcam.timeOffsetMs)
			: DEFAULT_WEBCAM_TIME_OFFSET_MS,
		margin: isFiniteNumber(webcam.margin) ? clamp(webcam.margin, 0, 96) : DEFAULT_WEBCAM_MARGIN,
	};
}
