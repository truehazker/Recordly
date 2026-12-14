import { type PointerEvent, useCallback, useEffect, useRef } from "react";
import type { WebcamCorner } from "../../video-editor/types";
import { getFloatingWebcamReleaseCorner } from "../floatingWebcamPreview";
import { getHudInteractiveBounds, isPointerOverHudSurface } from "../hudMousePassthrough";
import type { useWebcamPreviewGeometry, WebcamPreviewPoint } from "./useWebcamPreviewGeometry";

const WEBCAM_PREVIEW_DRAG_THRESHOLD = 6;
// Only the last moments of a drag describe the throw; older moves are stale.
const WEBCAM_PREVIEW_VELOCITY_WINDOW_MS = 100;

interface PointerSample {
	clientX: number;
	clientY: number;
	time: number;
}

function getReleaseVelocity(samples: PointerSample[], releaseTime: number): WebcamPreviewPoint {
	const recent = samples.filter(
		(sample) => releaseTime - sample.time <= WEBCAM_PREVIEW_VELOCITY_WINDOW_MS,
	);
	const first = recent[0];
	const last = recent[recent.length - 1];
	const seconds = first && last ? (last.time - first.time) / 1000 : 0;
	if (!first || !last || seconds <= 0) return { x: 0, y: 0 };
	return {
		x: (last.clientX - first.clientX) / seconds,
		y: (last.clientY - first.clientY) / seconds,
	};
}

