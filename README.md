# EK / R adatmodell szerkesztő modul

Beágyazható egyed-kapcsolat (EK / ER) és relációs (R) adatmodell szerkesztő.
A bal felső **címre kattintva** váltasz a két vászon között: `EK-vászon` ⇄
`R-vászon`. Egy HTML-oldalba illeszthető, build nélkül, internet nélkül is fut
(`file://` alól is).

## Fájlok

| Fájl | Szerep | Kell GitHubra? |
|---|---|---|
| `index.html` | Belépő oldal, ez nyílik meg | igen |
| `ek-editor.js` | A szerkesztő teljes logikája | igen |
| `ek-editor.css` | A szerkesztő stílusai | igen |
| `pelda-beagyazas.html` | Példa: hogyan ágyazd be más oldalba | igen (opcionális) |
| `pelda-ek-modell.json` | Mintamodell (gyenge egyed, többértékű, származtatott és összetett attribútum, azonosító kapcsolat, teljes részvétel, háromágú kapcsolat) | igen (opcionális) |
| `pelda-r-modell.json` | Relációs mintamodell (4 tábla, PK/FK, mezőtől mezőig futó 1 : 1 és 1 : ∞ kapcsolatok, egy PK-ra több kapcsolat) az R-vászonhoz | igen (opcionális) |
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

- **dupla kattintás** üres vászonra → új egyed (nem kerül meglévő elemre;
  ha kell, a nézet kicsinyít, hogy kiférjen)
- **dupla kattintás** egyedre / attribútumra / alattribútumra → átnevezés
- **+ Alattribútum** (a fejlécben vagy az attribútum oldalsávján): a kijelölt
  attribútumot **összetetté** alakítja, és első alkalommal **két
  alattribútumot** hoz létre (`alattribútum1`, `alattribútum2`); minden további
  kattintás egyesével ad hozzá újat. Az alattribútumok a szülő attribútum
  külső oldalán jelennek meg, külön kijelölhetők; a vásznon dupla
  kattintással, az oldalsávon az „Alattribútumok” listájában átnevezhetők, a
  listában a × jellel (vagy kijelölés után a Delete billentyűvel) törölhetők.
  Az utolsó alattribútum törlésekor az attribútum visszaváltozik *Egyszerűvé*.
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
- A **főmenüben** nincs külön *Törlés*, *Elrendezés* és *Fájl* gomb (a törlés
  az oldalsávon és a Delete billentyűvel érhető el; az automatikus elrendezés
  programozottan az `arrange()` metódussal hívható). A **Betöltés** gomb
  fájlválasztót nyit, és JSON fájlból tölt be (a tartalom alapján EK- vagy
  R-modellt); a böngészőben mentett modell a kijelölés nélküli oldalsáv
  *Mentett* gombjával (vagy programozottan a `load()` / `upload(file)`
  metódussal) tölthető be.
- **Oldalsáv**: a blokkok – *Tulajdonságok*, *Jelmagyarázat*, *Állapot*, *Súgó*
  – fejléce melletti nyíl (fül) kattintásával külön-külön be- és kicsukhatók.
  A *Tulajdonságok* blokk fejlécének első sorában a % jelzés és a **+** /
  **−** gomb van, alatta a *Tulajdonságok* felirat; a gombok a teljes
  oldalsáv betűméretét állítják (a vászon nagyításához hasonlóan); a
  beállítás és a blokkok állapota a böngészőben megmarad.
- **Vászon és oldalsáv mérete**: a kettő között látható jelre kattintva az
  egérrel megfogva jobbra-balra húzható (a vászon és az oldalsáv egymás
  rovására változik), vagy a jel fókuszban maradása után a **← / →**
  nyilakkal állítható (Shift: nagyobb lépés, Home: alapméret). Dupla
  kattintás a jelre szintén az alapméretet állítja vissza; a szélesség a
  böngészőben megmarad (`ek-editor-side-w` kulcs). Húzás közben az ábra a
  vászonnal együtt tolódik (balra, ha az oldalsáv szélesedik), amíg a széle
  el nem éri a margót; ha így nem fér el, automatikusan kicsinyít, hogy ne
  vágódjon le (EK- és R-vásznon egyaránt).
