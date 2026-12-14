import { type AnimationPlaybackControls, animate } from "motion";
import { useCallback, useLayoutEffect, useRef } from "react";
import type { WebcamCorner } from "../../video-editor/types";
import { getFloatingWebcamCornerPosition } from "../floatingWebcamPreview";

export interface WebcamPreviewPoint {
	x: number;
	y: number;
}

/** Places the floating camera in a viewport corner and springs it between corners. */
export function useWebcamPreviewGeometry({
	corner,
	showRecordingWebcamPreview,
}: {
	corner: WebcamCorner;
	showRecordingWebcamPreview: boolean;
}) {
	const recordingWebcamPreviewContainerRef = useRef<HTMLDivElement | null>(null);
	const webcamPreviewPositionRef = useRef<WebcamPreviewPoint>({ x: 0, y: 0 });
	const cornerRef = useRef(corner);
	cornerRef.current = corner;
	const snap = useRef<{ corner: WebcamCorner; animations: AnimationPlaybackControls[] } | null>(
		null,
	);

	const measure = useCallback(() => {
		const container = recordingWebcamPreviewContainerRef.current;
		return {
			camera: { width: container?.offsetWidth ?? 0, height: container?.offsetHeight ?? 0 },
			viewport: { width: window.innerWidth, height: window.innerHeight },
		};
	}, []);

	const setWebcamPreviewPosition = useCallback((position: WebcamPreviewPoint) => {
		webcamPreviewPositionRef.current = position;
		const container = recordingWebcamPreviewContainerRef.current;
		if (container) container.style.transform = `translate(${position.x}px, ${position.y}px)`;
	}, []);

	/** Leaves the camera at its current on-screen position, ready to be grabbed. */
	const stopWebcamPreviewSnap = useCallback(() => {
		for (const animation of snap.current?.animations ?? []) animation.stop();
		snap.current = null;
	}, []);

	const snapWebcamPreviewToCorner = useCallback(
		(target: WebcamCorner, velocity: WebcamPreviewPoint, onSettled: () => void) => {
			stopWebcamPreviewSnap();
			const { camera, viewport } = measure();
			const end = getFloatingWebcamCornerPosition(target, camera, viewport);
			if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
				setWebcamPreviewPosition(end);
				onSettled();
				return;
			}
			const live = { ...webcamPreviewPositionRef.current };
			const current = { corner: target, animations: [] as AnimationPlaybackControls[] };
			snap.current = current;
			let running = 2;
			// Separate axis springs keep each axis's release velocity.
			const spring = (axis: keyof WebcamPreviewPoint) =>
				animate(live[axis], end[axis], {
					type: "spring",
					visualDuration: 0.4,
					bounce: 0.2,
					velocity: velocity[axis],
					onUpdate: (value) => {
						live[axis] = value;
						setWebcamPreviewPosition({ ...live });
					},
					onComplete: () => {
						running -= 1;
						if (running > 0) return;
						if (snap.current === current) snap.current = null;
						onSettled();
					},
				});
			current.animations.push(spring("x"), spring("y"));
		},
		[measure, setWebcamPreviewPosition, stopWebcamPreviewSnap],
	);

	const placeWebcamPreviewAtCorner = useCallback(() => {
		stopWebcamPreviewSnap();
		const { camera, viewport } = measure();
		setWebcamPreviewPosition(
			getFloatingWebcamCornerPosition(cornerRef.current, camera, viewport),
		);
	}, [measure, setWebcamPreviewPosition, stopWebcamPreviewSnap]);

	useLayoutEffect(() => {
		if (!showRecordingWebcamPreview) return;
		// A snap already heading to this corner owns the motion until it lands.
		if (snap.current?.corner !== corner) placeWebcamPreviewAtCorner();
	}, [showRecordingWebcamPreview, corner, placeWebcamPreviewAtCorner]);

	useLayoutEffect(() => {
		if (!showRecordingWebcamPreview) return;
		const observer = new ResizeObserver(placeWebcamPreviewAtCorner);
		if (recordingWebcamPreviewContainerRef.current)
			observer.observe(recordingWebcamPreviewContainerRef.current);
		window.addEventListener("resize", placeWebcamPreviewAtCorner);
		return () => {
			observer.disconnect();
			window.removeEventListener("resize", placeWebcamPreviewAtCorner);
			stopWebcamPreviewSnap();
		};
	}, [showRecordingWebcamPreview, placeWebcamPreviewAtCorner, stopWebcamPreviewSnap]);

	return {
		recordingWebcamPreviewContainerRef,
		webcamPreviewPositionRef,
		setWebcamPreviewPosition,
		stopWebcamPreviewSnap,
		snapWebcamPreviewToCorner,
	};
}
