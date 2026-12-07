const MAX_PHOTO_EDGE_PX = 1600;
const JPEG_QUALITY = 0.7;

/**
 * Shrinks a chosen photo to at most 1600px on its long edge and re-encodes
 * it as JPEG, like the app does: uploads stay small and every browser can
 * show the result. Uses the browser's own image decoding (no library), which
 * also applies the camera's rotation. Throws an Error with a message that is
 * safe to show the user, e.g. for HEIC photos in browsers that can't read them.
 */
export async function photoToJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      "This photo's format isn't supported by this browser. Try a JPEG or PNG, or use Safari for iPhone (HEIC) photos.",
    );
  }
  const scale = Math.min(1, MAX_PHOTO_EDGE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Couldn't prepare the photo. Try again.");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!blob) {
    throw new Error("Couldn't prepare the photo. Try again.");
  }
  return blob;
}
