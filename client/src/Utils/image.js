// Product photos live on Cloudinary. Asking Cloudinary for the right width and an
// automatic modern format (WebP/AVIF) and quality cuts image bytes dramatically.
const CLOUDINARY_UPLOAD = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

export const isCloudinaryUrl = (url) => typeof url === "string" && CLOUDINARY_UPLOAD.test(url);

/** Cloudinary URL resized to `width` (f_auto, q_auto). Other URLs are returned unchanged. */
export const optimizedImage = (url, width) => {
  if (!isCloudinaryUrl(url)) return url;
  const [, base, rest] = url.match(CLOUDINARY_UPLOAD);
  return `${base}f_auto,q_auto,c_limit,w_${width}/${rest}`;
};

/** srcSet string for responsive images, or undefined for non-Cloudinary URLs. */
export const imageSrcSet = (url, widths) =>
  isCloudinaryUrl(url) ? widths.map((w) => `${optimizedImage(url, w)} ${w}w`).join(", ") : undefined;
