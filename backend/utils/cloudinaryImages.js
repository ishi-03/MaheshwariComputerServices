import fs from "fs-extra";
import cloudinary from "../config/cloudinary.js";

const FOLDER = "products";

// Upload local temp files to Cloudinary (in parallel) and always remove the temp files.
// Resolves to [{ url, public_id }].
export const uploadImages = async (tmpPaths = []) =>
  Promise.all(
    tmpPaths.map(async (tmp) => {
      try {
        const result = await cloudinary.uploader.upload(tmp, { folder: FOLDER });
        return { url: result.secure_url, public_id: result.public_id };
      } finally {
        await fs.remove(tmp).catch(() => {});
      }
    })
  );

/**
 * Upload one photo (its bytes, or a link that Cloudinary fetches itself) under a fixed name
 * -> { url, width, height }. Uploading the same name again returns the photo that is already stored.
 */
export const uploadPhoto = (source, name) =>
  new Promise((resolve, reject) => {
    const options = { folder: FOLDER, public_id: name, overwrite: false, disable_promises: true };
    const done = (error, result) =>
      error ? reject(error) : resolve({ url: result.secure_url, width: result.width, height: result.height });
    if (Buffer.isBuffer(source)) cloudinary.uploader.upload_stream(options, done).end(source);
    else cloudinary.uploader.upload(source, options, done);
  });

export const removeTempFiles = (tmpPaths = []) => Promise.all(tmpPaths.map((t) => fs.remove(t).catch(() => {})));

// https://res.cloudinary.com/<cloud>/image/upload/[transformations/][v123/]products/abc.jpg -> products/abc
export const publicIdFromUrl = (url) => {
  if (typeof url !== "string" || !url.includes("res.cloudinary.com")) return null;
  const afterUpload = url.split("/upload/")[1];
  if (!afterUpload) return null;
  const parts = afterUpload.split("?")[0].split("/");
  const versionIdx = parts.findIndex((p) => /^v\d+$/.test(p));
  const idParts = versionIdx >= 0 ? parts.slice(versionIdx + 1) : parts.filter((p) => !p.includes(","));
  return decodeURIComponent(idParts.join("/")).replace(/\.[^/.]+$/, "") || null;
};

// Best-effort delete; failures are logged, never thrown (the DB change already happened).
export const destroyImages = async (urls = []) => {
  const ids = urls.map(publicIdFromUrl).filter(Boolean);
  await Promise.all(
    ids.map((id) =>
      cloudinary.uploader.destroy(id).catch((err) => console.error(`Cloudinary delete failed for ${id}:`, err?.message))
    )
  );
};

// Collect temp file paths from an express-formidable request
export const tmpPathsFromRequest = (req) => {
  const files = req.files?.images;
  if (!files) return [];
  return (Array.isArray(files) ? files : [files]).map((f) => f.path);
};
