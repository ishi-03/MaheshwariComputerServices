import formidable from "express-formidable";

// formidable keeps only the last of several fields that share a name. The edit form sends one
// "images" field per photo to keep, so they are all collected here, in order.
const collectKeptPhotos = {
  event: "field",
  action: (req, res, next, name, value) => {
    if (name !== "images") return;
    req.keptPhotos ??= [];
    req.keptPhotos.push(value);
  },
};

/** Multipart product form: req.fields (text), req.files (new photos) and req.keptPhotos (photo links to keep). */
const productForm = formidable(
  { multiples: true, keepExtensions: true, maxFileSize: 10 * 1024 * 1024 },
  [collectKeptPhotos]
);

export default productForm;
