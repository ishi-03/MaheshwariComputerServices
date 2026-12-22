/** Average star rating of a product's reviews (0 when there are none). */
export const averageRating = (reviews = []) =>
  reviews.length ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length : 0;