- **Telefonos nézetben** (legfeljebb 700 px széles kijelző) a fejléc egy
  sorban, tömör feliratokkal jelenik meg, az oldalsáv keskenyebb és arányosan
  kisebb betűvel jelenik meg, hogy több hely maradjon a vászonnak; első
  használatkor a *Jelmagyarázat*, az *Állapot* és a *Súgó* blokk csukva van.

## R-vászon (relációs adatmodell)

A bal felső cím (`EK-vászon ⇄`) kattintására egy másik, **alapból üres**
vászonra váltasz, ahol relációs adatmodellt szerkeszthetsz. Az EK-vászon és az
R-vászon **külön modell**, külön mentéssel és külön nagyítással; a váltás
egyik modellt sem módosítja.

### Táblák és mezők

- **+ Tábla** gomb (vagy dupla kattintás a vászonra): egyetlen kattintásra
  létrejön egy tábla **négy mezővel** (`id` INT – PK, `név` VARCHAR(100),
  `dátum` DATE, `leírás` TEXT). A név azonnal átírható; Enterrel vagy
  kattintással jóváhagyod.
- Az új tábla nem kerül meglévő tábla fölé: a kért pont körül a legközelebbi
  szabad helyre kerül; ha kell, a nézet kicsinyít, hogy kiférjen.
- **+ Mező** gomb (vagy az oldalsávon a táblánál / mezőnél): új mezőt ad a
  kijelölt táblához (`mező1`, `VARCHAR(100)`). Ha a tábla megnő, az alatta lévő
  táblák lejjebb csúsznak, hogy ne fedjék egymást.
- A táblát a **fejlécénél húzva** mozgathatod. Dupla kattintás a fejlécre vagy
  egy mezőre: helyben átnevezés.
- Mező kijelölése után az oldalsávon: **mezőnév**, **típus** (SQL típusok
  listájával, de bármi beírható), **Elsődleges kulcs (PK)**, **Idegen kulcs
  (FK)** és FK esetén a **hivatkozott tábla** és a **hivatkozott mező**.
  A típuslista szabványos SQL-típusokat tartalmaz: az `INT` és a `TEXT`
  méret nélkül áll, a hosszkorlátozott szöveges típusoknál (pl. `VARCHAR(100)`,
  `CHAR(1)`) a zárójeles méret is szerepel. A korábbi mentésekben szereplő
  méretes `INT(4)` / `INT(11)` és `TEXT(500)` / `TEXT(1000)` típusok
  betöltéskor `INT`, illetve `TEXT` alakúra alakulnak. Az FK
  **hivatkozott táblájának és mezőjének** kiválasztásakor a kapcsolat vonala
  automatikusan megrajzolódik (lásd lentebb).
- A vásznon a tábla fejlécében a neve, a soraiban a mező neve és jobbra a
  típusa látszik. A **PK** mező neve aláhúzott és borostyán színű `PK` jelzést
  kap; az **FK** mező zöld `FK` jelzést. A mező törölhető a Delete billentyűvel
  vagy az oldalsáv *Törlés* gombjával.

### Kapcsolatok (1 : ∞ és 1 : 1, mezőtől mezőig)

- A kapcsolat nem csak két táblát, hanem **két mezőt** köt össze: a
  **Kapcsolat** gombra kattintva minden mező két végén (és a táblák fejlécében
  is) zöld fogópont jelenik meg. Húzd a zöld pontot a kiinduló mezőről a másik
  tábla egyik mezőjére; a létrejövő kapcsolat ezt a két mezőt rögzíti.
