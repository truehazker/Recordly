import type { ReactElement } from "react";
import {
	Eye,
	EyeSlash as EyeOff,
	VideoCamera as Video,
	VideoCameraSlash as VideoOff,
} from "@/components/ui/icons";
import { useI18n, useScopedT } from "@/contexts/I18nContext";
import { SliderControl } from "../../video-editor/SliderControl";
import type { WebcamOverlaySettings, WebcamShapeGeometry } from "../../video-editor/types";
import { WebcamShapePicker } from "../../video-editor/WebcamShapePicker";
import {
	findWebcamShapePreset,
	getWebcamClipPath,
	getWebcamShapePresetSettings,
} from "../../video-editor/webcamOverlay";
import { getFloatingWebcamSize } from "../floatingWebcamPreview";
import { WebcamUnavailable } from "../WebcamUnavailable";
import { useLaunchPopoverCoordinator } from "./LaunchPopoverCoordinator";
import type { DeviceOption } from "./launchPopoverTypes";
import { DropdownItem, HudPopover } from "./PopoverScaffold";

const POPOVER_ID = "webcam";

export function WebcamPopover({
	trigger,
	disabled,
	cameraPermission,
	webcamEnabled,
	onDisableWebcam,
	canToggleFloatingPreview,
	showFloatingWebcamPreview,
	onToggleFloatingPreview,
	showWebcamControls,
	previewError,
	frame,
	onChangeFrame,
	setWebcamPreviewNode,
	videoDevices,
	webcamDeviceId,
	selectedVideoDeviceId,
	onSelectVideoDevice,
}: {
	trigger: ReactElement;
	disabled?: boolean;
	cameraPermission: string;
	webcamEnabled: boolean;
	onDisableWebcam: () => void;
	canToggleFloatingPreview: boolean;
	showFloatingWebcamPreview: boolean;
	onToggleFloatingPreview: () => void;
	showWebcamControls: boolean;
	previewError: string | null;
	frame: WebcamShapeGeometry;
	onChangeFrame: (patch: Partial<WebcamOverlaySettings>) => void;
	setWebcamPreviewNode: (node: HTMLVideoElement | null) => void;
	videoDevices: DeviceOption[];
	webcamDeviceId?: string;
	selectedVideoDeviceId?: string;
	onSelectVideoDevice: (deviceId: string) => void;
}) {
	const t = useScopedT("launch");
	const { t: appT } = useI18n();
	const { isOpen, requestOpen, requestClose } = useLaunchPopoverCoordinator();
	const open = isOpen(POPOVER_ID);
	const cameraAllowed = cameraPermission === "granted";
	const cameraState = t(webcamEnabled ? "recording.on" : "recording.off");
	// The floating camera's proportions, scaled to the popover's 96px preview.
	const previewSize = getFloatingWebcamSize(frame);
	const previewScale = 96 / Math.max(previewSize.width, previewSize.height);
	const previewWidth = previewSize.width * previewScale;
	const previewHeight = previewSize.height * previewScale;
	const tooltip = t("recording.settingValue", "{{setting}}: {{value}}", {
		setting: t("recording.cameraSettings", "Camera settings"),
		value: cameraState,
	});

	return (
		<HudPopover
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) {
					requestClose(POPOVER_ID);
					return;
				}
				if (disabled) {
					return;
				}
				requestOpen(POPOVER_ID);
			}}
			trigger={trigger}
			align="center"
			label={t("recording.cameraSettings", "Camera settings")}
			tooltip={tooltip}
			description={cameraState}
		>
			<div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--launch-label)]">
				{t("recording.webcam")}
			</div>
			{webcamEnabled && (
				<>
					<DropdownItem
						icon={<VideoOff size={16} />}
						onClick={() => {
							onDisableWebcam();
							requestClose(POPOVER_ID);
						}}
					>
						{t("recording.turnOffWebcam")}
					</DropdownItem>
					{canToggleFloatingPreview ? (
						<DropdownItem
							icon={
								showFloatingWebcamPreview ? <EyeOff size={16} /> : <Eye size={16} />
							}
							selected={showFloatingWebcamPreview}
							onClick={onToggleFloatingPreview}
						>
							{showFloatingWebcamPreview
								? t("recording.hideFloatingWebcamPreview")
								: t("recording.showFloatingWebcamPreview")}
						</DropdownItem>
					) : null}
					<div className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--launch-label)]">
						{appT("settings.effects.webcamShape")}
					</div>
					<div className="px-2 pb-1">
						<WebcamShapePicker
							value={findWebcamShapePreset(frame)}
							onChange={(preset) =>
								onChangeFrame(getWebcamShapePresetSettings(preset))
							}
							className="!h-12"
						/>
					</div>
					<div className="px-3 pb-2">
						<SliderControl
							label={t("recording.cameraRoundness", "Roundness")}
							value={frame.roundness}
							min={0}
							max={100}
							step={1}
							onChange={(roundness) => onChangeFrame({ roundness })}
							formatValue={(v) => `${Math.round(v)}%`}
						/>
						<SliderControl
							label={appT("settings.effects.webcamCornerSmoothing")}
							value={frame.cornerSmoothing}
							min={0}
							max={100}
							step={1}
							onChange={(cornerSmoothing) => onChangeFrame({ cornerSmoothing })}
							formatValue={(v) => `${Math.round(v)}%`}
						/>
					</div>
				</>
			)}
			{cameraAllowed && !webcamEnabled && (
				<div className="px-3 py-2 text-xs text-[var(--launch-text-muted)]">
					{t("recording.selectWebcamToEnable")}
				</div>
			)}
			{showWebcamControls && (
				<div className="flex justify-center px-3 py-2">
					{previewError ? (
						<WebcamUnavailable error={previewError} />
					) : (
						<div
							className="relative"
							style={{ width: previewWidth, height: previewHeight }}
						>
							<video
								ref={setWebcamPreviewNode}
								className="h-full w-full object-cover bg-[var(--launch-hover)]"
								muted
								playsInline
								style={{
									transform: "scaleX(-1)",
									clipPath: getWebcamClipPath({
										...frame,
										width: previewWidth,
										height: previewHeight,
									}),
								}}
							/>
						</div>
					)}
				</div>
			)}
			{cameraAllowed &&
				videoDevices.map((device) => (
					<DropdownItem
						key={device.deviceId}
						icon={
							webcamEnabled &&
							(webcamDeviceId === device.deviceId ||
								selectedVideoDeviceId === device.deviceId) ? (
								<Video size={16} />
							) : (
								<VideoOff size={16} />
							)
						}
						selected={
							webcamEnabled &&
							(webcamDeviceId === device.deviceId ||
								selectedVideoDeviceId === device.deviceId)
						}
						onClick={() => onSelectVideoDevice(device.deviceId)}
					>
						{device.label}
					</DropdownItem>
				))}
			{cameraAllowed && videoDevices.length === 0 && (
				<div className="text-center text-xs text-[var(--launch-text-muted)] py-4">
					{t("recording.noWebcamsFound")}
				</div>
			)}
			{cameraPermission === "checking" && (
				<p role="status" className="px-3 py-2 text-xs text-[var(--launch-text-muted)]">
					{appT("settings.permissions.checking")}
				</p>
			)}
			{!cameraAllowed && cameraPermission !== "checking" && (
				<DropdownItem
					icon={<VideoOff size={16} />}
					onClick={() => void window.electronAPI.openMediaPermissionPreferences("camera")}
				>
					{appT("settings.permissions.openSystemSettings")}
				</DropdownItem>
			)}
		</HudPopover>
	);
}
