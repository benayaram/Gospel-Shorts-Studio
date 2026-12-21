import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import JSZip from "jszip";
const dir = mkdtempSync(join(tmpdir(), "holyword-"));
const file = join(dir, "source.mp4");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
try {
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=480x270:rate=24",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440",
    "-t",
    "3",
    "-c:v",
    "libx264",
    "-c:a",
    "aac",
    file,
  ]);
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    page.setDefaultTimeout(12000);
    const mobile = width === 390;
    const count = mobile ? 3 : 1;
    const click = (text) =>
      page.getByText(text, { exact: true }).first().click();
    await page.goto("http://localhost:3000");
    await page.waitForLoadState("networkidle");
    assert.ok(
      await page.evaluate(
        () => crossOriginIsolated && document.body.scrollWidth <= innerWidth,
      ),
    );
    await page.locator("input[type=file]").setInputFiles(file);
    await click("Paste transcript or captions");
    await page
      .locator("textarea")
      .fill("God is good. Read John 3:16. Glory to God!");
    await page.getByLabel("Method").selectOption("basic");
    await click("Find peak moments");
    await page.getByText("Select all").waitFor();
    assert.ok(await page.getByText("Edit clip", { exact: true }).isDisabled());
    if (mobile) await click("Select all");
    else await page.locator("input[type=checkbox]").first().check();
    await click("Save project");
    await page.getByText(/Project saved/).waitFor();
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("My projects").click();
    await page.getByText(/source.mp4/).click();
    await click(mobile ? "Edit 3 clips" : "Edit clip");
    await page.locator("input[type=file]").setInputFiles(file);
    await page.getByLabel(/Viral hook/).fill("Faith and hope");
    if (mobile) {
      await click("Clip 2");
      await click("Clip 1");
      assert.equal(
        await page.getByLabel(/Viral hook/).inputValue(),
        "Faith and hope",
      );
    }
    await page
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    const copies = page.getByRole("button", { name: "Copy", exact: true });
    assert.equal(await copies.count(), 6);
    await copies.first().click();
    await page.getByText("Copied", { exact: true }).waitFor();
    assert.ok(await page.evaluate(() => navigator.clipboard.readText()));
    const style = page.getByLabel("Caption style");
    await style.selectOption(mobile ? "telugu_display" : "clean_box");
    for (const effect of [
      "Punch zoom",
      "Warm gospel grade",
      "Normalize audio",
      "@holyword watermark",
    ]) {
      const box = page.getByLabel(effect);
      assert.ok(await box.isChecked());
      await box.uncheck();
      if (mobile) await box.check();
    }
    if (!mobile) await page.getByLabel("Thumbnail ratio").selectOption("16:9");
    await click("Generate");
    await page.getByText("Download PNG").waitFor();
    const pngDownload = page.waitForEvent("download");
    await click("Download PNG");
    const png = readFileSync(await (await pngDownload).path());
    assert.equal(png.readUInt32BE(16), mobile ? 720 : 1280);
    assert.equal(png.readUInt32BE(20), mobile ? 1280 : 720);
    await click("Review queue");
    await click("Render clips");
    const all = page.getByText("Download all (.ZIP)");
    await all.waitFor({ timeout: 180000 });
    const seoDownload = page.waitForEvent("download");
    await page.getByText("TXT", { exact: true }).first().click();
    const seo = JSON.parse(
      readFileSync(await (await seoDownload).path(), "utf8"),
    );
    assert.ok(
      seo.pinnedComment &&
        seo.hashtags &&
        seo.description &&
        seo.titles.length === 3,
    );
    const d = page.waitForEvent("download");
    await all.click();
    const zip = await JSZip.loadAsync(readFileSync(await (await d).path()));
    assert.equal(Object.keys(zip.files).length, 3 * count);
    for (let i = 1; i <= count; i++) {
      const base = "holyword-" + i;
      const video = join(dir, base + ".mp4");
      writeFileSync(video, await zip.file(base + ".mp4").async("nodebuffer"));
      const streams = JSON.parse(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-show_streams",
          "-of",
          "json",
          video,
        ]),
      ).streams;
      assert.equal(streams[0].width, mobile ? 720 : 1080);
      assert.equal(streams[0].height, mobile ? 1280 : 1920);
      assert.equal(streams[0].codec_name, "h264");
      assert.equal(streams[1].codec_name, "aac");
      assert.ok(Math.abs(Number(streams[0].duration) - 1) < 0.05);
      assert.equal(
        (await zip.file(base + ".png").async("nodebuffer")).toString(
          "ascii",
          1,
          4,
        ),
        "PNG",
      );
      assert.equal(
        JSON.parse(await zip.file(base + ".txt").async("string")).titles.length,
        3,
      );
    }
    console.log(
      width,
      "px: saved, reopened, edited and verified",
      count,
      "clip(s)",
    );
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
