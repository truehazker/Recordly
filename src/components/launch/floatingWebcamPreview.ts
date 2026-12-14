import type { WebcamCorner } from "../video-editor/types";

export function canShowFloatingWebcamPreview(
	requested: boolean,
	hudOverlayMousePassthroughSupported: boolean | null,
): boolean {
	return requested && hudOverlayMousePassthroughSupported === true;
}

export function canToggleFloatingWebcamPreview(
	hudOverlayMousePassthroughSupported: boolean | null,
): boolean {
	return hudOverlayMousePassthroughSupported !== false;
}

interface Size {
	width: number;
	height: number;
}

interface Point {
	x: number;
	y: number;
}

// Toasts stack bottom-right, so the camera starts clear of them.
export const DEFAULT_FLOATING_WEBCAM_CORNER: WebcamCorner = "bottom-left";
const FLOATING_WEBCAM_EDGE_MARGIN = 24;
// iOS scroll deceleration, as Apple uses to project picture-in-picture flicks.
const FLOATING_WEBCAM_DECELERATION_RATE = 0.998;

const FLOATING_WEBCAM_SQUARE_SIDE = 230;

/** Every frame keeps the area of a 230px square, so wide frames don't dominate the screen. */
export function getFloatingWebcamSize(frame: Size): Size {
	const aspect = frame.width > 0 && frame.height > 0 ? frame.width / frame.height : 1;
	return {
		width: Math.round(FLOATING_WEBCAM_SQUARE_SIDE * Math.sqrt(aspect)),
		height: Math.round(FLOATING_WEBCAM_SQUARE_SIDE / Math.sqrt(aspect)),
	};
}

export function getFloatingWebcamCornerPosition(
	corner: WebcamCorner,
	camera: Size,
	viewport: Size,
): Point {
	const position = (start: boolean, cameraLength: number, viewportLength: number) => {
		const free = Math.max(0, viewportLength - cameraLength);
		return start
			? Math.min(FLOATING_WEBCAM_EDGE_MARGIN, free)
			: Math.max(0, free - FLOATING_WEBCAM_EDGE_MARGIN);
	};
	return {
		x: position(corner.endsWith("left"), camera.width, viewport.width),
		y: position(corner.startsWith("top"), camera.height, viewport.height),
	};
}

/** Picks the corner nearest to where the release velocity would carry the camera. */
export function getFloatingWebcamReleaseCorner(
	position: Point,
	velocity: Point,
	camera: Size,
	viewport: Size,
): WebcamCorner {
	const projection = (pixelsPerSecond: number) =>
		((pixelsPerSecond / 1000) * FLOATING_WEBCAM_DECELERATION_RATE) /
		(1 - FLOATING_WEBCAM_DECELERATION_RATE);
	const centerX = position.x + camera.width / 2 + projection(velocity.x);
	const centerY = position.y + camera.height / 2 + projection(velocity.y);
	const vertical = centerY < viewport.height / 2 ? "top" : "bottom";
	const horizontal = centerX < viewport.width / 2 ? "left" : "right";
	return `${vertical}-${horizontal}`;
}
