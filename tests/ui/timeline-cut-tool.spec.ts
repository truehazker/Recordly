import { expect, test } from "@playwright/test";
import { installDesktopBridge } from "./bridge";

test("B arms a cut line that follows the pointer, snaps to the playhead and cuts only on click", async ({
	page,
}) => {
	test.setTimeout(90000);
	await installDesktopBridge(page, "filmstrip.mp4");
	await page.goto("/?windowType=editor");
	const clips = page.locator('[data-variant="clip"]');
	await expect(clips).toHaveAttribute("data-end-ms", "6000", { timeout: 30000 });
	const block = (await clips.locator(".timeline-block").boundingBox())!;
	const row = (await page.locator('[data-timeline-row="row-clip"]').boundingBox())!;
	const y = row.y + row.height / 2;
	const xAt = (fraction: number) => block.x + block.width * fraction;
	// Put the playhead in the middle of the clip.
	await page.mouse.click(xAt(0.5), row.y - 8);
	const cutTool = page.getByTestId("timeline-cut-tool");
	await expect(cutTool).toHaveCount(0);

	await page.keyboard.press("b");
	await expect(cutTool).toHaveCount(1);
	const line = page.getByTestId("timeline-cut-line");
	await page.mouse.move(xAt(0.25), y);
	await expect(line).toBeVisible();
	await expect(line).not.toHaveAttribute("data-snapped");
	const followed = Number(await line.getAttribute("data-time-ms"));
	expect(followed).toBeGreaterThan(1300);
	expect(followed).toBeLessThan(1700);
	await expect(clips).toHaveCount(1);

	await page.mouse.move(xAt(0.5) + 5, y);
	await expect(line).toHaveAttribute("data-snapped", "true");
	await page.mouse.click(xAt(0.5) + 5, y);
	await expect(clips).toHaveCount(2);
	await expect(clips.nth(1)).toHaveAttribute("data-start-ms", "3000");

	await page.mouse.click(xAt(0.25), y);
	await expect(clips).toHaveCount(3);
	await expect(cutTool).toHaveCount(1);

	await page.keyboard.press("Escape");
	await expect(cutTool).toHaveCount(0);
	await page.mouse.click(xAt(0.75), y);
	await expect(clips).toHaveCount(3);
});