- Ha a fejléc fogópontjából indítasz, vagy a tábla egy nem mezős részére ejted,
  a program alapértelmezett mezőket választ (az egy oldalon a PK-t, a több
  oldalon a hivatkozott táblára mutató FK-t, ha van, különben a PK-t).
- Ha FK mezőből húzol PK mezőbe, a kapcsolat iránya automatikusan **∞ : 1**
  (a sok oldal az FK); egyébként **1 : ∞**. Ha a két összekapcsolt mező
  **mindkettő PK**, a kapcsolat kötelezően **1 : 1** lesz.
- A kapcsolat **FK-hivatkozásból is létrejön**: ha egy mezőt FK-vá jelölsz és
  az oldalsávon kiválasztod a hivatkozott táblát és mezőt, a program
  automatikusan megrajzolja a vonalat a hivatkozott mező (1 oldal, nyíl) és az
  FK mező (∞ oldal, varjúláb) között; ha mindkét mező PK, az él 1 : 1 lesz.
  A hivatkozott tábla vagy mező átállításakor a vonal az új célra kerül (nem
  duplázódik), a hivatkozás törlésekor vagy az FK jelölés kivételekor pedig
  eltűnik. Ha a két mező között már van vonal (pl. kézzel húztad), nem készül
  második.
- A vonal a **mezők sorából** indul és oda fut be, **folytonos** (nem
  szaggatott) vonallal. A több oldalon a **varjúláb** (több ágú jel, `>---`),
  az egy oldalon pedig a táblafelé mutató **nyíl** jelzi a számosságot;
  mellette a kattintható `1` / `∞` címke áll.
- **1 : 1 kapcsolat**nál csak a PK oldalon van nyíl, a másik oldalon sima
  vonal ér a táblához; a két végén `1` és `1` címke áll, külön felirat nincs
  a vonalon. A számosság az oldalsávon vagy a kattintható `1` / `∞` címkével állítható át
  1 : 1-re (`1` és `∞` a két végen). Két PK mező között a számosság 1 : 1-hez
  rögzített (az oldalsávon a választó letiltva jelzi); ha az egyik mezőről
  lekerül a PK jelölés, az ilyen él 1 : ∞ lesz (a megmaradó PK oldal az „egy”).
- A vonalak **ortogonálisak** (derékszögben törnek, lekerekített sarkokkal) és
  igyekeznek elkerülni egymást és a táblákat: ha kell, egy kapcsolat az egész
  ábra körül is elmegy, csak hogy ne keresztezzen másik vonalat.
- A kijelölt kapcsolat oldalsávján mindkét véghez külön **mezőválasztó** és
  **számosság-választó** tartozik; a vonalon lévő **1 / ∞ jelre kattintva** is
  váltható a számosság. Irány megfordítása gomb nincs: a két végpontot és a
  hozzájuk tartozó mezőket a mezőválasztókkal lehet átállítani.
- A tábla törlésekor a hozzá tartozó kapcsolatok és a rá mutató FK
  hivatkozások is törlődnek. Egy mező törlésekor azok a kapcsolatok is
  törlődnek, amelyeknek az a mező az egyik vége.

### Menü, mentés, export

- Az R-vásznon a főmenü `+ Tábla`, `+ Mező` és `Kapcsolat` gombot mutat;
  ugyanaz a nagyítás, téma, mentés/betöltés, letöltés, SVG és PNG működik,
  mint az EK-vásznon.
- Az R-modell a böngészőben külön kulcson marad (`ek-editor-r-v1`), így nem
  írja felül az EK-modellt. A *Betöltés* / *Mentés* / *Letöltés* mindig az
  aktuális vászon modelljére vonatkozik. A *Betöltés* gomb JSON fájlt kér be:
  a tartalom alapján felismeri, hogy EK- vagy R-modellt tölt be, és a
  megfelelő vászonra vált (programozottan ugyanezt teszi az `upload(file)`
  metódus); a böngészőben mentett modell az oldalsáv *Mentett* gombjával
  tölthető vissza.
