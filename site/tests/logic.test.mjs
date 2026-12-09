// Uruchomienie: node --test site/tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cityOf,
  decodeRows,
  fold,
  mapHref,
  plural,
  rankBenefits,
  telHref,
  titleCase,
  websiteHref,
} from "../logic.js";

const benefit = (name, count = 10) => ({ name, folded: fold(name), count });

test("fold usuwa polskie znaki, także ł", () => {
  assert.equal(fold("  ŁÓDŹ-Bałuty "), "lodz-baluty");
  assert.equal(fold("ŚLĄSKIE"), "slaskie");
});

test("rankBenefits: rdzeń słowa, bez polskich znaków, poradnie przed oddziałami", () => {
  const all = [
    benefit("ODDZIAŁ CHIRURGII URAZOWO-ORTOPEDYCZNEJ", 40),
    benefit("ODDZIAŁ CHIRURGII URAZOWO-ORTOPEDYCZNEJ DLA DZIECI", 5),
    benefit("ŚWIADCZENIA Z ZAKRESU ORTOPEDII I TRAUMATOLOGII NARZĄDU RUCHU", 23),
    benefit("ŚWIADCZENIA Z ZAKRESU OKULISTYKI", 50),
  ];
  assert.deepEqual(
    rankBenefits(all, "ortopeda").map((b) => b.name),
    [
      "ŚWIADCZENIA Z ZAKRESU ORTOPEDII I TRAUMATOLOGII NARZĄDU RUCHU",
      "ODDZIAŁ CHIRURGII URAZOWO-ORTOPEDYCZNEJ",
      "ODDZIAŁ CHIRURGII URAZOWO-ORTOPEDYCZNEJ DLA DZIECI",
    ],
  );
  assert.deepEqual(
    rankBenefits([benefit("ŚWIADCZENIA Z ZAKRESU GRUŹLICY I CHORÓB PŁUC")], "pluca").length,
    1,
  );
});

test("rankBenefits: aliasy, wiele słów i pomijanie świadczeń bez placówek", () => {
  const all = [
    benefit("TOMOGRAFIA KOMPUTEROWA"),
    benefit("PORADNIA CHIRURGII NACZYNIOWEJ"),
    benefit("PORADNIA CHIRURGII OGÓLNEJ"),
    benefit("PORADNIA ZDROWIA PSYCHICZNEGO", 0),
  ];
  assert.deepEqual(rankBenefits(all, "TK").map((b) => b.name), ["TOMOGRAFIA KOMPUTEROWA"]);
  assert.deepEqual(rankBenefits(all, "chirurg naczyniowy").map((b) => b.name), [
    "PORADNIA CHIRURGII NACZYNIOWEJ",
  ]);
  assert.equal(rankBenefits(all, "psychiatra").length, 0);
});

test("rankBenefits bez zapytania zwraca najpopularniejsze poradnie", () => {
  const all = [benefit("ODDZIAŁ X", 100), benefit("PORADNIA A", 5), benefit("PORADNIA B", 50)];
  assert.deepEqual(rankBenefits(all, "", 2).map((b) => b.name), ["PORADNIA B", "PORADNIA A"]);
});

test("cityOf łączy dzielnice z miastem po powiecie", () => {
  assert.equal(cityOf("WARSZAWA MOKOTÓW", "WARSZAWA"), "WARSZAWA");
  assert.equal(cityOf("ŁÓDŹ-BAŁUTY", "ŁÓDŹ"), "ŁÓDŹ");
  assert.equal(cityOf("KATOWICE", "KATOWICE"), "KATOWICE");
  assert.equal(cityOf("BIAŁA PODLASKA", "BIAŁA PODLASKA"), "BIAŁA PODLASKA");
  assert.equal(cityOf("KATOWICE GÓRNE", "BĘDZIŃSKI"), "KATOWICE GÓRNE");
});

test("titleCase dla nazw miejscowości", () => {
  assert.equal(titleCase("BIELSKO-BIAŁA"), "Bielsko-Biała");
  assert.equal(titleCase("KOSTRZYN NAD ODRĄ"), "Kostrzyn nad Odrą");
  assert.equal(titleCase("ŁÓDŹ"), "Łódź");
});

