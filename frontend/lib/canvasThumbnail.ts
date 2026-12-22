import type { ViralReelConfig } from "./assGenerator";
export async function canvasThumbnail(c: ViralReelConfig, url?: string) {
  const canvas = document.createElement("canvas");
  const vertical = c.aspect === "9:16";
  const w = (canvas.width = vertical ? 720 : 1280),
    h = (canvas.height = vertical ? 1280 : 720);
  const ctx = canvas.getContext("2d")!;
  const image = new Image();
  image.src = url || "/hills.svg";
  await image.decode();
  const scale = Math.max(w / image.width, h / image.height);
  ctx.drawImage(
    image,
    (w - image.width * scale) * (url?.length ? 0.5 : 0.74),
    (h - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  if (!url) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0d1b4c22");
    g.addColorStop(1, "#04143b");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.fillStyle = "white";
    ctx.font =
      '700 62px Montserrat, Ramabhadra, "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Malayalam", sans-serif';
    await document.fonts.load(ctx.font, c.hookText);
    const lines = [""];
    for (const word of c.hookText.split(/\s+/)) {
      if (
        ctx.measureText(lines.at(-1) + " " + word).width > w * 0.86 &&
        lines.at(-1)
      )
        lines.push("");
      lines[lines.length - 1] += " " + word;
    }
    lines.forEach((line, i) =>
      ctx.fillText(
        line.trim(),
        w / 2,
        h * 0.6 + (i - (lines.length - 1) / 2) * 75,
        w * 0.88,
      ),
    );
    ctx.fillStyle = "#F4C430";
    ctx.font = "700 30px Montserrat";
    ctx.fillText("@holyword", w / 2, h - 58);
  }
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("PNG failed"))),
      "image/png",
    ),
  );
}
