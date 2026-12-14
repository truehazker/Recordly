import { type ReactElement, type ReactNode, useEffect, useState } from "react";
import {
	CaretLeftIcon,
	CaretRightIcon,
	HeadphonesIcon,
	MicrophoneSlashIcon,
	SpeakerHighIcon,
	SpeakerXIcon,
} from "@/components/ui/icons";
import { useScopedT } from "@/contexts/I18nContext";
import {
	ECHO_CANCELLATION_MODES,
	type EchoCancellationMode,
	type SystemAudioApp,
} from "@/shared/recordingAudio";
import styles from "../LaunchWindow.module.css";
import { useLaunchPopoverCoordinator } from "./LaunchPopoverCoordinator";
import type { DeviceOption } from "./launchPopoverTypes";
import { DropdownItem, HudPopover, MicDeviceRow } from "./PopoverScaffold";

const POPOVER_ID = "mic";

type View = "main" | "apps" | "echo";

function AppIcon({ app }: { app: SystemAudioApp }) {
	return app.iconDataUrl ? (
		<img src={app.iconDataUrl} alt="" className="size-4" draggable={false} />
	) : (
		<SpeakerHighIcon size={16} />
	);
}

function DrillValue({ children }: { children: ReactNode }) {
	return (
		<span className="ml-auto flex shrink-0 items-center gap-1 text-xs text-[var(--launch-text-muted)]">
			{children}
			<CaretRightIcon size={12} />
		</span>
	);
}