test("plural - polska odmiana", () => {
  const forms = ["placówka", "placówki", "placówek"];
  assert.deepEqual(
    [1, 2, 4, 5, 12, 14, 22, 25, 101, 112].map((n) => plural(n, forms)),
    ["placówka", "placówki", "placówki", "placówek", "placówek", "placówek", "placówki", "placówek", "placówek", "placówek"],
  );
});

test("decodeRows zamienia tablice na obiekty według fields", () => {
  const data = {
    fields: ["benefit", "pcus", "days", "as_of", "provider", "place", "address", "locality", "county", "phone", "website", "lat", "lon", "flags", "awaiting"],
    rows: [[0, "24 dni", 24, "2026-11-04", "P", "PORADNIA", "PCK 1", "WARSZAWA WOLA", "WARSZAWA", "+48 1", null, null, null, 2, 119]],
  };
  const [row] = decodeRows(data);
  assert.equal(row.days, 24);
  assert.equal(row.city, "WARSZAWA");
  assert.equal(row.flags, 2);
});

test("linki: telefon, strona, mapa", () => {
  assert.equal(telHref("+48 32 259 51 45"), "tel:+48322595145");
  assert.equal(telHref("(0-22) 560-00-70"), "tel:0225600070");
  assert.equal(telHref("brak"), null);

  assert.equal(websiteHref("www.spzla-katowice.pl"), "http://www.spzla-katowice.pl/");
  assert.equal(websiteHref("https://example.pl/a"), "https://example.pl/a");
  assert.equal(websiteHref("javascript:alert(1)"), null);
  assert.equal(websiteHref("nie ma"), null);
  assert.equal(websiteHref(""), null);

  assert.match(mapHref({ lat: 51.7, lon: 19.4 }), /query=51\.7%2C19\.4$/);
  assert.match(mapHref({ address: "PCK 1", locality: "KATOWICE" }), /query=PCK%201%2C%20KATOWICE$/);
});

test("inPoland odrzuca punkty spoza Polski i zamienione współrzędne", async () => {
  const { inPoland } = await import("../logic.js");
  assert.equal(inPoland(50.35, 18.91), true); // Bytom
  assert.equal(inPoland(18.91, 50.35), false); // zamienione przez NFZ
  assert.equal(inPoland(null, 19), false);
});

test("sentenceCase zostawia skróty wielkimi literami", async () => {
  const { sentenceCase } = await import("../logic.js");
  assert.equal(sentenceCase("PORADNIA CHIRURGII URAZOWO-ORTOPEDYCZNEJ"), "Poradnia chirurgii urazowo-ortopedycznej");
  assert.equal(sentenceCase("PRACOWNIA USG NR 2"), "Pracownia USG nr 2");
  assert.equal(sentenceCase("PORADNIA ORTOPEDYCZNA (FREDRY)"), "Poradnia ortopedyczna (Fredry)");
  assert.equal(sentenceCase(null), "");
});

test("addressCase dla ulic", async () => {
  const { addressCase } = await import("../logic.js");
  assert.equal(addressCase("UL. JANA PAWŁA II 10"), "Ul. Jana Pawła II 10");
  assert.equal(addressCase("PCK 1"), "PCK 1");
  assert.equal(addressCase("BYŁYCH WIĘŹNIÓW POLITYCZNYCH 3"), "Byłych Więźniów Politycznych 3");
  assert.equal(addressCase("AL. ŚW. JANA 5"), "Al. Św. Jana 5");
  assert.equal(addressCase("OS. 1000-LECIA 7"), "Os. 1000-lecia 7");
});

test("oś czasu oczekiwania: koniec osi, skala pierwiastkowa, podziałki", async () => {
  const { axisTicks, median, waitDomain, waitPosition } = await import("../logic.js");
  assert.equal(waitDomain(12), 90);
  assert.equal(waitDomain(200), 365);
  assert.equal(waitDomain(5000), 5000);
  assert.equal(waitPosition(90, 360), 0.5);
  assert.equal(waitPosition(9999, 365), 1);
  assert.equal(waitPosition(null, 365), 0);
  const labels = axisTicks(365).map((t) => t.label);
  assert.deepEqual(labels, ["1 tydz.", "1 mies.", "3 mies.", "6 mies.", "1 rok"]);
  const ticks = axisTicks(1825);
  assert.ok(ticks.every((t, i) => i === 0 || t.at - ticks[i - 1].at >= 0.1));
  assert.equal(median([1, 3, 10]), 3);
  assert.equal(median([1, 3, 10, 20]), 7);
  assert.equal(median([]), null);
});
