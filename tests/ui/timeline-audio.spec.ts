import { expect, test } from "@playwright/test";
import { installDesktopBridge } from "./bridge";

test("recorded audio gets its own lane with undoable volume and normalize controls", async ({
	page,
}) => {
	test.setTimeout(60000);
	await installDesktopBridge(page, "audio.mp4");
	await page.goto("/?windowType=editor");
	const lane = page.locator('[data-timeline-row^="row-source-audio"]');
	await expect(lane).toHaveCount(1, { timeout: 20000 });
	const waveform = lane.locator('[data-variant="audio"]');
	await expect(waveform).toHaveCount(1);

	// The lane follows its clip and is not draggable, but pressing it still selects the clip.
	await waveform.click({ force: true });
	const volume = page.getByRole("slider", { name: "Volume", exact: true });
	await expect(volume).toHaveValue("1");
	await volume.focus();
	await volume.press("Home");
	await expect(volume).toHaveValue("0");

	const normalize = page.getByRole("switch", { name: "Normalize", exact: true });
	await normalize.press("Space");
	await expect(normalize).toBeChecked();
	await expect(page.getByRole("button", { name: "Reset audio settings" })).toBeVisible();

	await page.keyboard.press("Meta+Z");
	await expect(normalize).not.toBeChecked();
	await page.keyboard.press("Meta+Z");
	await expect(volume).toHaveValue("1");
});

test("volume slider stops at 200% while a typed percentage goes past it and plays louder", async ({
	page,
}) => {
	test.setTimeout(60000);
	await page.addInitScript(() => {
		const gains: GainNode[] = [];
		(window as unknown as { __gains: GainNode[] }).__gains = gains;
		const create = AudioContext.prototype.createGain;
		AudioContext.prototype.createGain = function (this: AudioContext) {
			const node = create.call(this);
			gains.push(node);
			return node;
		};
	});
	await installDesktopBridge(page, "audio.mp4");
	await page.goto("/?windowType=editor");
	const waveform = page.locator('[data-timeline-row^="row-source-audio"] [data-variant="audio"]');
	await expect(waveform).toHaveCount(1, { timeout: 20000 });
	await waveform.click({ force: true });
	const slider = page.getByRole("slider", { name: "Volume", exact: true });
	await slider.focus();
	await slider.press("End");
	await expect(slider).toHaveValue("2");
	const percent = page.getByRole("spinbutton", { name: "Volume %", exact: true });
	await expect(percent).toHaveValue("200");
	await percent.fill("350");
	await percent.press("Enter");
	await expect(percent).toHaveValue("350");
	await expect(slider).toHaveValue("2");
	await expect
		.poll(() =>
			page.evaluate(() =>
				(window as unknown as { __gains: GainNode[] }).__gains.map((node) =>
					Number(node.gain.value.toFixed(2)),
				),
			),
		)
		.toContain(3.5);
	await page.keyboard.press("Meta+Z");
	await expect(percent).toHaveValue("200");
});