- Az **SVG / PNG export** itt is mindig világos hátterű képet ad.
- Kijelölés nélkül az oldalsávon **Példa** (4 táblás minta: `Személy`,
  `Hallgató`, `Oktató`, `Kurzus`; a `Személy.id` PK-ra két kapcsolat is mutat,
  a `Hallgató` és az `Oktató` 1 : 1-ben, a `Kurzus` 1 : ∞-ben; a mezők
  típusai szabványosak: `INT`, `VARCHAR(100)`, `TEXT`) és
  **Üres vászon** gomb érhető el.

### R-modell adatformátum

```json
{
  "version": 2,
  "theme": "light",
  "tables": [
    { "id": "r1", "name": "Hallgató", "x": 80, "y": 170,
      "fields": [
        { "id": "r11", "name": "id", "type": "INT", "pk": true, "fk": false },
        { "id": "r12", "name": "név", "type": "VARCHAR(100)", "pk": false, "fk": false }
      ] },
    { "id": "r2", "name": "Felvétel", "x": 540, "y": 280,
      "fields": [
        { "id": "r21", "name": "hallgato_id", "type": "INT", "pk": true, "fk": true,
          "ref": "r1", "refField": "r11" }
      ] }
  ],
  "edges": [
    { "id": "r3", "a": "r1", "aField": "r11", "b": "r2", "bField": "r21",
      "aCard": "1", "bCard": "∞" }
  ],
  "nextId": 4
}
```

- `x`, `y`: a tábla bal felső sarka világkoordinátán
- `fields[].pk` / `fields[].fk`: PK / FK jelzés; `ref` (csak FK-nál): a
  hivatkozott tábla azonosítója; `refField`: a hivatkozott mező azonosítója
- `edges[].a` / `b`: a két tábla azonosítója; `edges[].aField` / `bField`: a
  két összekapcsolt mező azonosítója (régi, mező nélküli fájlból betöltve a
  program alapértelmezett mezőkkel tölti ki)
- `edges[].aCard` / `bCard`: `"1"` vagy `"∞"`; 1 : 1 kapcsolatnál mindkettő
  `"1"`, és ha mindkét mező PK, a program betöltéskor is 1 : 1-re állítja
- A `pelda-r-modell.json` fájl programozottan az `upload(file)` metódussal tölthető be.

## Megjelenítés

### Jelölések (mind beépítve)

| Jelölés | Megnevezés | Jelentés | Hol állítod |
|---|---|---|---|
| Téglalap | Egyed | önállóan nyilvántartott dolog | alapértelmezés |
| Dupla téglalap | Gyenge egyed | más egyedtől függő egyed | egyed → *Gyenge egyed* |
| Ellipszis | Egyszerű attribútum | egy egyed tulajdonsága | attribútum → *Fajta: Egyszerű* |
| Dupla ellipszis | Többértékű attribútum | több érték tartozhat hozzá | attribútum → *Fajta: Többértékű* |
| Szaggatott ellipszis | Származtatott attribútum | más adatokból számítható | attribútum → *Fajta: Származtatott* |
| Ellipszis + alattribútumok | Összetett attribútum | részekre bontható, alattribútumokból áll | attribútum → *Fajta: Összetett* vagy *+ Alattribútum* |
| Aláhúzott (gyenge egyednél szaggatott) | Kulcsattribútum | egyedpéldány azonosítására szolgál; gyenge egyednél részleges kulcs | attribútum → *Elsődleges kulcs* |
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
  az egyed neve a téglalapban); hosszú név esetén a betűméret csökken, végső
  esetben „…”-ra rövidül, hogy elférjen. A **nyilak a csatlakozó vonal végén** vannak,
  ott ahol az egyed dobozához érnek. A nyilakat a kijelölt kapcsolat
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
- **Attribútumok körben**: az egyed attribútumai nem egy pontból indulnak, hanem
  a téglalap körül, különböző oldalakon helyezkednek el – így sok attribútum is
  elfér. A vonal mindig a doboz szélétől indul, és az ellipszis szélénél ér véget.