export function MicPopover({
	trigger,
	disabled,
	isMacOS,
	systemAudioEnabled,
	onToggleSystemAudio,
	systemAudioApp,
	onSelectSystemAudioApp,
	echoCancellation,
	onSelectEchoCancellation,
	microphoneEnabled,
	onDisableMicrophone,
	devices,
	microphoneDeviceId,
	selectedDeviceId,
	onSelectDevice,
}: {
	trigger: ReactElement;
	disabled?: boolean;
	isMacOS: boolean;
	systemAudioEnabled: boolean;
	onToggleSystemAudio: () => void;
	systemAudioApp: SystemAudioApp | null;
	onSelectSystemAudioApp: (app: SystemAudioApp | null) => void;
	echoCancellation: EchoCancellationMode;
	onSelectEchoCancellation: (mode: EchoCancellationMode) => void;
	microphoneEnabled: boolean;
	onDisableMicrophone: () => void;
	devices: DeviceOption[];
	microphoneDeviceId?: string;
	selectedDeviceId?: string;
	onSelectDevice: (deviceId: string) => void;
}) {
	const t = useScopedT("launch");
	const { isOpen, requestOpen, requestClose } = useLaunchPopoverCoordinator();
	const open = isOpen(POPOVER_ID);
	const [view, setView] = useState<View>("main");
	const [apps, setApps] = useState<SystemAudioApp[] | null>(null);

	useEffect(() => {
		if (!open) setView("main");
	}, [open]);

	useEffect(() => {
		if (view !== "apps") return;
		let current = true;
		setApps(null);
		void window.electronAPI
			.listSystemAudioApps()
			.catch(() => [])
			.then((listed) => {
				if (current) setApps(listed);
			});
		return () => {
			current = false;
		};
	}, [view]);

	const allSystemSound = t("recording.allSystemSound", "All computer audio");
	const echoLabels: Record<EchoCancellationMode, string> = {
		auto: t("recording.echoCancellationAuto", "Auto"),
		on: t("recording.on"),
		off: t("recording.off"),
	};
	const systemSourceLabel = systemAudioApp?.name ?? allSystemSound;
	const activeSources = [
		microphoneEnabled ? t("recording.microphone") : null,
		systemAudioEnabled ? `${t("recording.systemAudio")} (${systemSourceLabel})` : null,
	].filter((source): source is string => source !== null);
	const tooltip = t("recording.settingValue", "{{setting}}: {{value}}", {
		setting: t("recording.audioSettings", "Audio settings"),
		value: activeSources.length > 0 ? activeSources.join(", ") : t("recording.off"),
	});
	const describeSource = (setting: string, enabled: boolean) =>
		t("recording.settingValue", "{{setting}}: {{value}}", {
			setting,
			value: t(enabled ? "recording.on" : "recording.off"),
		});
	const description = [
		describeSource(t("recording.microphone"), microphoneEnabled),
		describeSource(t("recording.systemAudio"), systemAudioEnabled),
	].join(". ");
	// Echo cancellation subtracts the recorded system sound, so it needs both sources.
	const showsEchoCancellation = isMacOS && systemAudioEnabled && microphoneEnabled;
	// A saved app that is not running stays visible so the choice is not silently lost.
	const listedApps =
		apps && systemAudioApp && !apps.some((app) => app.bundleId === systemAudioApp.bundleId)
			? [systemAudioApp, ...apps]
			: apps;

	const back = (
		<DropdownItem icon={<CaretLeftIcon size={16} />} onClick={() => setView("main")}>
			{t("recording.back", "Back")}
		</DropdownItem>
	);

	const appsView = (
		<>
			{back}
			<div className={styles.ddLabel}>
				{t("recording.systemSoundSource", "Record sound from")}
			</div>
			<DropdownItem
				icon={<SpeakerHighIcon size={16} />}
				selected={systemAudioApp === null}
				onClick={() => {
					onSelectSystemAudioApp(null);
					setView("main");
				}}
			>
				{allSystemSound}
			</DropdownItem>
			{listedApps === null && (
				<div className="px-3 py-2 text-xs text-[var(--launch-text-muted)]">
					{t("recording.loadingApps", "Loading apps…")}
				</div>
			)}
			{listedApps?.map((app) => (
				<DropdownItem
					key={app.bundleId}
					icon={<AppIcon app={app} />}
					selected={systemAudioApp?.bundleId === app.bundleId}
					onClick={() => {
						onSelectSystemAudioApp({ bundleId: app.bundleId, name: app.name });
						setView("main");
					}}
					trailing={
						app === systemAudioApp ? (
							<span className="ml-auto shrink-0 text-xs text-[var(--launch-text-muted)]">
								{t("recording.appNotRunning", "Not running")}
							</span>
						) : undefined
					}
				>
					{app.name}
				</DropdownItem>
			))}
		</>
	);

	const echoView = (
		<>
			{back}
			<div className={styles.ddLabel}>
				{t("recording.echoCancellation", "Echo cancellation")}
			</div>
			{ECHO_CANCELLATION_MODES.map((mode) => (
				<DropdownItem
					key={mode}
					icon={
						mode === "auto" ? (
							<HeadphonesIcon size={16} />
						) : mode === "on" ? (
							<SpeakerXIcon size={16} />
						) : (
							<SpeakerHighIcon size={16} />
						)
					}
					selected={echoCancellation === mode}
					onClick={() => {
						onSelectEchoCancellation(mode);
						setView("main");
					}}
				>
					{echoLabels[mode]}
				</DropdownItem>
			))}
			<div className="px-3 pt-1 pb-2 text-[11px] leading-snug text-[var(--launch-text-muted)]">
				{t(
					"recording.echoCancellationHint",
					"Removes computer audio the mic picks up from your speakers. Auto skips it when you use headphones.",
				)}
			</div>
		</>
	);

	const mainView = (
		<>
			<DropdownItem
				icon={
					systemAudioEnabled ? <SpeakerHighIcon size={16} /> : <SpeakerXIcon size={16} />
				}
				selected={systemAudioEnabled}
				onClick={onToggleSystemAudio}
			>
				{t("recording.systemAudio")}
			</DropdownItem>
			{isMacOS && systemAudioEnabled && (
				<DropdownItem
					icon={
						systemAudioApp ? (
							<AppIcon app={systemAudioApp} />
						) : (
							<SpeakerHighIcon size={16} />
						)
					}
					onClick={() => setView("apps")}
					trailing={<DrillValue>{systemSourceLabel}</DrillValue>}
				>
					{t("recording.systemSoundSourceShort", "Source")}
				</DropdownItem>
			)}
			<div className={styles.ddLabel}>{t("recording.microphone")}</div>
			{microphoneEnabled && (
				<DropdownItem
					icon={<MicrophoneSlashIcon size={16} />}
					onClick={() => {
						onDisableMicrophone();
						requestClose(POPOVER_ID);
					}}
				>
					{t("recording.turnOffMicrophone")}
				</DropdownItem>
			)}
			{!microphoneEnabled && (
				<div className="px-3 py-2 text-xs text-[var(--launch-text-muted)]">
					{t("recording.selectMicToEnable")}
				</div>
			)}
			{devices.map((device) => (
				<MicDeviceRow
					key={device.deviceId}
					device={device}
					selected={
						microphoneEnabled &&
						(microphoneDeviceId === device.deviceId ||
							selectedDeviceId === device.deviceId)
					}
					onSelect={() => onSelectDevice(device.deviceId)}
				/>
			))}
			{devices.length === 0 && (
				<div className="text-center text-xs text-[var(--launch-text-muted)] py-4">
					{t("recording.noMicrophonesFound")}
				</div>
			)}
			{showsEchoCancellation && (
				<DropdownItem
					icon={<HeadphonesIcon size={16} />}
					onClick={() => setView("echo")}
					trailing={<DrillValue>{echoLabels[echoCancellation]}</DrillValue>}
				>
					{t("recording.echoCancellation", "Echo cancellation")}
				</DropdownItem>
			)}
		</>
	);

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
			align="start"
			label={t("recording.audioSettings", "Audio settings")}
			tooltip={tooltip}
			description={description}
		>
			{view === "apps" ? appsView : view === "echo" ? echoView : mainView}
		</HudPopover>
	);
}
