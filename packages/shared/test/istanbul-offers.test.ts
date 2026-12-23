import assert from "node:assert/strict";
import test from "node:test";
import { ISTANBUL_MENU_CONTENTS, ISTANBUL_PACKAGE_CONTENTS, istanbulOfferContent, istanbulOfferSchema } from "../src/index";

test("her hazır menü ve paketin misafire gösterilecek içeriği ve notu var", () => {
  for (const [name, content] of [...Object.entries(ISTANBUL_MENU_CONTENTS), ...Object.entries(ISTANBUL_PACKAGE_CONTENTS)]) {
    assert.ok(content.note, name);
    assert.ok(content.sections.length > 0 || name === "Serpme Kahvaltı", name);
    for (const s of content.sections) assert.ok(s.title && s.items.length > 0, `${name}: ${s.title}`);
    // Ad kaydın içine yazılır ve içerik o addan bulunur; şema adı değiştirmemeli.
    assert.equal(istanbulOfferSchema.parse({ id: "o1", name, price: 100, unit: "person" }).name, name);
  }
});

test("içerik yalnız kendi türünde ve tam adla bulunur; ekstraların içeriği yok", () => {
  assert.equal(istanbulOfferContent("menus", "Dana Antrikot Menü")?.sections[3]?.items[0], "Dana antrikot");
  assert.equal(istanbulOfferContent("packages", "Dana Antrikot Menü"), null);
  assert.equal(istanbulOfferContent("menus", "Şefin akşam menüsü"), null);
  assert.equal(istanbulOfferContent("extras", "Barbekü"), null);
  assert.equal(istanbulOfferContent("menus", "constructor"), null);
});
