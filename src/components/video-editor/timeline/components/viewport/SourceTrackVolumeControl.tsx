import type { SyntheticEvent } from "react";
import { Button } from "@/components/ui/button";
import { SpeakerHigh, SpeakerX } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useScopedT } from "@/contexts/I18nContext";
import { VolumeControl } from "../../../settings/VolumeControl";

// Popover events bubble through React portals; keep them from seeking or deselecting the timeline.
const stopTimelineEvent = (event: SyntheticEvent) => event.stopPropagation();

/** Whole-recording volume for one source audio lane, pinned to the lane's visible start. */
export function SourceTrackVolumeControl({
	trackId,
	label,
	volume,
	onChange,
}: {
	trackId: string;
	label: string;
	volume: number;
	onChange: (volume: number) => void;
}) {
	const t = useScopedT("settings");
	const title = t("audio.trackVolume", "Track volume");
	const Icon = volume === 0 ? SpeakerX : SpeakerHigh;
	return (
		<div
			className="absolute start-1 top-1/2 z-30 -translate-y-1/2"
			onPointerDown={stopTimelineEvent}
			onMouseDown={stopTimelineEvent}
			onClick={stopTimelineEvent}
			onDoubleClick={stopTimelineEvent}
		>
			<Popover>
				<PopoverTrigger asChild>
					<Button
						variant="secondary"
						size="sm"
						iconSize="sm"
						data-source-track-volume={trackId}
						aria-label={`${title} · ${label}`}
						title={`${title} · ${label}`}
						className="h-5 min-h-0 min-w-0 gap-1 rounded-md bg-editor-surface/90 px-1.5 text-[10px] font-medium text-foreground/80 shadow-sm backdrop-blur-sm"
					>
						<Icon aria-hidden="true" />
						<span>{label}</span>
						<span className="tabular-nums text-muted-foreground">
							{Math.round(volume * 100)}%
						</span>
					</Button>
				</PopoverTrigger>
				<PopoverContent side="top" align="start" className="w-60" aria-label={title}>
					<VolumeControl label={title} value={volume} onChange={onChange} />
				</PopoverContent>
			</Popover>
		</div>
	);
}
