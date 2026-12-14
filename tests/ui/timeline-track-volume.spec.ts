import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { installDesktopBridge } from "./bridge";

const audio = readFileSync(new URL("./fixtures/audio.mp4", import.meta.url));

test("each source lane has an undoable track volume that scales its clips' volume", async ({
	page,
}) => {
	test.setTimeout(60000);
	// The timeline discovers system and mic recordings as sidecars next to the video.
	await page.route(/fixtures\/audio\.(mic|system)\.wav/, (route) =>
		route.fulfill({ body: audio, contentType: "audio/mp4" }),
	);
	await installDesktopBridge(page, "audio.mp4");
	await page.goto("/?windowType=editor");
	const micGain = page.locator('[data-timeline-row="row-source-audio-mic"] canvas');
	const systemGain = page.locator('[data-timeline-row="row-source-audio-system"] canvas');
	await expect(micGain).toHaveAttribute("data-gain", "1", { timeout: 20000 });

	const micTrack = page.locator('[data-source-track-volume="mic"]');
	await expect(micTrack).toContainText("100%");
	await micTrack.click();
	const percent = page.getByRole("spinbutton", { name: "Track volume %", exact: true });
	await percent.fill("50");
	await percent.press("Enter");
	await expect(micTrack).toContainText("50%");
	await expect(micGain).toHaveAttribute("data-gain", "0.5");
	await expect(systemGain).toHaveAttribute("data-gain", "1");
	await page.keyboard.press("Escape");
	await expect(percent).toBeHidden();

	// The clip's own volume multiplies with the track volume.
	await page
		.locator('[data-timeline-row="row-source-audio-mic"] [data-variant="audio"]')
		.click({ force: true });
	const clipPercent = page.getByRole("spinbutton", { name: "Source Mic %", exact: true });
	await clipPercent.fill("300");
	await clipPercent.press("Enter");
	await expect(micGain).toHaveAttribute("data-gain", "1.5");
	await expect(micTrack).toContainText("50%");

	await page.keyboard.press("Meta+Z");
	await expect(micGain).toHaveAttribute("data-gain", "0.5");
	await page.keyboard.press("Meta+Z");
	await expect(micGain).toHaveAttribute("data-gain", "1");
	await expect(micTrack).toContainText("100%");
	await page.keyboard.press("Meta+Shift+Z");
	await expect(micGain).toHaveAttribute("data-gain", "0.5");
	await expect(micTrack).toContainText("50%");
});
