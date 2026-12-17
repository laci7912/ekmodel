# EK-modell szerkesztő modul

Beágyazható egyed-kapcsolat (EK / ER) diagram szerkesztő. Egy HTML-oldalba
illeszthető, build nélkül, internet nélkül is fut (`file://` alól is).

## Fájlok

| Fájl | Szerep | Kell GitHubra? |
|---|---|---|
| `index.html` | Belépő oldal, ez nyílik meg | igen |
| `ek-editor.js` | A szerkesztő teljes logikája | igen |
| `ek-editor.css` | A szerkesztő stílusai | igen |
| `pelda-beagyazas.html` | Példa: hogyan ágyazd be más oldalba | igen (opcionális) |
| `pelda-ek-modell.json` | Mintamodell (gyenge egyed, többértékű és származtatott attribútum, azonosító kapcsolat, teljes részvétel, háromágú kapcsolat) | igen (opcionális) |
| `elonezet.svg.html` | Statikus jelöléslap, nem kell JS hozzá | opcionális |
| `EK-modul-terv.md` | Tervezési dokumentum | opcionális |
| `__test.html` | Automatikus önteszt (fejlesztéshez) | nem kell |

## Használat

```html
<link rel="stylesheet" href="ek-editor.css">
<div data-ek-editor style="height: 700px"></div>
<script src="ek-editor.js" defer></script>
```

A `data-ek-editor` elem magassága kötelező – a modul kitölti. A modul
saját maga építi fel a fejlécet, vásznat és oldalsávot, tehát a fenti 3 sor
elegendő. Ha `file://` alól nyitod meg, a böngésző engedi a helyi JS/CSS
betöltését.

Ha fájlt töltesz fel GitHubra, `index.html` néven a repository oldala
(`username.github.io/repo`) azonnal működik – a relatív hivatkozások miatt
nincs más teendő.

## Vezérlés

- **dupla kattintás** üres vászonra → új entitás (nem kerül meglévő elemre;
  ha kell, a nézet kicsinyít, hogy kiférjen)
- **dupla kattintás** entitásra / attribútumra → átnevezés
- **kattintás az 1 / N / M címkére** → számosság váltása (1 → N → M)
- **Kapcsolat** gomb → zöld fogantyúk; húzd egyikből a másikba
- **kapcsolat kijelölése** → oldalsávon név, számosság, részvétel,
  azonosító kapcsolat, nyilak beállítása, irány megfordítása
- **harmadik egyed hozzákapcsolása**: kapcsolat kijelölése → oldalsávon
  *„+ 3. egyed”* választó (háromágú kapcsolat, pl. 1:N:M) → *„3. ág törlése”*
  gombbal visszaáll a kétágú
- **téma**: a nap / hold gomb vált világos és sötét között; a választás megmarad
- **SVG / PNG** gomb → világos hátterű kép a modellről (feladatlapba illeszthető)
- **elem fölé vive az egeret** → magyarázat a jelölés jelentéséről
- **húzás** → mozgatás; **jobb gomb / szóköz + húzás** → görgetés
- **Ctrl + görgő** → nagyítás; **egérgörgő** → görgetés
- **kijelölt elem törlése** → az oldalsáv *Törlés* gombja vagy a **Delete**
  billentyű; **Ctrl+S** → mentés
- A **főmenüben** nincs külön *Törlés* és *Elrendezés* gomb (a törlés az
  oldalsávon és a Delete billentyűvel érhető el; az automatikus elrendezés
  programozottan az `arrange()` metódussal hívható).

## Megjelenítés

### Jelölések (mind beépítve)

| Jelölés | Megnevezés | Jelentés | Hol állítod |
|---|---|---|---|
| Téglalap | Egyed | önállóan nyilvántartott dolog | alapértelmezés |
| Dupla téglalap | Gyenge egyed | más egyedtől függő egyed | entitás → *Gyenge egyed* |
| Ellipszis | Egyszerű attribútum | egy egyed tulajdonsága | attribútum → *Fajta: Egyszerű* |
| Dupla ellipszis | Többértékű attribútum | több érték tartozhat hozzá | attribútum → *Fajta: Többértékű* |
| Szaggatott ellipszis | Származtatott attribútum | más adatokból számítható | attribútum → *Fajta: Származtatott* |
| Aláhúzott | Kulcsattribútum | egyedpéldány azonosítására szolgál | attribútum → *Elsődleges kulcs* |
| Rombusz | Kapcsolat | egyedek közötti kapcsolat | alapértelmezés |
| Dupla rombusz | Azonosító kapcsolat | gyenge egyed azonosításában részt vesz | kapcsolat → *Azonosító kapcsolat* |
| Egy vonal | Részleges részvétel | a részvétel nem kötelező | kapcsolat → *Részvétel: Részleges* |
| Dupla vonal | Teljes részvétel | minden példány részt vesz | kapcsolat → *Részvétel: Teljes* |
| Háromágú rombusz | Háromágú kapcsolat | egy kapcsolat három egyedet köt össze | kapcsolat → *+ 3. egyed* |

