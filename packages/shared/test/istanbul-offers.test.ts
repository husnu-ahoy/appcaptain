import assert from "node:assert/strict";
import test from "node:test";
import { currentMenuNames, ISTANBUL_MENU_CONTENTS, ISTANBUL_PACKAGE_CONTENTS, istanbulOfferContent, istanbulOfferSchema, readIstanbulProfile } from "../src/index";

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

test("her yemek menüsünde içeriğin değişebileceği yazar", () => {
  for (const [name, content] of Object.entries(ISTANBUL_MENU_CONTENTS)) assert.match(content.note ?? "", /değişebilir/, name);
});

test("atıştırmalık menüleri ekonomikten lükse doğru genişler", () => {
  const items = (name: string) => {
    const all = ISTANBUL_MENU_CONTENTS[name]!.sections.flatMap((s) => s.items);
    return new Set(all.map((i) => (/meyve/i.test(i) ? "Meyve" : /^Karışık çerez$/.test(i) ? "Çerez" : /alkolsüz/i.test(i) ? "İçecek" : i)));
  };
  const order = ["Ekonomik Atıştırmalık Menü", "Atıştırmalık Menü", "Klasik Atıştırmalık Menü", "Lüks Atıştırmalık Menü"];
  order.slice(1).forEach((name, i) => {
    const [less, more] = [items(order[i]!), items(name)];
    for (const item of less) assert.ok(more.has(item), `${name}: ${item}`);
    assert.ok(more.size > less.size, name);
  });
  assert.doesNotMatch(JSON.stringify(ISTANBUL_MENU_CONTENTS["Ekonomik Atıştırmalık Menü"]), /Sınırsız/);
});

test("eski kokteyl menüleri yeni adıyla ve içeriğiyle okunur; adında alkol çağrışımı kalmaz", () => {
  const menu = (name: string) => ({ id: "m1", name, description: "", price: 900, unit: "person" });
  const stored = { market: "istanbul", istanbul_profile: JSON.stringify({ menus: ["Klasik Kokteyl Menü", "Kokteyl Menü", "Ekonomik Kokteyl Menü", "Lüks Kokteyl Menü", "Tavuk Izgara Menü"].map(menu) }) };
  const names = readIstanbulProfile(stored).menus!.map((m) => m.name);
  assert.deepEqual(names, ["Klasik Atıştırmalık Menü", "Atıştırmalık Menü", "Ekonomik Atıştırmalık Menü", "Lüks Atıştırmalık Menü", "Tavuk Izgara Menü"]);
  for (const name of names) assert.ok(istanbulOfferContent("menus", name), name);
  assert.doesNotMatch(JSON.stringify(ISTANBUL_MENU_CONTENTS), /kokteyl/i);
  assert.equal(currentMenuNames("Klasik Yemek Menü, Klasik Kokteyl Menü"), "Klasik Yemek Menü, Klasik Atıştırmalık Menü");
  assert.equal(currentMenuNames("Kokteyl menü, DJ"), "Atıştırmalık menü, DJ");
  assert.equal(currentMenuNames(""), "");
});