- **Összetett attribútum**: a kijelölt attribútumot a fejléc vagy az oldalsáv
  *+ Alattribútum* gombja alakítja összetetté. Első alkalommal két
  alattribútum jön létre, utána minden kattintás eggyel bővíti a listát (pl.
  `cím` → `irányítószám`, `város`, `kerület`, `utca`, `házszám`). Az összetett
  attribútum **egyszerű ellipszist** kap (mint a többi attribútum), az
  alattribútumok pedig ugyanolyan megjelenésűek, mint a többi attribútum. A szülő
  attribútum külső oldalán, legyezőszerűen helyezkednek el összekötő vonalakkal;
  az elrendezés kerüli a többi attribútumot, alattribútumot, egyeddobozt,
  kapcsolatvonalat és összekötő vonalat. A kezdő minta `cím` attribútuma 5
  alattribútummal szemlélteti ezt.
- **Gyenge egyed részleges kulcsa**: a gyenge egyed kulcsattribútumai
  (diszkriminátorai) csak a szülő kulcsával együtt azonosítanak, ezért a
  **szaggatott aláhúzás** jelöli őket; a többi egyed kulcsattribútuma folytonos
  aláhúzást kap.
- **Új egyed** (`+ Egyed` gomb vagy dupla kattintás a vászonra): a kért pont
  körül, a látható vásznon belül keres szabad helyet, és nem kerül rá meglévő
  egyedre, attribútumra, gyémántra vagy kapcsolatvonalra. Ha a látható
  vásznon nincs elég hely, a legközelebbi szabad pontra teszi, és kicsinyíti a
  nézetet (illeszti az ábrát), hogy az új egyed is látható legyen.
- **Automatikus elrendezés** (`arrange()` metódus): az ábra arányos rendezése. Több elrendezés-
  jelöltet (erő-alapú, körre helyezett, csillag) készít, mindegyiket átfedés-
  mentesíti, majd a legkevesebb vonalmetszésűt tartja meg. Utána pozíciócserékkel
  és kis elmozdításokkal tovább csökkenti a metszéseket. A mérőszám a tényleges
  geometrián dolgozik: egyeddobozok, körbe rendezett attribútumok, gyémántok és
  a valódi vonalszakaszok. Az eredmény: sem doboz–doboz, sem gyémánt–gyémánt,
  sem gyémánt–doboz átfedés, és a vonalak sem metszik egymást.
- **Párhuzamos kapcsolatok**: ha két egyed között több kapcsolat is van, a
  gyémántok a vonal mentén, egymás mellett helyezkednek el – nem csúsznak
  egymásra, és a vonalak sem keresztezik egymást.

### Téma

- Alapból **sötét** a felület; a fejléc **nap / hold** gombja világos témára vált
  (a világos téma háttere halvány szürke, nem fehér, hogy ne legyen vakító).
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
        { "id": "n13", "name": "életkor", "key": false, "kind": "derived" },
        { "id": "n14", "name": "cím", "key": false, "kind": "composite",
          "subs": [
            { "id": "n14a", "name": "irányítószám" },
            { "id": "n14b", "name": "város" },
            { "id": "n14c", "name": "utca" },
            { "id": "n14d", "name": "házszám" }
          ] }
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
- `kind`: `simple` | `multi` | `derived` | `composite` (egyszerű /
  többértékű / származtatott / összetett)
- `subs`: csak összetett attribútumnál, az alattribútumok listája
  (`{ "id": "...", "name": "..." }`); hiányzó vagy üres lista esetén a
  program betöltéskor két alattribútumot hoz létre, nem összetett
  attribútumnál a felesleges `subs` törlődik
- `key`: `true` = kulcsattribútum (aláhúzott; gyenge egyednél részleges kulcs,
  szaggatott aláhúzás)