### Viselkedés

- **Magyarázat egérre**: minden elem és minden jelmagyarázat-sor fölött
  buborék jelenik meg a jelentéssel (pl. „Teljes részvétel – minden példánynak
  részt kell vennie a kapcsolatban. Dupla vonal.").
- A **jelmagyarázat** az oldalsávon, a vásznon használt mini-SVG ikonokkal.
- A kapcsolat **neve a gyémánt belsejében**, középre igazítva jelenik meg (mint
  az entitás neve a téglalapban); hosszú név esetén a betűméret csökken, végső
  esetben „…”-ra rövidül, hogy elférjen. A **nyilak a csatlakozó vonal végén** vannak,
  ott ahol az entitás dobozához érnek. A nyilakat a kijelölt kapcsolat
  oldalsávján lehet beállítani: `Nincs nyíl` / `Egyirányú` /
  `Mindkét irányba`. **Automatikus nyíl nincs** – a számosság (pl. 1:N vagy
  N:M) önmagában nem tesz fel nyilat, azt mindig a felhasználó állítja.
- A **teljes részvétel** a kapcsolatvonal megduplázásával jelenik meg azon az
  oldalon, ahol be van állítva.
- Az **1 / N / M számosság** a vonalon ül, kattintással váltható (1 → N → M).
- Az irány az oldalsáv **„Irány megfordítása”** gombjával cserélhető – a nyíl
  a másik végére kerül, a számosságok és a részvétel is helyet cserélnek.
- **Háromágú (n-áris) kapcsolat**: a gyémánt a három egyed súlypontjára kerül,
  minden ágnak saját vonala, számossága és részvétel-jelölése van. A típus
  felirat pl. `1:N:M`. Háromágú kapcsolatnál nincs kitüntetett irány, ezért
  ott nincs nyíl (a nyíl választó sem jelenik meg).
- **Attribútumok körben**: az entitás attribútumai nem egy pontból indulnak, hanem
  a téglalap körül, különböző oldalakon helyezkednek el – így sok attribútum is
  elfér. A vonal mindig a doboz szélétől indul, és az ellipszis szélénél ér véget.
- **Új entitás** (`+ Entitás` gomb vagy dupla kattintás a vászonra): a kért pont
  körül, a látható vásznon belül keres szabad helyet, és nem kerül rá meglévő
  entitásra, attribútumra, gyémántra vagy kapcsolatvonalra. Ha a látható
  vásznon nincs elég hely, a legközelebbi szabad pontra teszi, és kicsinyíti a
  nézetet (illeszti az ábrát), hogy az új entitás is látható legyen.
- **Automatikus elrendezés** (`arrange()` metódus): az ábra arányos rendezése. Több elrendezés-
  jelöltet (erő-alapú, körre helyezett, csillag) készít, mindegyiket átfedés-
  mentesíti, majd a legkevesebb vonalmetszésűt tartja meg. Utána pozíciócserékkel
  és kis elmozdításokkal tovább csökkenti a metszéseket. A mérőszám a tényleges
  geometrián dolgozik: entitásdobozok, körbe rendezett attribútumok, gyémántok és
  a valódi vonalszakaszok. Az eredmény: sem doboz–doboz, sem gyémánt–gyémánt,
  sem gyémánt–doboz átfedés, és a vonalak sem metszik egymást.
- **Párhuzamos kapcsolatok**: ha két entitás között több kapcsolat is van, a
  gyémántok a vonal mentén, egymás mellett helyezkednek el – nem csúsznak
  egymásra, és a vonalak sem keresztezik egymást.

### Téma

- Alapból **sötét** a felület; a fejléc **nap / hold** gombja világos témára vált.
- A választott téma a böngészőben megmarad (`ek-editor-theme` kulcs).
- A **JSON export mindig `"theme": "light"`** értéket ír, mert a fájlt
  feladatlapba illeszted. A szerkesztő felületének témáját ez nem változtatja meg.

### Kép a feladatlapba

A **SVG** és **PNG** gomb mindig **fehér hátterű, világos** képet készít a
modellről – függetlenül attól, hogy a szerkesztő épp sötét vagy világos témában
van. A kép a rajzot szorosan körbevágja (nincs üres szegély, nincs rács), így
Wordbe / feladatlapba beillesztve azonnal használható:

- **SVG** – méretezhető vektor, a legjobb minőség (Word 2016+ beilleszti)
- **PNG** – 2× felbontású kép, minden programba beilleszthető

## Adatformátum

```json
{
  "version": 4,
  "theme": "light",
  "entities": [
    { "id": "n1", "name": "Hallgató", "x": 180, "y": 180, "weak": false,
      "attrs": [
        { "id": "n11", "name": "neptun", "key": true,  "kind": "simple" },
        { "id": "n12", "name": "telefon", "key": false, "kind": "multi" },
        { "id": "n13", "name": "életkor", "key": false, "kind": "derived" }
      ] }
  ],
  "edges": [
    { "id": "n4", "a": "n1", "b": "n2",
      "aCard": "N", "bCard": "M", "name": "felvesz",
      "aPart": "partial", "bPart": "total", "identifying": false },
    { "id": "n5", "a": "n1", "b": "n2", "c": "n3",
      "aCard": "1", "bCard": "N", "cCard": "M", "name": "tanít",
      "aPart": "partial", "bPart": "total", "cPart": "partial" }
  ]
}
```

- `weak`: `true` = gyenge egyed (dupla téglalap)
- `kind`: `simple` | `multi` | `derived` (egyszerű / többértékű / származtatott)
- `key`: `true` = kulcsattribútum (aláhúzott)
- `aCard` / `bCard` / `cCard`: `1`, `N` vagy `M`
- `aPart` / `bPart` / `cPart`: `partial` (egy vonal) vagy `total` (dupla vonal)
- `c`: csak háromágú kapcsolatnál van (a harmadik egyed azonosítója)
- `identifying`: `true` = azonosító kapcsolat (dupla rombusz)
- `arrow`: `"none"` = nincs nyíl (alapértelmezés), `"to"` = egyirányú nyíl a
  második (B) entitás felé (az irány az „Irány megfordítása” gombbal cserélhető),
  `"both"` = nyíl mindkét irányba. Régi fájlok
  `true` / `false` értékei betöltéskor `"to"` / `"none"` értékre alakulnak.
  Háromágú kapcsolatnál mindig `"none"`.
- `name`: a kapcsolat neve (üres is lehet)
- `theme`: az export mindig `"light"`; a felület témáját a böngésző tárolja
- A mentés a böngésző `localStorage`-ába megy (`ek-editor-v2` kulcs,
  `version: 4` tartalommal; a korábbi mentések automatikusan átalakulnak).
- **Letöltés** gomb: JSON fájl; **Fájl** gomb: JSON visszatöltése.
- **SVG** / **PNG** gomb: világos kép a modellről (feladatlapba illesztéshez).

## API

```js
var ed = document.querySelector("[data-ek-editor]").__ekEditor;

ed.serialize();        // teljes modell objektumként
ed.toJSON();           // export: ugyanaz, mindig theme: "light"
ed.normalize(data);    // modell betöltése (pl. fetch-elt JSON)
ed.setTheme("light");  // világos / sötét téma ("light" | "dark")
ed.svgExport();        // világos SVG forrás szövegként (string)
ed.downloadSVG();      // világos SVG letöltése
ed.downloadPNG();      // világos PNG letöltése (2×)
ed.fit();              // kép a vászonra igazítása
ed.addEntity(x, y);    // új entitás világkoordinátán
ed.addThird(id);       // harmadik egyed a kijelölt kapcsolathoz
ed.setMode("link");    // kapcsolatrajzoló mód
ed.arrange();          // arányos, átfedés- és metszésmentes elrendezés + illesztés
ed.layoutScore();      // az aktuális elrendezés mérőszáma (metszés, átfedés, hossz)
```

Saját esemény például így köthető ki:

```js
var eredeti = ed.touch.bind(ed);
ed.touch = function () {
  eredeti();
  window.dispatchEvent(new CustomEvent("ek:change", { detail: ed.serialize() }));
};
```

## GitHub Pages

1. Hozz létre egy repositoryt, töltsd fel a fenti fájlokat a gyökérbe.
2. Settings → Pages → Source: `Deploy from a branch`, Branch: `main`, folder: `/ (root)`.
3. Egy percen belül: `https://<felhasznalonev>.github.io/<repo>/`

## Következő lépések

- Undo/redo
- Több vászon (diasor) és előadás mód
- Export: Mermaid `erDiagram`, SQL DDL, draw.io XML
- ISA (általánosítás), asszociatív entitás
- Kapcsolat-útvonalvezetés nyilakkal, kézi attribútum-pozíció
