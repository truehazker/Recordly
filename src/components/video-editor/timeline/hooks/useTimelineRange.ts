import type { Range } from "dnd-timeline";
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	createInitialRange,
	normalizeWheelDeltaToPixels,
	resizeTimelineRange,
	scaleTimelineRange,
	zoomTimelineRangeAt,
} from "../core/time";

interface UseTimelineRangeParams {
	totalMs: number;
	minimumSpanMs: number;
	sourceKey?: string | null;
	timelineContainerRef: RefObject<HTMLDivElement | null>;
	onZoomPositionChange?: (position: number | null) => void;
}

export interface TimelineWheelInput {
	deltaX: number;
	deltaY: number;
	deltaMode: number;
	shiftKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	altKey?: boolean;
}

export type TimelineWheelAction = { type: "pan" | "zoom"; deltaPx: number } | null;

/** Vertical scrolling zooms and sideways scrolling pans; Shift turns vertical into a pan. */
export function resolveTimelineWheelAction({
	deltaX,
	deltaY,
	deltaMode,
	shiftKey = false,
	ctrlKey = false,
	metaKey = false,
	altKey = false,
}: TimelineWheelInput): TimelineWheelAction {
	// Pinch and Cmd/Ctrl-scroll zoom inside dnd-timeline; Option keeps the lanes' own scrolling.
	if (((ctrlKey || metaKey) && !shiftKey) || altKey) return null;
	if (Math.abs(deltaX) > Math.abs(deltaY)) {
		return { type: "pan", deltaPx: normalizeWheelDeltaToPixels(deltaX, deltaMode) };
	}
	if (deltaY === 0) return null;
	return {
		type: shiftKey ? "pan" : "zoom",
		deltaPx: normalizeWheelDeltaToPixels(deltaY, deltaMode),
	};
}

// One 100px mouse-wheel notch changes the visible span by about 22%.
const WHEEL_ZOOM_PER_PIXEL = 0.002;

export function useTimelineRange({
	totalMs,
	minimumSpanMs,
	sourceKey,
	timelineContainerRef,
	onZoomPositionChange,
}: UseTimelineRangeParams) {
	const [range, setRange] = useState<Range>(() => createInitialRange(totalMs));
	const previousTimeline = useRef({ totalMs, sourceKey });

	useEffect(() => {
		const previous = previousTimeline.current;
		previousTimeline.current = { totalMs, sourceKey };
		if (previous.sourceKey !== sourceKey) {
			setRange(createInitialRange(totalMs));
		} else if (previous.totalMs !== totalMs) {
			setRange((current) =>
				resizeTimelineRange(current, previous.totalMs, totalMs, minimumSpanMs),
			);
		}
	}, [minimumSpanMs, sourceKey, totalMs]);

	const clampedRange = useMemo(
		() => scaleTimelineRange(range, totalMs, minimumSpanMs, 1),
		[range, totalMs, minimumSpanMs],
	);

	const maxZoom = Math.max(1, totalMs / minimumSpanMs);
	const visibleSpan = Math.max(1, clampedRange.end - clampedRange.start);
	const zoom = Math.max(1, Math.min(maxZoom, totalMs / visibleSpan));
	const zoomPosition =
		maxZoom > 1 ? Math.round((Math.log(zoom) / Math.log(maxZoom)) * 10000) / 10000 : null;
	useEffect(() => {
		onZoomPositionChange?.(zoomPosition);
	}, [zoomPosition, onZoomPositionChange]);

	const setZoomPosition = useCallback(
		(position: number) => {
			if (maxZoom <= 1) return;
			// Equal slider travel gives equal relative changes in magnification.
			const span = totalMs / maxZoom ** position;
			setRange((previous) => {
				const factor = span / Math.max(1, previous.end - previous.start);
				return scaleTimelineRange(previous, totalMs, minimumSpanMs, factor);
			});
		},
		[maxZoom, minimumSpanMs, totalMs],
	);

	const panTimelineRange = useCallback(
		(deltaMs: number) => {
			if (!Number.isFinite(deltaMs) || deltaMs === 0 || totalMs <= 0) {
				return;
			}

			setRange((previous) => {
				const visibleSpan = Math.max(1, previous.end - previous.start);
				const maxStart = Math.max(0, totalMs - visibleSpan);
				const nextStart = Math.max(0, Math.min(previous.start + deltaMs, maxStart));
				return { start: nextStart, end: nextStart + visibleSpan };
			});
		},
		[totalMs],
	);

	const handleTimelineWheel = useCallback(
		(event: WheelEvent) => {
			const action = resolveTimelineWheelAction(event);
			const container = timelineContainerRef.current;
			if (!action || !container || totalMs <= 0) return;
			const style = getComputedStyle(container);
			const paddingLeft = Number.parseFloat(style.paddingLeft) || 0;
			const contentWidth =
				container.clientWidth - paddingLeft - (Number.parseFloat(style.paddingRight) || 0);
			if (contentWidth <= 0) return;
			event.preventDefault();
			if (action.type === "zoom") {
				const anchorFraction =
					(event.clientX - container.getBoundingClientRect().left - paddingLeft) /
					contentWidth;
				const factor = Math.exp(action.deltaPx * WHEEL_ZOOM_PER_PIXEL);
				setRange((previous) =>
					zoomTimelineRangeAt(
						scaleTimelineRange(previous, totalMs, minimumSpanMs, 1),
						totalMs,
						minimumSpanMs,
						factor,
						anchorFraction,
					),
				);
				return;
			}
			panTimelineRange(
				(action.deltaPx / contentWidth) * (clampedRange.end - clampedRange.start),
			);
		},
		[
			clampedRange.end,
			clampedRange.start,
			minimumSpanMs,
			panTimelineRange,
			timelineContainerRef,
			totalMs,
		],
	);

	// React registers wheel listeners as passive, which would ignore preventDefault.
	useEffect(() => {
		const container = timelineContainerRef.current;
		if (!container) return;
		container.addEventListener("wheel", handleTimelineWheel, { passive: false });
		return () => container.removeEventListener("wheel", handleTimelineWheel);
	}, [handleTimelineWheel, timelineContainerRef]);

	return {
		range,
		setRange,
		clampedRange,
		setZoomPosition,
	};
}
