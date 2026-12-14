import { useTimelineContext } from "dnd-timeline";
import { type PointerEvent, useState } from "react";
import { getPlayheadDisplayTime, getTimeAtClipSeam } from "../../core/clipPresentation";
import { canCutAt, resolveCutLinePx } from "../../core/cutTool";
import { useTimelinePresentation } from "../../core/TimelinePresentation";
import { formatTimecode, snapToFrame, useTimelineFrameRate } from "../../core/timecode";

/** Covers the lanes while the cut tool is on: a line follows the pointer and a click cuts there. */
export default function TimelineCutTool({
	currentTimeMs,
	videoDurationMs,
	onCut,
}: {
	currentTimeMs: number;
	videoDurationMs: number;
	onCut: (timeMs: number) => void;
}) {
	const { direction, range, sidebarWidth, valueToPixels, pixelsToValue } = useTimelineContext();
	const { clips } = useTimelinePresentation();
	const fps = useTimelineFrameRate();
	const [pointerPx, setPointerPx] = useState<number | null>(null);
	const side = direction === "rtl" ? "right" : "left";
	const widthPx = valueToPixels(range.end - range.start);
	const playheadPx = valueToPixels(getPlayheadDisplayTime(currentTimeMs, clips) - range.start);
	const line =
		pointerPx === null
			? null
			: resolveCutLinePx(
					pointerPx,
					playheadPx >= 0 && playheadPx <= widthPx ? playheadPx : null,
				);
	// Cuts land on frame starts; the line shows the frame it will cut at.
	const timeMs = line
		? line.snapped
			? currentTimeMs
			: snapToFrame(
					getTimeAtClipSeam(
						Math.max(
							0,
							Math.min(range.start + pixelsToValue(line.px), videoDurationMs),
						),
						clips,
					),
					fps,
				)
		: null;
	const linePx =
		timeMs === null || line?.snapped
			? line?.px
			: valueToPixels(getPlayheadDisplayTime(timeMs, clips) - range.start);
	const cuttable =
		timeMs !== null &&
		canCutAt(
			timeMs,
			clips.map(({ span }) => span),
		);

	const trackPointer = (event: PointerEvent<HTMLDivElement>) => {
		const rect = event.currentTarget.getBoundingClientRect();
		const x = direction === "rtl" ? rect.right - event.clientX : event.clientX - rect.left;
		setPointerPx(Math.max(0, Math.min(x, widthPx)));
	};

	return (
		<div
			data-testid="timeline-cut-tool"
			className="absolute inset-y-0 z-[60] cursor-crosshair"
			style={{ insetInlineStart: sidebarWidth, insetInlineEnd: 0 }}
			onPointerMove={trackPointer}
			onPointerEnter={trackPointer}
			onPointerLeave={() => setPointerPx(null)}
			// Pressing in the timeline seeks or drags blocks; while cutting, only the click acts.
			onMouseDown={(event) => event.stopPropagation()}
			onClick={(event) => {
				event.stopPropagation();
				if (cuttable && timeMs !== null) onCut(timeMs);
			}}
		>
			{line && timeMs !== null && (
				<div
					data-testid="timeline-cut-line"
					data-time-ms={Math.round(timeMs)}
					data-snapped={line.snapped || undefined}
					data-cuttable={cuttable || undefined}
					className={`pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 rtl:translate-x-1/2 ${cuttable ? "" : "opacity-40"}`}
					style={{ [side]: linePx }}
				>
					<div
						className={`absolute inset-y-0 left-1/2 -translate-x-1/2 ${line.snapped ? "w-0.5 bg-red-500" : "w-px bg-foreground"}`}
					/>
					<span
						className={`absolute top-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 text-[10px] leading-4 font-medium tabular-nums ${line.snapped ? "bg-red-500 text-white" : "bg-foreground text-background"}`}
					>
						{formatTimecode(timeMs, fps)}
					</span>
				</div>
			)}
		</div>
	);
}