/** Drags the floating camera 1:1 and throws it to the corner its momentum points at. */
export function useWebcamPreviewPointer({
	showRecordingWebcamPreview,
	onCornerChange,
	geometry,
}: {
	showRecordingWebcamPreview: boolean;
	onCornerChange: (corner: WebcamCorner) => void;
	geometry: ReturnType<typeof useWebcamPreviewGeometry>;
}) {
	const {
		recordingWebcamPreviewContainerRef,
		webcamPreviewPositionRef,
		setWebcamPreviewPosition,
		stopWebcamPreviewSnap,
		snapWebcamPreviewToCorner,
	} = geometry;
	const previewDragMoveRafRef = useRef<number | null>(null);
	const previewDragPendingPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
	const webcamPreviewDragStartRef = useRef<{
		pointerId: number;
		startX: number;
		startY: number;
		origin: WebcamPreviewPoint;
		dragging: boolean;
		samples: PointerSample[];
	} | null>(null);
	const isWebcamPreviewDraggingRef = useRef(false);
	const lastPreviewPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
	const restorePreviewCursorRef = useRef<(() => void) | null>(null);
	const restorePreviewCursor = useCallback(() => {
		restorePreviewCursorRef.current?.();
		restorePreviewCursorRef.current = null;
	}, []);
	const setPreviewCursor = useCallback((cursor: string) => {
		const root = document.documentElement;
		if (!restorePreviewCursorRef.current) {
			const previousAttribute = root.getAttribute("data-webcam-preview-cursor");
			const previousValue = root.style.getPropertyValue("--webcam-preview-cursor");
			const previousPriority = root.style.getPropertyPriority("--webcam-preview-cursor");
			restorePreviewCursorRef.current = () => {
				if (previousAttribute === null) root.removeAttribute("data-webcam-preview-cursor");
				else root.setAttribute("data-webcam-preview-cursor", previousAttribute);
				if (previousValue)
					root.style.setProperty(
						"--webcam-preview-cursor",
						previousValue,
						previousPriority,
					);
				else root.style.removeProperty("--webcam-preview-cursor");
			};
		}
		root.setAttribute("data-webcam-preview-cursor", cursor);
		root.style.setProperty("--webcam-preview-cursor", cursor);
	}, []);
	const handleWebcamPreviewPointerOver = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			if (webcamPreviewDragStartRef.current) return;
			if ((event.target as HTMLElement).closest("button, input, a, [role=button]")) {
				restorePreviewCursor();
				return;
			}
			setPreviewCursor("grab");
		},
		[setPreviewCursor, restorePreviewCursor],
	);
	const handleWebcamPreviewPointerLeave = useCallback(() => {
		if (!webcamPreviewDragStartRef.current) restorePreviewCursor();
	}, [restorePreviewCursor]);
	useEffect(() => {
		if (!showRecordingWebcamPreview) restorePreviewCursor();
	}, [showRecordingWebcamPreview, restorePreviewCursor]);

	const restorePassthroughUnlessHovered = useCallback(
		(pointer: { clientX: number; clientY: number } | null) => {
			if (
				pointer &&
				!isPointerOverHudSurface(
					getHudInteractiveBounds(document),
					pointer.clientX,
					pointer.clientY,
				)
			) {
				window.electronAPI?.hudOverlaySetIgnoreMouse?.(true);
			}
		},
		[],
	);

	const handleWebcamPreviewPointerDown = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			if (
				event.button !== 0 ||
				webcamPreviewDragStartRef.current ||
				!event.currentTarget.contains(event.target as Node) ||
				(event.target as HTMLElement).closest("button, input, a, [role=button]")
			) {
				return;
			}

			// Catching the camera mid-snap holds it where it is on screen.
			stopWebcamPreviewSnap();
			event.preventDefault();
			setPreviewCursor("grabbing");
			lastPreviewPointerRef.current = { clientX: event.clientX, clientY: event.clientY };
			window.electronAPI?.hudOverlaySetIgnoreMouse?.(false);
			webcamPreviewDragStartRef.current = {
				pointerId: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				origin: { ...webcamPreviewPositionRef.current },
				dragging: false,
				samples: [],
			};
			event.currentTarget.setPointerCapture(event.pointerId);
		},
		[setPreviewCursor, stopWebcamPreviewSnap, webcamPreviewPositionRef],
	);

	const applyWebcamPreviewDragPosition = useCallback(
		(clientX: number, clientY: number) => {
			const dragState = webcamPreviewDragStartRef.current;
			const container = recordingWebcamPreviewContainerRef.current;
			if (!dragState || !container) return;
			const maxX = Math.max(0, window.innerWidth - container.offsetWidth);
			const maxY = Math.max(0, window.innerHeight - container.offsetHeight);
			setWebcamPreviewPosition({
				x: Math.min(Math.max(0, dragState.origin.x + clientX - dragState.startX), maxX),
				y: Math.min(Math.max(0, dragState.origin.y + clientY - dragState.startY), maxY),
			});
		},
		[recordingWebcamPreviewContainerRef, setWebcamPreviewPosition],
	);

	const handleWebcamPreviewPointerMove = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			const dragState = webcamPreviewDragStartRef.current;
			if (!dragState) {
				handleWebcamPreviewPointerOver(event);
				return;
			}
			if (dragState.pointerId !== event.pointerId) return;
			lastPreviewPointerRef.current = { clientX: event.clientX, clientY: event.clientY };

			const deltaX = event.clientX - dragState.startX;
			const deltaY = event.clientY - dragState.startY;
			if (!dragState.dragging && Math.hypot(deltaX, deltaY) < WEBCAM_PREVIEW_DRAG_THRESHOLD)
				return;

			dragState.dragging = true;
			isWebcamPreviewDraggingRef.current = true;
			dragState.samples.push({
				clientX: event.clientX,
				clientY: event.clientY,
				time: event.timeStamp,
			});
			previewDragPendingPointerRef.current = {
				clientX: event.clientX,
				clientY: event.clientY,
			};
			if (previewDragMoveRafRef.current !== null) return;

			previewDragMoveRafRef.current = requestAnimationFrame(() => {
				previewDragMoveRafRef.current = null;
				const pointer = previewDragPendingPointerRef.current;
				previewDragPendingPointerRef.current = null;
				if (pointer) applyWebcamPreviewDragPosition(pointer.clientX, pointer.clientY);
			});
		},
		[applyWebcamPreviewDragPosition, handleWebcamPreviewPointerOver],
	);

	const handleWebcamPreviewPointerUp = useCallback(
		(event: PointerEvent<HTMLDivElement>) => {
			const dragState = webcamPreviewDragStartRef.current;
			if (!dragState || dragState.pointerId !== event.pointerId) return;
			const releasePointer =
				event.type === "pointerup" ? event : lastPreviewPointerRef.current;
			if (previewDragMoveRafRef.current !== null) {
				cancelAnimationFrame(previewDragMoveRafRef.current);
				previewDragMoveRafRef.current = null;
			}
			// Commit the release position even when the final animation frame hasn't run.
			// Cancellation keeps the last actual move; its event coordinates may be synthetic.
			if (dragState.dragging) {
				const pointer =
					event.type === "pointerup" ? event : previewDragPendingPointerRef.current;
				if (pointer) applyWebcamPreviewDragPosition(pointer.clientX, pointer.clientY);
			}
			previewDragPendingPointerRef.current = null;
			webcamPreviewDragStartRef.current = null;
			isWebcamPreviewDraggingRef.current = false;
			restorePreviewCursor();
			lastPreviewPointerRef.current = null;
			if (event.currentTarget.hasPointerCapture(event.pointerId)) {
				event.currentTarget.releasePointerCapture(event.pointerId);
			}
			const container = recordingWebcamPreviewContainerRef.current;
			if (!dragState.dragging || !container) {
				restorePassthroughUnlessHovered(releasePointer);
				return;
			}
			const velocity =
				event.type === "pointerup"
					? getReleaseVelocity(dragState.samples, event.timeStamp)
					: { x: 0, y: 0 };
			const corner = getFloatingWebcamReleaseCorner(
				webcamPreviewPositionRef.current,
				velocity,
				{ width: container.offsetWidth, height: container.offsetHeight },
				{ width: window.innerWidth, height: window.innerHeight },
			);
			// The camera leaves the pointer behind, so check passthrough where it lands.
			snapWebcamPreviewToCorner(corner, velocity, () =>
				restorePassthroughUnlessHovered(releasePointer),
			);
			onCornerChange(corner);
		},
		[
			applyWebcamPreviewDragPosition,
			onCornerChange,
			recordingWebcamPreviewContainerRef,
			restorePassthroughUnlessHovered,
			restorePreviewCursor,
			snapWebcamPreviewToCorner,
			webcamPreviewPositionRef,
		],
	);

	useEffect(() => {
		const releaseOnBlur = () => {
			const drag = webcamPreviewDragStartRef.current;
			if (previewDragMoveRafRef.current !== null)
				cancelAnimationFrame(previewDragMoveRafRef.current);
			previewDragMoveRafRef.current = null;
			previewDragPendingPointerRef.current = null;
			webcamPreviewDragStartRef.current = null;
			lastPreviewPointerRef.current = null;
			isWebcamPreviewDraggingRef.current = false;
			const target = recordingWebcamPreviewContainerRef.current;
			if (drag && target?.hasPointerCapture(drag.pointerId))
				target.releasePointerCapture(drag.pointerId);
			restorePreviewCursor();
			if (drag?.dragging) {
				// A drag abandoned by focus loss still ends in a corner.
				const corner = getFloatingWebcamReleaseCorner(
					webcamPreviewPositionRef.current,
					{ x: 0, y: 0 },
					{ width: target?.offsetWidth ?? 0, height: target?.offsetHeight ?? 0 },
					{ width: window.innerWidth, height: window.innerHeight },
				);
				snapWebcamPreviewToCorner(corner, { x: 0, y: 0 }, () => undefined);
				onCornerChange(corner);
			}
			if (drag) window.electronAPI?.hudOverlaySetIgnoreMouse?.(true);
		};
		window.addEventListener("blur", releaseOnBlur);
		return () => {
			window.removeEventListener("blur", releaseOnBlur);
			restorePreviewCursor();
		};
	}, [
		onCornerChange,
		recordingWebcamPreviewContainerRef,
		restorePreviewCursor,
		snapWebcamPreviewToCorner,
		webcamPreviewPositionRef,
	]);

	useEffect(() => {
		return () => {
			if (previewDragMoveRafRef.current !== null) {
				cancelAnimationFrame(previewDragMoveRafRef.current);
			}
			previewDragMoveRafRef.current = null;
			previewDragPendingPointerRef.current = null;
		};
	}, []);

	return {
		isWebcamPreviewDraggingRef,
		webcamPreviewDragStartRef,
		handleWebcamPreviewPointerOver,
		handleWebcamPreviewPointerLeave,
		handleWebcamPreviewPointerDown,
		handleWebcamPreviewPointerMove,
		handleWebcamPreviewPointerUp,
	};
}
