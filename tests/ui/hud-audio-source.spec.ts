import { expect, test } from "@playwright/test";
import { installDesktopBridge, installDesktopBridgeOverrides } from "./bridge";

declare global {
	interface Window {
		__savedRecordingPreferences: Array<Record<string, unknown>>;
	}
}

test("records one app's sound and sets echo cancellation from the audio menu", async ({ page }) => {
	await installDesktopBridge(page);
	await installDesktopBridgeOverrides(page, () => {
		window.__savedRecordingPreferences = [];
		window.electronAPI.getRecordingPreferences = async () => ({
			success: true,
			microphoneEnabled: true,
			systemAudioEnabled: true,
			systemAudioAppBundleId: "",
			systemAudioAppName: "",
			echoCancellation: "auto",
			webcamEnabled: false,
			floatingWebcamPreviewVisible: true,
		});
		window.electronAPI.setRecordingPreferences = async (prefs) => {
			window.__savedRecordingPreferences.push(prefs);
			return { success: true };
		};
		window.electronAPI.listSystemAudioApps = async () => [
			{ bundleId: "com.spotify.client", name: "Spotify", iconDataUrl: null },
			{ bundleId: "com.google.Chrome", name: "Google Chrome", iconDataUrl: null },
		];
	});
	await page.goto("/?windowType=hud-overlay");
	await page.getByRole("button", { name: "Audio settings", exact: true }).click();

	const source = page.getByRole("button", { name: /^Source/ });
	await expect(source).toContainText("All computer audio");
	await source.click();
	await page.getByRole("button", { name: "Spotify", exact: true }).click();
	await expect(source).toContainText("Spotify");
	await expect
		.poll(() => page.evaluate(() => window.__savedRecordingPreferences))
		.toContainEqual({
			systemAudioAppBundleId: "com.spotify.client",
			systemAudioAppName: "Spotify",
		});

	const echo = page.getByRole("button", { name: /^Echo cancellation/ });
	await expect(echo).toContainText("Auto");
	await echo.click();
	await page.getByRole("button", { name: /^Off/ }).click();
	await expect(echo).toContainText("Off");
	await expect
		.poll(() => page.evaluate(() => window.__savedRecordingPreferences))
		.toContainEqual({ echoCancellation: "off" });

	// Echo cancellation needs the computer audio as its reference.
	await page.getByRole("button", { name: "Computer audio", exact: true }).click();
	await expect(source).toHaveCount(0);
	await expect(echo).toHaveCount(0);
});
