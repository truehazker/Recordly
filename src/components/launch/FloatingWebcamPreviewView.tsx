import type { MouseEventHandler } from "react";
import {
	findWebcamShapePreset,
	getWebcamClipPath,
	getWebcamCornerExponent,
	getWebcamCornerRadiusPx,
} from "../video-editor/webcamOverlay";
import { getFloatingWebcamSize } from "./floatingWebcamPreview";
import type { useWebcamPreviewOverlay } from "./hooks/useWebcamPreviewOverlay";
import styles from "./LaunchWindow.module.css";
import { WebcamUnavailable } from "./WebcamUnavailable";

/** Renders the floating camera in the shape the recording will use. */
export function FloatingWebcamPreviewView({
	preview,
	handleHudMouseEnter,
	handleHudMouseLeave,
	title,
}: {
	preview: ReturnType<typeof useWebcamPreviewOverlay>;
	handleHudMouseEnter: () => void;
	handleHudMouseLeave: MouseEventHandler<HTMLDivElement>;
	title: string;
}) {
	const {
		recordingWebcamPreviewContainerRef,
		handleWebcamPreviewPointerDown,
		handleWebcamPreviewPointerOver,
		handleWebcamPreviewPointerLeave,
		handleWebcamPreviewPointerMove,
		handleWebcamPreviewPointerUp,
		setRecordingWebcamPreviewNode,
		webcamPreviewError,
		webcamPreviewFrame,
	} = preview;
	const { width, height } = getFloatingWebcamSize(webcamPreviewFrame);
	const { roundness, cornerSmoothing } = webcamPreviewFrame;

	return (
		<div
			ref={recordingWebcamPreviewContainerRef}
			data-floating-webcam-preview={findWebcamShapePreset(webcamPreviewFrame) ?? "custom"}
			data-corner-radius={getWebcamCornerRadiusPx(roundness, width, height)}
			data-corner-exponent={getWebcamCornerExponent(cornerSmoothing)}
			className={`${styles.recordingWebcamPreview} ${styles.electronNoDrag} pointer-events-auto`}
			data-hud-interactive
			title={title}
			style={{ width, height }}
			onMouseEnter={handleHudMouseEnter}
			onMouseLeave={handleHudMouseLeave}
			onPointerDown={handleWebcamPreviewPointerDown}
			onPointerOver={handleWebcamPreviewPointerOver}
			onPointerLeave={handleWebcamPreviewPointerLeave}
			onPointerMove={handleWebcamPreviewPointerMove}
			onPointerUp={handleWebcamPreviewPointerUp}
			onPointerCancel={handleWebcamPreviewPointerUp}
			onLostPointerCapture={handleWebcamPreviewPointerUp}
		>
			<div
				className="absolute inset-0"
				style={{ filter: "drop-shadow(0 3px 10px rgb(0 0 0 / 0.14))" }}
			>
				<div
					className="absolute inset-0"
					style={{
						clipPath: getWebcamClipPath({ width, height, roundness, cornerSmoothing }),
					}}
				>
					{webcamPreviewError ? (
						<WebcamUnavailable error={webcamPreviewError} floating />
					) : (
						<video
							ref={setRecordingWebcamPreviewNode}
							className={styles.recordingWebcamPreviewVideo}
							muted
							playsInline
							style={{ transform: "scaleX(-1)" }}
						/>
					)}
				</div>
			</div>
		</div>
	);
}
