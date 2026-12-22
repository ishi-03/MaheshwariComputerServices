import { useState } from "react";
import { FiImage } from "react-icons/fi";
import { imageSrcSet, isCloudinaryUrl, optimizedImage } from "../Utils/image";

const DEFAULT_WIDTHS = [320, 480, 640, 960];

/**
 * Responsive product image.
 * - Cloudinary photos get srcSet/sizes with WebP/AVIF at the right width.
 * - Lazy + async decoding by default; pass `priority` only for the above-the-fold (LCP) image.
 * - Pass width/height (any values with the right aspect ratio) to reserve space and avoid layout shift.
 * - If the optimized URL fails it retries the original URL, then shows a neutral placeholder
 *   (never a broken-image icon).
 */
const ProductImage = ({
  src,
  alt,
  sizes = "100vw",
  widths = DEFAULT_WIDTHS,
  priority = false,
  width,
  height,
  className = "",
  ...rest
}) => {
  // Number of failed loads for the current src (resets when src changes)
  const [failure, setFailure] = useState({ src, count: 0 });
  const failures = failure.src === src ? failure.count : 0;

  if (!src) return null;

  const optimized = isCloudinaryUrl(src);
  if (failures >= (optimized ? 2 : 1)) {
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`grid place-items-center bg-slate-100 text-slate-300 ${className}`}
      >
        <FiImage size={24} aria-hidden="true" />
      </span>
    );
  }

  const useOriginal = failures === 1; // optimized delivery failed: try the original file
  const srcSet = useOriginal ? undefined : imageSrcSet(src, widths);

  return (
    <img
      {...rest}
      src={useOriginal ? src : optimizedImage(src, widths[widths.length - 1])}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "auto" : "async"}
      // React 18 has no fetchPriority prop; the lowercase attribute is passed through as-is
      // eslint-disable-next-line react/no-unknown-property
      fetchpriority={priority ? "high" : undefined}
      className={className}
      onError={() => setFailure({ src, count: failures + 1 })}
    />
  );
};

export default ProductImage;
