import React, { useCallback, useMemo } from "react";
import type {
	SourceAudioTrackSettings,
	SourceAudioTrackVolumes,
} from "@/components/video-editor/audio/audioTypes";
import {
	applySourceAudioTrackVolumes,
	resolveSourceTrackGain,
} from "@/lib/exporter/audioProcessorShared";
import { getSourceTrackIdFromPath } from "@/lib/exporter/audioRoutingEngine";
import { clampGain } from "./previewGain";
import { useSourceAudioTrackSettings } from "./useSourceAudioTrackSettings";

interface UseClipAudioSettingsControllerParams {
	selectedClipId: string | null;
	activeClipId: string | null;
	sourceAudioTrackSettingsByClip: Record<string, SourceAudioTrackSettings>;
	setSourceAudioTrackSettingsByClip: React.Dispatch<
		React.SetStateAction<Record<string, SourceAudioTrackSettings>>
	>;
	defaultSourceAudioTrackSettings: SourceAudioTrackSettings;
	setDefaultSourceAudioTrackSettings: React.Dispatch<
		React.SetStateAction<SourceAudioTrackSettings>
	>;
	sourceAudioTrackVolumes: SourceAudioTrackVolumes;
	setSourceAudioTrackVolumes: React.Dispatch<React.SetStateAction<SourceAudioTrackVolumes>>;
}

export function useClipAudioSettingsController({
	selectedClipId,
	activeClipId,
	sourceAudioTrackSettingsByClip,
	setSourceAudioTrackSettingsByClip,
	defaultSourceAudioTrackSettings,
	setDefaultSourceAudioTrackSettings,
	sourceAudioTrackVolumes,
	setSourceAudioTrackVolumes,
}: UseClipAudioSettingsControllerParams) {
	const {
		sourceAudioTrackMeta,
		activeSourceAudioTrackSettings,
		selectedClipSourceAudioTrackSettings,
		getSourceAudioTrackSettingsForClip,
		onSourceAudioTracksMetaChange,
		onSelectedClipSourceAudioTrackVolumeChange,
		onSelectedClipSourceAudioTrackNormalizeChange,
	} = useSourceAudioTrackSettings({
		selectedClipId,
		activeClipId,
		sourceAudioTrackSettingsByClip,
		setSourceAudioTrackSettingsByClip,
		defaultSourceAudioTrackSettings,
		setDefaultSourceAudioTrackSettings,
	});

	const previewSourceAudioTrackSettings = useMemo(
		() =>
			applySourceAudioTrackVolumes(
				activeClipId
					? activeSourceAudioTrackSettings
					: selectedClipSourceAudioTrackSettings,
				sourceAudioTrackVolumes,
			),
		[
			activeClipId,
			activeSourceAudioTrackSettings,
			selectedClipSourceAudioTrackSettings,
			sourceAudioTrackVolumes,
		],
	);

	const embeddedTrackId = useMemo<"mixed" | "system">(() => {
		const hasMixedTrack = sourceAudioTrackMeta.some((track) => track.id === "mixed");
		if (hasMixedTrack) return "mixed";
		const hasSystemTrack = sourceAudioTrackMeta.some((track) => track.id === "system");
		return hasSystemTrack ? "system" : "mixed";
	}, [sourceAudioTrackMeta]);

	const embeddedSourcePreviewGain = useMemo(
		() => resolveSourceTrackGain(previewSourceAudioTrackSettings, embeddedTrackId),
		[embeddedTrackId, previewSourceAudioTrackSettings],
	);

	const getSourceTrackPreviewGain = useCallback(
		(audioPath: string) =>
			resolveSourceTrackGain(
				previewSourceAudioTrackSettings,
				getSourceTrackIdFromPath(audioPath),
			),
		[previewSourceAudioTrackSettings],
	);

	const onSourceAudioTrackVolumeChange = useCallback(
		(trackId: string, volume: number) => {
			const next = clampGain(volume);
			setSourceAudioTrackVolumes((prev) =>
				prev[trackId] === next ? prev : { ...prev, [trackId]: next },
			);
		},
		[setSourceAudioTrackVolumes],
	);

	return {
		sourceAudioTrackMeta,
		activeSourceAudioTrackSettings,
		selectedClipSourceAudioTrackSettings,
		getSourceAudioTrackSettingsForClip,
		onSourceAudioTracksMetaChange,
		onSelectedClipSourceAudioTrackVolumeChange,
		onSelectedClipSourceAudioTrackNormalizeChange,
		onSourceAudioTrackVolumeChange,
		embeddedSourcePreviewGain,
		getSourceTrackPreviewGain,
	};
}
