import { expect, test } from "@playwright/test";
import { installDesktopBridge } from "./bridge";

test("arrow keys step the playhead one frame and stop at the start", async ({ page }) => {
	test.setTimeout(60000);
	await installDesktopBridge(page, "filmstrip.mp4");
	await page.goto("/?windowType=editor");
	const playhead = page.getByTestId("playhead-cap");
	await expect(page.locator("[data-preview-overlay]")).toBeVisible({ timeout: 45000 });
	await expect(playhead).toHaveAttribute("aria-label", "Playhead 00:00:00:00", {
		timeout: 20000,
	});

	await page.keyboard.press("ArrowLeft");
	await expect(playhead).toHaveAttribute("aria-label", "Playhead 00:00:00:00");
	for (let frame = 1; frame <= 3; frame++) {
		await page.keyboard.press("ArrowRight");
		await expect(playhead).toHaveAttribute("aria-label", `Playhead 00:00:00:0${frame}`);
	}
	await page.keyboard.press("ArrowLeft");
	await expect(playhead).toHaveAttribute("aria-label", "Playhead 00:00:00:02");

	// Modified arrows belong to the OS and other shortcuts.
	await page.keyboard.press("Shift+ArrowRight");
	await expect(playhead).toHaveAttribute("aria-label", "Playhead 00:00:00:02");

	// A selected annotation keeps the arrows for nudging.
	await page.getByTestId("timeline-scroll").focus();
	await page.keyboard.press("a");
	const annotation = page.locator("[data-annotation-id]").last();
	await expect(annotation).toBeVisible();
	await annotation.click();
	await expect(playhead).toHaveAttribute("aria-label", "Playhead 00:00:00:02");
	const before = (await annotation.boundingBox())!.x;
	await page.keyboard.press("ArrowRight");
	await expect(playhead).toHaveAttribute("aria-label", "Playhead 00:00:00:02");
	await expect.poll(async () => (await annotation.boundingBox())!.x).toBeGreaterThan(before);
});
