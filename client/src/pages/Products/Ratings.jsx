import { FaRegStar, FaStar, FaStarHalfAlt } from "react-icons/fa";

// Tailwind can't see dynamically-built class names, so map known colours to static classes.
const COLOR_CLASSES = {
  "yellow-500": "text-amber-400",
  "amber-400": "text-amber-400",
  "red-500": "text-brand-500",
  "brand-600": "text-brand-600",
};

const Ratings = ({ value, text, color = "yellow-500" }) => {
  const rating = Math.max(0, Math.min(5, Number(value) || 0)); // Clamp between 0 and 5
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating - fullStars >= 0.5 ? 1 : 0;
  const emptyStars = 5 - fullStars - hasHalfStar;
  const starClass = COLOR_CLASSES[color] || "text-amber-400";

  return (
    <div className="flex items-center gap-0.5">
      {/* Stars are graphics only: screen readers get the rating as text */}
      <span className="sr-only">{`Rated ${Number(rating.toFixed(1))} out of 5`}</span>
      {[...Array(fullStars)].map((_, index) => (
        <FaStar key={`full-${index}`} className={starClass} aria-hidden="true" />
      ))}

      {hasHalfStar === 1 && <FaStarHalfAlt className={starClass} aria-hidden="true" />}

      {[...Array(emptyStars)].map((_, index) => (
        <FaRegStar key={`empty-${index}`} className="text-slate-300" aria-hidden="true" />
      ))}

      {text && <span className="ml-2 text-sm text-ink-muted">{text}</span>}
    </div>
  );
};

export default Ratings;
