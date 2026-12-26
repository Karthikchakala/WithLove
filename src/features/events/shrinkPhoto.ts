const LONGEST_SIDE = 2000;
const MAX_BYTES = 2 * 1024 * 1024;

/** Resizes a photo to at most 2000px and re-saves it small enough for phones to load quickly. */
export async function shrinkPhoto(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency; without this, see-through areas turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  image.close();

  const save = (type: string, quality: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  for (const quality of [0.82, 0.6, 0.4]) {
    // iPhones can't write WebP and quietly return PNG instead.
    let blob = await save("image/webp", quality);
    if (blob?.type !== "image/webp") blob = await save("image/jpeg", quality);
    if (blob && blob.size <= MAX_BYTES) return { blob, width, height };
  }
  throw new Error("Photo is too large");
}