- `aCard` / `bCard` / `cCard`: `1`, `N` vagy `M`
- `aPart` / `bPart` / `cPart`: `partial` (egy vonal) vagy `total` (dupla vonal)
- `c`: csak háromágú kapcsolatnál van (a harmadik egyed azonosítója)
- `identifying`: `true` = azonosító kapcsolat (dupla rombusz)
- `arrow`: `"none"` = nincs nyíl (alapértelmezés), `"to"` = egyirányú nyíl a
  második (B) egyed felé (az irány az „Irány megfordítása” gombbal cserélhető),
  `"both"` = nyíl mindkét irányba. Régi fájlok
  `true` / `false` értékei betöltéskor `"to"` / `"none"` értékre alakulnak.
  Háromágú kapcsolatnál mindig `"none"`.
- `name`: a kapcsolat neve (üres is lehet)
- `theme`: az export mindig `"light"`; a felület témáját a böngésző tárolja
- A mentés a böngésző `localStorage`-ába megy (`ek-editor-v2` kulcs,
  `version: 4` tartalommal; a korábbi mentések automatikusan átalakulnak).
- **Letöltés** gomb: JSON fájl mentése; a fejlécben nincs *Fájl* gomb – a JSON
  fájl a *Betöltés* gombbal (fájlválasztóval) vagy programozottan az
  `upload(file)` metódussal tölthető vissza.
- **SVG** / **PNG** gomb: világos kép a modellről (feladatlapba illesztéshez).

## API

```js
var ed = document.querySelector("[data-ek-editor]").__ekEditor;

ed.serialize();        // teljes modell objektumként
ed.toJSON();           // export: ugyanaz, mindig theme: "light"
ed.normalize(data);    // modell betöltése (pl. fetch-elt JSON)
ed.upload(file);       // JSON fájl betöltése (EK vagy R modell a tartalom szerint)
ed.setTheme("light");  // világos / sötét téma ("light" | "dark")
ed.setSideScale(1.1);  // oldalsáv betűmérete (0.6–1.6, alapértelmezés 1)
ed.svgExport();        // világos SVG forrás szövegként (string)
ed.downloadSVG();      // világos SVG letöltése
ed.downloadPNG();      // világos PNG letöltése (2×)
ed.fit();              // kép a vászonra igazítása
ed.addEntity(x, y);    // új egyed világkoordinátán
ed.addThird(id);       // harmadik egyed a kijelölt kapcsolathoz
ed.setMode("link");    // kapcsolatrajzoló mód
ed.arrange();          // arányos, átfedés- és metszésmentes elrendezés + illesztés
ed.layoutScore();      // az aktuális elrendezés mérőszáma (metszés, átfedés, hossz)

// R-vászon
ed.setView("r");       // váltás R-vászonra ("r") vagy vissza ("ek")
ed.setView("ek");
ed.addTable(x, y);     // új tábla négy mezővel világkoordinátán
ed.addFieldToSelected(); // új mező a kijelölt táblába
ed.seedR();            // 4 táblás példa betöltése
ed.serializeR();       // R-modell objektumként
ed.toJSONR();          // R export: ugyanaz, mindig theme: "light"
ed.normalizeR(data);   // R-modell betöltése (a kapcsolatok aField/bField mezőkkel)
ed.loadR();            // mentett R-modell betöltése a localStorage-ból
```

Az R-modell mentése/`serializeR()` a `version: 2` formátumot írja; a régebbi,
mező nélküli kapcsolatokat a `normalizeR()` alapértelmezett mezőkkel egészíti ki.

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
- R-vászon: SQL DDL generálás a táblákból és a kapcsolatokból, többféle
  számosság (1:1, N:M) feloldó táblával
- Export: Mermaid `erDiagram`, SQL DDL, draw.io XML
- ISA (általánosítás), asszociatív egyed
- Kapcsolat-útvonalvezetés nyilakkal, kézi attribútum-pozíció
