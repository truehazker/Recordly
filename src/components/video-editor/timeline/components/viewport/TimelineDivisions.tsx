import { useTimelineContext } from "dnd-timeline";
import { getPlayheadDisplayTime } from "../../core/clipPresentation";
import { useTimelinePresentation } from "../../core/TimelinePresentation";
import { calculateAxisScale, getTimelineDivisions } from "../../core/time";
import { useTimelineFrameRate } from "../../core/timecode";
import { TIMELINE_AXIS_HEIGHT_PX } from "../../timelineLayout";

/** Always-visible ticks under the ruler, with faint lines through the lanes at labelled times. */
export default function TimelineDivisions({ videoDurationMs }: { videoDurationMs: number }) {
	const { direction, range, sidebarWidth, valueToPixels } = useTimelineContext();
	const { clips } = useTimelinePresentation();
	const fps = useTimelineFrameRate();
	const side = direction === "rtl" ? "right" : "left";
	const widthPx = valueToPixels(range.end - range.start);
	const divisions =
		widthPx > 0
			? getTimelineDivisions(
					range,
					videoDurationMs,
					calculateAxisScale(range.end - range.start, widthPx, fps),
				)
			: [];

	return (
		<div
			aria-hidden="true"
			data-testid="timeline-divisions"
			className="pointer-events-none absolute inset-y-0"
			style={{ insetInlineStart: sidebarWidth, insetInlineEnd: 0 }}
		>
			{divisions.map(({ timeMs, major }) => {
				const offsetPx = valueToPixels(getPlayheadDisplayTime(timeMs, clips) - range.start);
				if (offsetPx < 0 || offsetPx > widthPx) return null;
				return (
					<div
						key={timeMs}
						data-time-ms={timeMs}
						data-major={major || undefined}
						className="absolute inset-y-0 w-px -translate-x-1/2 rtl:translate-x-1/2"
						style={{ [side]: offsetPx }}
					>
						<div
							className={
								major
									? "absolute inset-x-0 h-2 bg-foreground/30"
									: "absolute inset-x-0 h-1 bg-foreground/15"
							}
							style={{ bottom: `calc(100% - ${TIMELINE_AXIS_HEIGHT_PX}px)` }}
						/>
						{major && (
							<div
								className="absolute inset-x-0 bottom-0 bg-foreground/[0.06]"
								style={{ top: TIMELINE_AXIS_HEIGHT_PX }}
							/>
						)}
					</div>
				);
			})}
		</div>
	);
}
