// Keep the content-thumbnail allowlist aligned with the native broker's mode().
// Type artwork is independent of decoder availability.
export const rawExtensions =
  'arw sr2 srf cr2 cr3 crw nef nrw raf dng orf rw2 pef rwl srw 3fr iiq mos raw';
const raw = new Set(rawExtensions.split(' '));
const raster = new Set('jpg jpeg jpe png webp tif tiff bmp gif heic heif avif'.split(' '));
const video = new Set('mov mp4 m4v'.split(' '));
const documents = new Set('docx xlsx pptx odt ods odp'.split(' '));

export function fileExtension(name: string, extension?: string) {
  return (extension ?? (name.lastIndexOf('.') > 0 ? name.split('.').at(-1)! : '')).toLowerCase();
}
export function isRawExtension(extension: string) {
  return raw.has(extension);
}
export function isImageExtension(extension: string) {
  return raster.has(extension) || raw.has(extension);
}
export function supportsThumbnail(extension: string, windows: boolean) {
  return (
    isImageExtension(extension) ||
    documents.has(extension) ||
    (!windows && (extension === 'pdf' || video.has(extension)))
  );
}
export function thumbnailBadge(extension: string) {
  if (raw.has(extension)) return 'RAW';
  if (video.has(extension)) return 'Video';
  return undefined;
}
export function thumbnailPixels(cssWidth: number, ratio = globalThis.devicePixelRatio || 1) {
  const target = cssWidth * Math.min(3, ratio);
  return target <= 128 ? 128 : target <= 256 ? 256 : 512;
}
