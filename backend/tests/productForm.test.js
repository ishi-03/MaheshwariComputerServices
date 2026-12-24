import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import productForm from "../middlewares/productForm.js";

let server;
let url;

before(async () => {
  const app = express();
  app.put("/", productForm, (req, res) => res.json({ fields: req.fields, keptPhotos: req.keptPhotos }));
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  url = `http://127.0.0.1:${server.address().port}/`;
});

after(() => server.close());

const send = async (entries) => {
  const form = new FormData();
  for (const [name, value] of entries) form.append(name, value);
  const response = await fetch(url, { method: "PUT", body: form });
  return response.json();
};

test("every photo of the edit form reaches the server, in order", async () => {
  const photos = ["https://img.test/2.jpg", "https://img.test/1.jpg", "https://img.test/3.jpg"];
  const { fields, keptPhotos } = await send([
    ["name", "Dell Latitude 7420"],
    ...photos.map((photo) => ["images", photo]),
    ["price", "42000"],
  ]);

  assert.deepEqual(keptPhotos, photos);
  assert.equal(fields.name, "Dell Latitude 7420");
  assert.equal(fields.price, "42000");
});

test("a form without photos leaves keptPhotos undefined, so the gallery is not touched", async () => {
  const { keptPhotos } = await send([["price", "42000"]]);
  assert.equal(keptPhotos, undefined);
});
