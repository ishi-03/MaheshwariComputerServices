import { useEffect } from "react";

const SITE_NAME = "Refurb Bazar";
const DEFAULT_TITLE = "Refurb Bazar · Maheshwari Computer Services";
const DEFAULT_DESCRIPTION =
  "Maheshwari Computer Services — certified refurbished laptops at the best prices in Rajsamand, Rajasthan.";

const setMetaDescription = (content) => {
  let tag = document.head.querySelector('meta[name="description"]');
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", "description");
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
};

/**
 * Sets the page <title> and meta description for the current route.
 * Pass title = null to leave the title alone (e.g. a page rendered inside another page).
 */
export default function useDocumentTitle(title, description) {
  useEffect(() => {
    if (title === null) return;
    document.title = title ? `${title} · ${SITE_NAME}` : DEFAULT_TITLE;
    setMetaDescription(description || DEFAULT_DESCRIPTION);
  }, [title, description]);
}
