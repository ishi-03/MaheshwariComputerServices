/**
 * Turns an RTK Query / fetch / JS error into a message that can be shown to the user.
 * The API always answers errors as { message }.
 */
export const getErrorMessage = (err, fallback = "Something went wrong. Please try again.") => {
  if (!err) return fallback;
  if (err.status === "FETCH_ERROR") return "Network error. Please check your connection and try again.";

  const { data } = err;
  if (typeof data === "string" && data.trim() && !data.trim().startsWith("<")) return data;
  return data?.message || data?.error || err.error || err.message || fallback;
};
