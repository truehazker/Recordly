import { useState } from "react";
import { Input } from "@/components/ui/input";
import { SliderControl } from "@/components/video-editor/SliderControl";
import { VOLUME_SLIDER_MAX } from "../audio/previewGain";

const toPercent = (gain: number) => Math.round(gain * 100);

/** Volume as a gain (1 = 100%): the slider stops at 200%, the typed percentage does not. */
export function VolumeControl({
	label,
	value,
	onChange,
}: {
	label: string;
	value: number;
	onChange: (gain: number) => void;
}) {
	const [draft, setDraft] = useState<string | null>(null);
	const commit = (text: string) => {
		const percent = Number.parseFloat(text);
		if (Number.isFinite(percent) && percent >= 0 && percent !== toPercent(value))
			onChange(percent / 100);
		setDraft(null);
	};
	return (
		<div className="flex flex-col">
			<div className="flex items-center justify-between gap-3">
				<span className="text-xs">{label}</span>
				<label className="flex items-center gap-0.5 text-xs text-muted-foreground">
					<Input
						className="h-6 w-14 rounded-md bg-foreground/[0.06] px-1.5 text-right text-xs tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
						type="number"
						inputMode="decimal"
						min={0}
						step={1}
						aria-label={`${label} %`}
						value={draft ?? String(toPercent(value))}
						onChange={(event) => setDraft(event.target.value)}
						onBlur={(event) => commit(event.currentTarget.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter" && !event.nativeEvent.isComposing) {
								event.preventDefault();
								event.currentTarget.blur();
							} else if (event.key === "Escape") {
								setDraft(null);
							}
						}}
					/>
					%
				</label>
			</div>
			<SliderControl
				label={label}
				hideLabel
				value={Math.min(value, VOLUME_SLIDER_MAX)}
				min={0}
				max={VOLUME_SLIDER_MAX}
				step={0.01}
				onChange={onChange}
				formatValue={(gain) => `${toPercent(gain)}%`}
			/>
		</div>
	);
}
