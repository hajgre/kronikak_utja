# KRÓNIKÁK ÚTJA – A három király

**v1.1.0 – 18 történelmi töredék, forrásokhoz igazított TANAK-változat**

**Célcsoport:** 6. osztály, tanulásban akadályozott SNI tanulók, történelem.
**Működés:** teljesen statikus, offline webes játék, nincs szerver, regisztráció, függőség vagy felhőszolgáltatás.

## Indítás

1. Csomagold ki a `kronikak-utja-v1.1.0.zip` fájlt.
2. Nyisd meg az `index.html` fájlt böngészőben (Chrome, Edge, Firefox).
3. Válassz Felfedező (gyakorló) vagy Krónikáspróba (dolgozat) módot, és nehézséget.
4. A krónikás a nyilakkal vagy WASD-dal mozog. Kattints egy töredékre, hogy odasétáljon. Az E gombbal közeli töredéket vizsgálhatsz meg. Telefonon érintés és iránygombok használhatók.
5. A 18 válasz után a három, oldalanként megjelenő pecsétet is össze kell gyűjteni. A végén eredményösszesítő, nyomtatás és CSV-export érhető el.

## Tananyag és források

A feladatok saját megfogalmazásúak, nem másolják a könyvek feladatait. A megadott követelmények és a munkafüzet tartalma szerint készültek:

- Tankönyv: **OH-SNE-TOR06T, 32–40. oldal**, a pedagógus által kijelölt tananyaghatár. Link: https://www.tankonyvkatalogus.hu/storage/pdf/OH-SNE-TOR06T__teljes.pdf
- Munkafüzet: **OH-SNE-TOR06M, 22–24. oldal**. Ellenőrzött oldalak: Géza–Vajk–Koppány–István; koronázás, keresztény hit és államszervezés, Imre herceg és trónöröklés; trónviszályok; Szent László rendteremtő és egyháztámogató intézkedései; Könyves Kálmán törvényeinek enyhítése és műveltsége. Link: https://www.tankonyvkatalogus.hu/storage/pdf/OH-SNE-TOR06M__teljes.pdf
- Az előzményeket és a későbbi eseményeket érintő kiegészítő fogalmak a munkafüzet 15–18. oldalán is előfordulnak. Az oktatójáték nem helyettesíti a kijelölt 32–40. tankönyvoldalak tanári ellenőrzését: ezt a nagy PDF-et a készítés során nem sikerült oldalszinten letölteni/megjeleníteni.

**Történelmi pontosság:** az első király koronázását 1000/1001 fordulójához kötjük; Kálmán „strigákról” szóló törvénye nem általánosan minden boszorkányhitet cáfol; Szent László kun vitézről szóló története legendaként szerepel. A két legfontosabb összegző fogalom a királyi hatalom és az egyház megerősítése.

## Pedagógiai funkciók

- **18 feladat, 6–6 feladat királyonként**, a 3 krónikalapon vegyesen elosztva. A 3 király a lehetséges válasz.
- Három nehézségi szint: Kezdő (rövid megfogalmazás, 2 válasz), Haladó (3 válasz), Mester (összetett megfogalmazás, 3 válasz).
- Felfedező módban azonnali visszajelzés és rövid történelmi magyarázat. A helyes megoldás nem járható újra pontszerzés céljából; az első választ értékeli.
- Dolgozat módban egyetlen rögzített válasz/feladat, a helyes megoldások és pontok csak a legvégén látszanak. Nincs időkorlát; a kérdés felolvasása bekapcsolható.
- A pecsétek egy-egy krónikalap **teljesítését** jelzik, nem a hibátlan megoldást.
- Eredménynapló CSV-be exportálható és nyomtatható. Név megadása nem szükséges, helyette választható játékoskód.

**Értékelés:** 18 pont szerezhető; százalék = helyes/18 × 100. A jegyhatárt tudatosan nem kódoltuk be, a tanár dönt róla. A három nehézség **nem azonos mérési nehézségű**; dolgozatok összehasonlításánál azonos szint használata javasolt. A 2 válaszos Kezdő mód más találgatási esélyt jelent.

## Adatvédelem és korlátok

- Az előrehaladás kizárólag a böngésző helyi tárában (`localStorage`) tárolódik, nem kerül hálózatra.
- A Krónikáspróba **nem vizsgabiztos** (böngészőadatok módosíthatók). Tanári felügyelet javasolt.
- A helyi tároló törlése elveszítheti a félkész játékot. A kész eredményt CSV-vel mentsd el.
- A felolvasás hangja a telepített magyar beszédhangoktól és a böngészőtől függ.
- A teljes böngésző-/eszközkombinációk mindegyikén nem történt manuális kipróbálás. Az asztali Chromium teljes végigjátszása sikeres volt. A mobilos ellenőrzés nem zárult le; mobilos támogatás nem átadási követelmény.

## GitHub Pages

A ZIP-ben lévő `index.html`, `styles.css`, `game.js`, `questions.js` fájlokat tedd egy repository gyökerébe. A GitHub **Settings → Pages → Deploy from a branch** részén válaszd ki a branch-et és a gyökérmappát. A játék build és API-kulcs nélkül működik, relatív útvonalakat használ.

## Fájlok

- `index.html`: kezelőfelület és párbeszédablakok.
- `styles.css`: mozgatható krónikavilág, mobilos megjelenés, nyomtatható eredmény.
- `questions.js`: 18 ellenőrizhető, szerkeszthető feladatrekord.
- `game.js`: mozgás, válaszrögzítés, mentés, pecsétek, statisztika, export.

## Verziózás és visszaállítás

- **v1.0.0:** első játszható prototípus 12 állomással.
- **v1.1.0:** kibővített, munkafüzethez igazított 18 állomás, 6–6 feladat királyonként, dinamikus fejezetteljesítési feltételek. A korábbi `kronikak-utja-v1` böngészőmentések azonos séma miatt beolvashatók; a hat új feladatot még meg kell oldani. Korábbi szintválasztás és válaszok megmaradnak, ha ugyanazon eredetű webhelyet használod.

Javasolt commitüzenet: `feat: kronikak-utja v1.1.0 workbook-aligned 18 quests`.
A korábbi ZIP-et és Git commitot tartsd meg visszaállításhoz. GitHubra a fájlokat innen közvetlenül nem töltöttem fel.
