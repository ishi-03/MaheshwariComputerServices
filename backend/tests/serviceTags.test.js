import { test } from "node:test";
import assert from "node:assert/strict";
import { looksLikeServiceTags, normalizeServiceTag } from "../utils/lotSheet.js";

test("normalizeServiceTag upper-cases and drops spaces", () => {
  assert.equal(normalizeServiceTag(" 15ng tk4 "), "15NGTK4");
  assert.equal(normalizeServiceTag(undefined), "");
});

test("a column of service tags is recognised", () => {
  assert.equal(looksLikeServiceTags(["15NGTK4", "33Z6HG4", "6J1BHG4", "BZS01J4", "DJBYS44"]), true);
  assert.equal(looksLikeServiceTags(["5CD1234XYZ", "PF2ABC12", "15ngtk4"]), true, "HP/Lenovo serials, any case");
});

test("columns that are not service tags are rejected", () => {
  assert.equal(looksLikeServiceTags(["GH153", "GH153", "GH153"]), false, "lot numbers repeat");
  assert.equal(looksLikeServiceTags(["1", "2", "3", "4"]), false, "row numbers");
  assert.equal(looksLikeServiceTags(["114990", "184990", "131990"]), false, "prices have no letters");
  assert.equal(looksLikeServiceTags(["Nova Black", "Ice Blue", "Graphite"]), false, "colours");
  assert.equal(looksLikeServiceTags(["15NGTK4", "", "", "BZS01J4"]), false, "mostly empty");
  assert.equal(looksLikeServiceTags(["15NGTK4"]), false, "one value proves nothing");
});
