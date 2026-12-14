import { useId } from "react";
import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice-group";
import { useScopedT } from "@/contexts/I18nContext";
import { WEBCAM_SHAPE_PRESETS, type WebcamShapeGeometry, type WebcamShapePreset } from "./types";
import { getWebcamCornerExponent, getWebcamCornerRadiusPx } from "./webcamOverlay";
import { getWebcamShapeSvgPath } from "./webcamShapePath";

const WEBCAM_SHAPE_OPTIONS = [
	["circle", "webcamCircle", "Circle"],
	["squircle", "webcamSquircle", "Squircle"],
	["rectangle", "webcamRectangle", "Rectangle"],
] as const satisfies ReadonlyArray<readonly [WebcamShapePreset, string, string]>;

function isWebcamShapePreset(value: string): value is WebcamShapePreset {
	return WEBCAM_SHAPE_OPTIONS.some(([preset]) => preset === value);
}

const ICON_WIDTH = 64;
const ICON_HEIGHT = 48;

/** The frame's real outline, fitted into a 48×30 box. */
function getWebcamShapeIconPath({
	width,
	height,
	roundness,
	cornerSmoothing,
}: WebcamShapeGeometry) {
	const aspect = width / height;
	const frameHeight = Math.min(30, 48 / aspect);
	const frameWidth = frameHeight * aspect;
	return getWebcamShapeSvgPath({
		x: (ICON_WIDTH - frameWidth) / 2,
		y: (ICON_HEIGHT - frameHeight) / 2,
		width: frameWidth,
		height: frameHeight,
		radius: getWebcamCornerRadiusPx(roundness, frameWidth, frameHeight),
		exponent: getWebcamCornerExponent(cornerSmoothing),
	});
}

export function WebcamShapePreview({
	geometry,
	soft = false,
}: {
	geometry: WebcamShapeGeometry;
	soft?: boolean;
}) {
	const clipId = useId();
	const frame = <path d={getWebcamShapeIconPath(geometry)} />;
	return (
		<svg viewBox={`0 0 ${ICON_WIDTH} ${ICON_HEIGHT}`} className="h-12 w-16" aria-hidden="true">
			<defs>
				<clipPath id={clipId}>{frame}</clipPath>
				{soft && (
					<>
						<filter id={`${clipId}-blur`}>
							<feGaussianBlur stdDeviation="1.4" />
						</filter>
						<mask id={`${clipId}-fade`} style={{ maskType: "alpha" }}>
							<g fill="white" filter={`url(#${clipId}-blur)`}>
								<g transform="translate(3.2 2.4) scale(.9)">{frame}</g>
							</g>
						</mask>
					</>
				)}
			</defs>
			<g mask={soft ? `url(#${clipId}-fade)` : undefined}>
				<g fill="currentColor" fillOpacity="0.1">
					{frame}
				</g>
				<g clipPath={`url(#${clipId})`} fill="currentColor" opacity="0.55">
					<circle cx="32" cy="20" r="5.8" />
					<path d="M17 43v-4c0-7.8 6.7-12 15-12s15 4.2 15 12v4Z" />
				</g>
			</g>
		</svg>
	);
}

/** Presets fill in the frame's geometry; none is selected once the shape is edited. */
export function WebcamShapePicker({
	value,
	onChange,
	className = "!h-16",
}: {
	value: WebcamShapePreset | null;
	onChange: (preset: WebcamShapePreset) => void;
	/** Item height, so the picker fits both the editor panel and the HUD popover. */
	className?: string;
}) {
	const tSettings = useScopedT("settings");
	return (
		<ChoiceGroup
			type="single"
			aria-label={tSettings("effects.webcamShape", "Shape")}
			value={value ?? undefined}
			className="grid grid-cols-3 gap-2"
			onValueChange={(preset) => {
				if (isWebcamShapePreset(preset)) onChange(preset);
			}}
		>
			{WEBCAM_SHAPE_OPTIONS.map(([preset, key, label]) => (
				<ChoiceItem
					key={preset}
					value={preset}
					aria-label={tSettings(`effects.${key}`, label)}
					title={tSettings(`effects.${key}`, label)}
					className={`${className} !p-0 !rounded-xl`}
				>
					<WebcamShapePreview geometry={WEBCAM_SHAPE_PRESETS[preset]} />
				</ChoiceItem>
			))}
		</ChoiceGroup>
	);
}
