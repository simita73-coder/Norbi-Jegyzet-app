# Norbi-Jegyzet (Android, v7.4)

Jegyzet- és emlékeztető app időzített értesítésekkel. Ugyanúgy épül, mint a Hír-Radar Mobil: GitHub Actions készíti az APK-t.

**Név (v5.6):** a telefonon (az ikon alatt és az app fejlécében) az app neve **Norbi-Információ**. A GitHub-tároló, a projektmappa, az APK kiadása és a telefonon az adatok mappája (`Norbi/Jegyzet`) a régi nevén marad, így a frissítés a meglévő appra telepszik, az adatok megmaradnak.

## Lapozás
Az oldalak között húzással lapozhatsz, **körbe** is: az első oldalon (Visszaszámláló) jobbra húzva az utolsó jön, az utolsón balra húzva az első. Ha a lapozás félúton megállna, az app magától a legközelebbi oldalra igazít.

## Beállítások (v3.7)
A ⚙️ ablak tetején hat gomb: ⏰ Általános (visszaszámláló, időzítés alapértékei, engedélyek), 🖥 Megjelenés, 📑 Oldalak, ⏳ Idővonal, 📁 Mappák, 🔒 Zár, mentés (zárolás, mentések, névjegy). Egyszerre egy rész látszik; az utoljára nyitott marad meg.

## 🍳 Receptek (v7.4)
Saját oldalfajta: a blokkok (Levesek, Húsételek…) alatt receptek. Az első 7.4-es indításkor magától létrejön, tíz blokkal; átnevezhető, törölhető (nem jön vissza). Új: ⚙️ → 📑 Oldalak → új oldal → 🍳 Receptek.
- **A recept megnyitása:** rövid koppintás a soron. **− / +**: más adagszám, a mennyiségek átszámolva (az eredeti megmarad; amit nem lehet biztosan átszámolni, ott ⚠ jelzi). A hozzávalók kipipálhatók, a pipák megmaradnak. Saját megjegyzés, 💬 Kérdezek, 🔗 az eredeti oldal, ✏ Szerkesztés.
- **🛒 Hozzávalók a bevásárló listára:** a kiválasztottak (a beállított adaggal) a bevásárló oldalra kerülnek „🍳 étel neve” bejegyzés alá, bevásárló listán rögtön a „Most venni” keretbe.
- **➕ Recept** (vagy a blokk alján 🍳): 
  - **Link(ek):** az app maga tölti le az oldalt. Ha az oldalon a recept rendezett adatként is benne van (JSON-LD, microdata), betűre pontosan, AI nélkül, ingyen veszi át. Ha nincs, az AI rendezi a szöveget, és az app minden számot visszakeres az oldal szövegében; amit nem talál, arra ⚠ figyelmeztet. Idegen nyelvű receptet az AI lefordít.
  - **PDF, kép, fotó:** az AI olvassa ki; a hosszú oldalt az app olvasható szeletekre vágja. A böngészőből (pl. FireShot) meg is osztható az appal: 🍳 Receptként beolvasom.
  - **Kézzel:** a szerkesztőben; a kettősponttal végződő sor alcím.
  - **🤖 Keresés:** az AI-k csak linkeket adnak (ismert receptoldalak, jó értékelés), mindegyiket az app nyitja meg; ami nem él vagy nincs rajta recept, kimarad. Választható, melyik AI keressen, és hány recept legyen.
- **Átnézés** importálás előtt: pipa, blokk, kép. Ha bezárod, a ➕ Recept gombnál folytatható. Háttérben is dolgozik.
- Zárolás, kedvencek, címkék, kereső (hozzávalóra is) ugyanúgy működik, mint a Lexikonban. Más oldalra áthelyezve a recept olvasható szöveggé alakul.
- A rendező AI: ⚙️ → 🤖 AI → „Receptek rendezése, fordítása”. Az adatok a sor jegyzetmezőjében vannak (JSON); a beolvasás kódja: `src/recept.js`, a PDF-szeletelés: `JgPlugin.pdfSlices`.

## Felső sor
- **🔍 Keresés:** feljön egy keresőmező; **3 karaktertől** gépelés közben jelennek meg a találatok minden oldalról (bejegyzés- és sorcímek, jegyzetek, linkek neve és címe). Az ékezet és a kis-/nagybetű nem számít („kartya” = „Kártya”). Minden találatnál látszik a típusa és hogy hol van; rákoppintva az app odaugrik, lenyitja a bejegyzést és felvillantja az elemet. PIN nélkül a zárt tartalomban és a zárt oldalakon nem keres (a zárt bejegyzés címében igen, mert az látszik).
- **⭐ Kedvencek (v5.6):** minden lexikon-szócikk és a történelmi idővonal minden elemének végén egy ☆ jel van; koppintásra sárga ★ lesz, és addig marad, amíg le nem veszed. Máshol (Tenni, Venni, Adataim…) hosszú nyomás → ⭐ Kedvenc; ott csak a megjelölt elemen látszik csillag. A felső ⭐ gomb az összes kedvencet mutatja oldalanként és blokkonként; egy elemre koppintva odaugrik. A Lexikonnál, az Angol oldalon és a történelmi idővonalon a gombok sorában lévő ⭐ csak az oldal kedvenceit hagyja a képernyőn (újra megnyomva minden visszajön). A lista magától a `Norbi/Jegyzet/Kedvencek.txt` fájlba is bekerül. A zárt oldalak és elemek kedvencei a fájlba nem kerülnek bele, mert az nincs titkosítva.
- **☀️ / 🌙 Nappali / éjszakai mód:** vált a világos és a sötét kinézet között (megjegyzi). Nappal minden szöveg fekete, a színek (oldalszín, véletlen színek) a kereteken és a gombokon sötétebb árnyalatban látszanak. A két háttérszín ⚙️ → 🖥 Megjelenés alatt hexa kóddal állítható; a kártyák és a betűk színe ehhez igazodik.
- **🔓 / 🔒** – lásd Zárolás; **⚙️** – Beállítások.
- **Keretek vastagsága:** ⚙️ → 🖥 Megjelenés: Vékony / Közepes (alap) / Vastag – minden keretre egyformán; a fejléc alatti színes vonal nem változik.

## Oldalak
- **⏰ Visszaszámláló** (mindig az első): a legközelebbi **5** időzített bejegyzés vagy sor (a szám a ⚙️ Beállításokban állítható), vegyesen, időrendben, bármelyik oldalról. Mindegyiknél látszik, melyik oldalról jött, és a bejegyzés színét kapja.
  - **Koppints a nagy visszaszámlálóra** a nézet váltásához: vegyes („5 nap 7 óra”) → másodperc (pörög) → perc → óra → nap → vegyes. Az app megjegyzi a választást.
  - Színek: 🔴 **piros**, ha kevés az idő (alapból 24 óránál kevesebb, állítható) · ⚪ **szürke**, ha lejárt · 🟢 **zöld**, ha kész.
  - Ez az oldal csak tájékoztat (v6.7): rövid érintésre nem történik semmi; hosszú nyomásra két gomb jön: ✅ **Feladat kész** és 📍 **Ugrás az eredeti helyére** (szerkeszteni ott lehet).
- **✅ Tenni, 🛒 Venni, 🗂 Adataim, 🎂 Szülinap** – induláskor ezek vannak. ⚙️ → 📑 Oldalak: új oldal, átnevezés (ikon + név), szín, sorrend (▲▼), törlés.
  - Színválasztáskor a **🎲 Véletlen, még nem használt szín** gomb olyan színt ad, amelyet egyik másik oldal sem használ (többször megnyomva mindig másikat). A palettán ✕ jelöli a más oldalak által már használt színeket.
- Az oldalak között **jobbra-balra húzással**, vagy a **felül középen lévő gombbal** lehet váltani (ezen látszik az oldal neve): rányomva lenyílik az összes oldal, soronként hárommal. A gombok magassága ⚙️ → 🖥 Megjelenés alatt állítható.
- Az **⏰ oldalon a vissza gomb** megkérdezi, hogy kilépsz-e.

### Az oldal felső sora (a színes vonal fölött)
Görgetéskor is fent marad.
- **⬆** – az oldal tetejére ugrik (csak akkor látszik, ha már legörgettél).
- **🎨 Oldal / 🎲 Véletlen** – milyen színt kapjanak az oldal elemei:
  - **🎨 Oldal** (alap): minden elem az oldal színét kapja.
  - **🎲 Véletlen**: minden elem saját színt kap, amikor létrejön (átkapcsoláskor a meglévők is). A színek élénkek és jól olvashatók (sötét, fakó nincs), egy oldalon belül nincs két egyforma, és utána megmaradnak.
  - A bejegyzés alatti elemek a bejegyzés színét kapják.
- **↕ Rendezés: KI/BE** – lásd lent.
- Az oldal színét kapja minden kezelőelem is: a vonal, az „Új bejegyzés…” mező és a gombok. Egy bejegyzésen belül az „Új sor…” mező és gombjai a bejegyzés színét kapják.

## Elemek
Az oldalon közvetlenül, a vonal alatt **bármilyen sorrendben** állhatnak:
- 📄 **Bejegyzés** – cím, ✓ pipa, ⏰ időzítés; alá további elemek tehetők (ez az **almenü**, pl. Adataim → Okmányok, Bankkártyák, Szoftverek).
- 📝 **Jegyzet** – szövegdoboz (a listában legfeljebb 10 sor látszik, rányomva a teljes szöveg szerkeszthető).
- 🔗 **Link** – rányomva a böngészőben nyílik; adhatsz neki rövid nevet.
- 🖼 **Kép** – rányomva teljes képernyő: ujjal húzva lapozhatsz (a kép követi az ujjad), bezárni a jobb felső **✕** gombbal (vagy a vissza gombbal) lehet. A mögötte lévő gombokra nem hat semmilyen érintés.

Egy **bejegyzés alatt** ugyanezek lehetnek, szintén bármilyen sorrendben: ▫️ **sor** (kipipálható, időzíthető), 📝 jegyzet, 🔗 link, 🖼 kép. Egy almenü-szint van: sor alá, illetve bejegyzés alatti bejegyzés alá már nem tehető semmi.

**Pipa és időzítés** csak a bejegyzésen és a soron van.

### Képek a listában
- **Egyetlen kép** (pl. link után, jegyzet után): teljes szélességben, egymás alatt.
- **Kettő vagy több egymás utáni kép:** egy sávba kerül, amit **jobbra-balra lapozhatsz**. Minden kép pontosan olyan széles, mint a bejegyzések; hogy van még, azt a sarokban lévő számláló mutatja (pl. „2 / 7”). A sávon a húzás csak a képeket lapozza, oldalt nem vált.
- A képek mindig a teljes szélességet kitöltik, a magasságuk a saját arányukból adódik (semmi nem vágódik le); a lapozható sáv magassága az éppen látható képhez igazodik.
- 📷 Kamera vagy 🖼 Galéria (több kép egyszerre is); kicsinyítve (max. 2048 px) a `Norbi/Jegyzet/Kepek` mappába kerülnek.

### Új elem felvétele
- **Az oldal tetején:** „Új bejegyzés…” mező, mellette 📄 📝 🔗 🖼.
  - 📄: a beírt szövegből bejegyzés lesz. A mező többsoros: az **Enter új sort kezd**, a mező a szöveggel együtt nő.
  - 📝: a beírt szövegből jegyzet lesz; üres mezőnél megnyílik a jegyzetszerkesztő.
  - 🔗: ha linket írtál vagy illesztettél be, abból link lesz; különben megnyílik a link-ablak (a beírt szöveg lesz a neve).
  - 🖼: 📷 Kamera vagy 🖼 Galéria.
  - Az új elem a **meglévők után**, a lista végére kerül (az app odagörget, és egy pillanatra kiemeli).
- **Egy bejegyzésen belül** (lenyitva, alul): „Új sor…” mező, mellette ＋ (sor) 📝 🔗 🖼 – ugyanígy, a bejegyzés végére.
- **Hozzáadás (v5.0):** mindig az oldal tetején lévő mezővel és gombjaival. Görgetéskor ez a rész fent marad (idővonalon az Eleje / Vége / Ugrás / 🤖 / 🔍 sorral együtt), a bejegyzések alá gördülnek. A jobb alsó kerek ＋ gomb megszűnt. Fektetett telefonnál, ahol kevés a hely, a felső rész is elgördül.
- **Pontosan egy elem alá:** hosszú nyomás az elemen → ⤵️ **Beszúrás alá**.

### Koppintás és hosszú nyomás
- **A nyitott blokk feje fent marad (v5.5):** ha egy lenyitott bejegyzés hosszú, görgetéskor a neve megáll a felső rész alatt, és a sorai alágördülnek. Így bárhonnan egy koppintással becsukható; becsukás után a blokk ott marad a szemed előtt. Rendezés közben nem marad fent.
- **Rövid koppintás:**
  - 📄 bejegyzés: lenyitja / visszacsukja az alatta lévőket. Mellette látszik, mi van benne, pl. „3 sor · 📝 · 🔗2 · 🖼5 ▸” (a cím mellett jobbra; ha nem fér ki, alatta).
  - ▫️ sor: nem történik semmi (v6.7), a menü csak hosszú nyomásra jön. (Lexikonban a „Csak a szavak” nézetben a magyarázat nyílik le.)
  - 📝 jegyzet: olvasó nézet, billentyűzet nélkül (v6.7); alul 📋 Másolás és ✏ Szerkesztés (bezáráskor ment; ha üresen hagyod, a jegyzet törlődik).
  - 🔗 link: böngésző.
  - 🖼 kép: teljes képernyő.
- **Hosszú nyomás** bármelyik elemen (alapból 2 mp, ⚙️ → 🖥 Megjelenés): közben egy csík tölti ki az alját, utána feljön a **menü**:
  - felül a szöveg első **két sora**, alatta egy széles zöld **‹ Vissza** gomb (v6.7; görgetéskor is fent marad, a többi ablakban is ilyen; ahol ment, ott „‹ Mentés és vissza” a felirata),
  - ✅ **Feladat kész** – alapból csak a feladatos oldalakon (Tenni, Venni) és az időzített elemeknél; ha már kész: ↩ **Mégsem kész**. Ismétlődőnél alatta a következő időpont,
  - ✏ **Szerkesztés engedélyezése** – minden oldalon zárva van a szerkesztés (v6.7), hogy a zsebben se módosuljon semmi. Engedélyezés után látszik a teljes szöveg, átírható, és megjelenik a 🗑 **Törlés** (idővonalnál a 📅 Dátum, linknél, jegyzetnél a szerkesztése is). A menü bezárásakor ment, és magától visszazár. A fájlok, mappák és edzésgyakorlatok átnevezése és törlése ugyanígy,
  - ⏰ **Időzítés** (bejegyzés, sor),
  - 📖 **Olvasás**, 🌐 **Megnyitás**, 🔍 **Teljes képernyő** (jegyzet, link, kép),
  - ➕ **Hozzáadás a bejegyzésbe** (sor, jegyzet, link, kép a végére),
  - ⤵️ **Beszúrás alá** (új elem közvetlenül ez alá),
  - ⇄ **Áthelyezés**, 🔒 **Zárolás** (az oldalon közvetlenül lévő elemeknél),
  - legalul, hogy hol van (oldal › bejegyzés).
- **A menü gombjai oldalanként (v6.7):** ⚙️ → 📑 Oldalak → ✏ az oldalnál → **☰ A hosszú nyomás menüjének gombjai**. Minden gomb ki- és bekapcsolható, a sorrend a ▲▼ gombokkal állítható; ↺ Alaphelyzet visszaállítja. A Szerkesztés nem kapcsolható ki, a Feladat kész pedig az időzített elemeknél akkor is látszik, ha ki van kapcsolva.
- **↕ Rendezés: BE:** nincs gomb az elemeken. Bármelyik elemet **0,2 másodpercig nyomva** megfogod (kiemelkedik, a telefon röviden rezzen), és **fel-le húzhatod**; ahol elengeded, oda kerül. A képernyő szélén magától görget. Ha 0,2 mp-en belül elmozdul az ujjad, az sima görgetés. A bejegyzés a tartalmával együtt mozog; egy lenyitott bejegyzésen belül az elemek ugyanígy rendezhetők. Rendezés közben nincs hosszú nyomás menü; koppintásra a bejegyzés lenyílik. Másik helyre tenni: hosszú nyomás → ⇄ Áthelyezés (rendezés kikapcsolva).

## 📁 Mappás oldalak (v2.9)
Egy oldal jegyzetek helyett **mappa** is lehet (pl. Videók, Fotók, Office). Beállítás: ⚙️ → 📑 Oldalak → ➕ Új oldal → **Az oldal típusa: 📁 Mappa**. (Üres jegyzetoldal is átállítható mappára.)
- A telefonon a `Norbi/Jegyzet/<oldal neve>` mappa tartozik hozzá (ha már van ilyen, azt használja). Az oldal átnevezésekor a mappa is átnevez; törléskor megkérdezi, hogy a mappa a fájlokkal együtt törlődjön-e. A `Kepek`, `Mentes`, `Hangok` név foglalt.
- **Almappák két szintig:** oldal → almappák (pl. Fontos, Kell, Egyéb) egymás alatt, koppintásra lenyílnak → azokon belül még egy szint almappa. Mélyebbre nem.
- Felül: **📁 Új mappa** és **＋ Fájl hozzáadása** (a telefon fájlválasztója, több fájl is). Fájlt a telefon **Megosztás** menüjéből is küldhetsz (az ablakban kiválasztod a mappát). A fájlkezelővel bemásolt fájlokat és létrehozott mappákat az app magától felveszi.
- Minden mappa saját eszközsora: **☰ Lista / ▦ Bélyegkép** nézet és **Név / Méret / Egyéni** rendezés – mappánként külön megjegyzi. Képeknél és videóknál bélyegkép, a többinél típusikon (📕 PDF, 📘 Word, 📗 Excel…). A listában név, méret, dátum és a címkék látszanak.
- **Egyéni sorrend:** ↕ Rendezés: BE, majd nyomd meg és húzd a fájlt vagy mappát. Az új sorrend abban a mappában „Egyéni” rendezésként marad meg.
- **Koppintás:** kép → a belső teljes képernyős nézegető (a mappa képei között lapozható); minden más fájl → a telefon megfelelő appja (videólejátszó, Word, Excel, PDF-olvasó…).
- **Hosszú nyomás fájlon:** ↗ Megnyitás (képnél másik appal), 🏷 Címkék, ✏ Átnevezés, ⇄ Áthelyezés (másik mappába, akár másik mappás oldalra), 🗑 Törlés (a telefonról is).
- **Hosszú nyomás mappán:** 📁 Új almappa, ＋ Fájl hozzáadása ide, ✏ Átnevezés, 🗑 Törlés (a tartalmával együtt).
- **Címkék:** a fájlok neve és címkéi az adatbázisba kerülnek. Egy fájlnak több címkéje lehet; a meglévők közül választasz, vagy újat írsz. A 🔍 keresés a fájlnevekben és a címkékben is keres.
- A címkék és az egyéni sorrend az appon belüli átnevezésnél és áthelyezésnél megmaradnak (a fájlkezelővel átnevezett fájl újként jelenik meg).
- **Kivett fájlok (v3.0):** ha a fájlkezelővel kiveszel egy fájlt (pl. helyhiány miatt PC-re mented), az app nem felejti el: halványan, 📴 jellel a listában marad a nevével, címkéivel és bélyegképével („nincs a telefonon”). Ha később ugyanezzel a névvel visszamásolod – akár másik mappába –, magától újra élő lesz a címkéivel együtt. Koppintásra csak jelzi, hogy nincs a telefonon; hosszú nyomásra: 🏷 Címkék, ✏ Átnevezés (csak a bejegyzés), ⇄ Áthelyezés (másik mappa listájába), 🗑 Elfelejtés. Ha egy egész almappa tűnik el, a fájljai kivettként a felette lévő mappába kerülnek.
- **Rendezés iránya (v3.2):** az aktív Név / Méret gombra újra koppintva megfordul a sorrend. A felirat a mostani állapotot mutatja: **Név A→Z / Z→A**, **Méret ↓** (a legnagyobb felül) / **Méret ↑** (a legkisebb felül). Mappánként megjegyzi.
- **Bélyegképek egy sorban (v3.8):** a mappa gombsorában ☰ (lista) | 1 | 2 | 3 – egy koppintással állítható, mappánként megjegyzi. Az alapérték: ⚙️ → 📁 Mappák (alapból 2). A bélyegképeket méretenként csak egyszer készíti el.
- **Hosszú fájlnevek (v3.2):** ⚙️ → Megjelenés → „Fájlnév sorai” (lista és bélyegkép külön, 1–5, − / ＋). A hosszabb név levágódik, alatta **▾ több** – koppintásra lenyílik a teljes név (▴ kevesebb: vissza). A „több” nem nyitja meg a fájlt.
- **🏷 Címkék gomb (v3.2)** a mappás oldal tetején: megnyitja a címkesort (minden címke a darabszámmal). Egy vagy több címkére koppintva csak azok a fájlok látszanak (az összes almappából, a kivettek is), amelyeken mindegyik kiválasztott címke rajta van; **✕ Szűrés ki**: vissza a mappákhoz.
- **Egyszavas címkék:** szóközzel vagy vesszővel elválasztva több címke lesz belőle (pl. „tenger, nyár” → #tenger #nyár); a kis- és nagybetű nem számít.
- **Címkék a fájlok alatt:** listában a méret és a dátum mellett (legfeljebb 3, a többi „+N”), bélyegképnél egy kis sorban – a sor nem lesz tőle magasabb. Kikapcsolható (⚙️ → Megjelenés). A címkék betűszíne és háttérszíne a nappali és az éjszakai módhoz külön állítható hexa kóddal (a háttér üresen: nincs háttér), a betűméret − / ＋ gombokkal.
- Az appon belüli **🗑 Törlés végleges**: a fájl és minden adata (név, címkék, bélyegkép) törlődik.

## 🛒 Bevásárló lista (v3.8)
Jegyzetoldalon bekapcsolható: ⚙️ → 📑 Oldalak → ✏ → **🛒 Bevásárló lista**. Ilyenkor minden alsor végén egy ☐ jelölő van.
- Bejelölve a sor felkerül az oldal tetején lévő **🛒 Most venni (N)** keretbe (a bejelölés sorrendjében), a saját helyéről addig eltűnik.
- A boltban a ☑-ra koppintva a sor visszamegy a helyére; alul pár másodpercig **↩ Visszavonás**. Ha minden megvan, a keret eltűnik.
- A jelölés megmarad az app bezárása után is.
- **↕ Rendezés: BE** mellett a „Most venni” keret sorai is húzással átrendezhetők (pl. fontossági sorrendbe).

## 🏋 Edzés (v3.8)
Új oldaltípus: ⚙️ → 📑 Oldalak → ➕ Új oldal → **🏋 Edzés**.
- Felül „Új gyakorlat…” mező + ➕. A gyakorlatok kártyáin az utolsó edzés összesítése látszik; felül a mai összesítés.
- A gyakorlatra koppintva a **rögzítő**: 📅 nap (alapból a mai), **Sorozat** − / ＋, **Ismétlés** − / ＋, **Súly (kg)** −10 | −5 | −1 | ＋1 | ＋5 | ＋10 (0 = súly nélkül), **Két kézi (×2)** – ilyenkor a súly kezenként értendő, a statisztikában duplán számít. **✔ Hozzáadás** a beállított számú sorozatot egyszerre veszi fel. Az utolsó beállítást gyakorlatonként megjegyzi.
- Alatta a nap sorozatai (🗑 törlés, visszavonható), a gyakorlat statisztikája (hét / hónap / év / összes, rekord) és az előzmények naponként (koppintásra az a nap nyílik meg).
- **📊 Statisztika** (a fejlécben): időszak (Hét / Hónap / Év / Összes), összesen sorozat, ismétlés, megmozgatott súly (ismétlés × súly × szorzó), edzésnapok; gyakorlatonként rekorddal; az utolsó 12 hónap oszlopai (kg / ismétlés / sorozat).
- Hosszú nyomás egy gyakorlaton: átnevezés, feljebb / lejjebb, törlés (az összes sorozatával).
- **Színek (v4.0):** a fejlécben, mint a többi oldalon: **🎨 Oldal** (minden gyakorlat az oldal színét kapja) vagy **🎲 Véletlen** (mindegyik saját, maradandó színt).

## ⏳ Idővonal (v3.0)
Harmadik oldaltípus: ⚙️ → 📑 Oldalak → ➕ Új oldal → **Az oldal típusa: ⏳ Idővonal** (pl. Történelem, Napló). Üres oldal is átállítható.
- Minden esemény elején **dátum**, mellette a neve; alá (➕ Hozzáadás a bejegyzésbe) jegyzetben bővebb leírás, link, kép tehető, ugyanúgy, mint a jegyzetoldalon.
- **Dátumállító:** az évszám minden számjegye külön ▲▼ (körbeforog: 9 után 0, 0 előtt 9), a hónap és a nap ▲▼, mindkettő elhagyható („–” – pl. csak „1241”). A nap csak a hónap hosszáig megy (szökőévvel). **i. sz. / i. e.** váltó. Gombok: 📅 Ma, Csak év, Mégse; bezárás: ‹ Mentés és vissza, ugrásnál ‹ Ugrás ide. Új esemény mindig a mai dátummal indul.
- **Kezdete / Vége (v4.0):** a dátumállító tetején **▶ Kezdete | ⏹ Vége** kapcsoló. A „Vége” állásban ugyanígy állítható a záró dátum (pl. egy életrajznál a halál, egy háború vége; saját i. sz. / i. e., Csak év); **✕ Nincs vége** törli. Nem kötelező. Ha a vége a kezdet elé esne, szól és nem menti. Az esemény a kezdő dátumánál áll; a dátum helyén a tartomány („1879.03.14. – 1955.04.18.”), a Részletes nézetben mellette az **eltelt idő** (⏳ 76 év 1 hónap; egy évnél rövidebbnél hónap és nap). A gyorsbevitel vége dátuma csak a következő egy eseményre szól.
- Felül: a 📅 dátumgomb (az új esemény dátuma), a név, ➕.
- **Automatikus időrend**; a sorrendgomb a mostani állapotot mutatja: **↑ Régi felül** vagy **↓ Régi alul** (koppintásra megfordul, oldalanként). Régi felül esetén az oldal megnyitáskor a legaljára, a legfrissebbekhez gördül. **⤒ Eleje / ⤓ Vége**, **📅 Ugrás dátumra** (▲▼-val, billentyűzet nélkül).
- **A csík alapból a jobb oldalon van** (hüvelykujjal elérhető; ⚙️ → Megjelenés → Idővonal: Bal / Jobb). A rajta lévő nagyobb pötty mutatja, hol jársz.
- **A csík húzható:** végighúzva az ujjad gyorsan görget, buborékban mutatja, hol jársz, és megjelennek az évszázad- (évtized-) jelek. A skála egyenletes (az események egyenletesen oszlanak el rajta).
- **Nézetek (v3.3)** – a fejlécben a **👁 Nézet** gomb, vagy **két ujjal** (széthúzás = részletesebb, összecsípés = áttekintőbb):
  - ▤ **Részletes:** dátum + téglalap, mint a jegyzetoldalon;
  - ≡ **Tömör:** soronként dátum (a nap rövidítésével) és név – koppintásra az esemény helyben kinyílik, újra koppintva becsukódik (v4.4; a nézet nem vált, és újraindítás után is az utoljára választott marad);
  - 🗓 **Hetek**, 📆 **Hónapok**, 📅 **Évek:** egy-egy keret egy hét / hónap / év (pl. „2026. 51. hét · dec. 14–20.”, „2026. december · 12 esemény”); a kereten belül tömör sorok, **a kereten belül görgethetők** (a keret aljára vagy tetejére érve a következő húzás már az oldalt görgeti; kinyitott vagy rövid keretben az egész oldal görög). A keret fejlécére koppintva teljes magasságra nyílik, újra koppintva visszacsukódik. A keret magassága (hány sor látszik) a 👁 Nézet ablakban − / ＋ – az utolsó beállítás marad.
- **A napok neve:** teljes dátumnál a hét napja is látszik: H, K, Sze, Cs, P, Szo, V (pl. „2026.12.14. H”).
- **Üres napok** (a fejlécben, a 👁 Nézet gomb mellett: ☐ / ☑ Üres napok – oldalanként; a Tömör, Hetek, Hónapok nézetben; bekapcsolva a heti és havi keretek maguktól teljesen kinyílnak): a bejegyzés nélküli napok is megjelennek halványan, csak dátummal. A heti keretben a hét mind a 7 napja, a havi keretben a hónap minden napja látszik (a jövőbeli napok nélkül); 14 napnál hosszabb szünet egy sorban („⋯ 143 nap bejegyzés nélkül”), koppintásra kinyílik.
- **Évszám elöl (v4.5):** a Részletes nézetben az AI-val vagy könyvből felvett, illetve kezdet–vég dátumú elemek első sorában csak a kezdő év áll; a pontos dátumok és az eltelt idő kinyitva látszanak. A saját, egydátumos bejegyzéseknél továbbra is a teljes dátum látszik.
- **Jelölések ki / be (v4.5):** 👁 Nézet → ☑ Jelölések, idővonalanként. Kikapcsolva nincs színes oldalcsík és 🎨 Jelölés menüpont; a beállított jelölések megmaradnak. Az AI-val töltött idővonalakon a frissítés kikapcsolja.
- **Dátum és név (v4.2):** a Részletes nézetben a dátum és az eltelt idő a kereten belül, a név fölött van; a jobb szélén a ▸ jelzi, ha van alatta tartalom (v4.4: az „1 sor · 📝” sor helyett). A Tömör nézetben és a keretekben, ha vége dátum is van, felül a két dátum, alatta teljes szélességben a név. A dátum színe alapból fehér (nappali módban fekete); a dátum és a név színe külön állítható: ⚙️ → ⏳ Idővonal.
- **🔍 Szűrő (v4.3):** a gombsorban a 🔍: név, esemény vagy év részletére szűr (ékezet nélkül is), minden nézetben, gépelés közben; a csík is csak a találatokat mutatja. Kikapcsolás: ✕.
- **Sortörés (v4.0):** ha egy naphoz sortöréssel több eseményt írsz, a Tömör, Hetek, Hónapok, Évek nézetben a fejléc **☐ / ☑ Sortörés** gombja (oldalanként) dönti el, hogyan látszik: kikapcsolva egy sorban, „ · ”-tal elválasztva, és a sor végén egy kis szám mutatja, hány esemény van aznap; bekapcsolva egymás alatt. (A Részletes nézetben mindig minden látszik.)
- **Kiegészítés gépelés közben:** az „Új esemény…” mezőben 2 betűtől a mező alatt legfeljebb 5 javaslat jelenik meg az oldal korábbi bejegyzéseiből (a legutóbbiak elöl, ékezet nélkül is talál). Koppintásra a mezőbe kerül, a vége átírható.
- **Hosszú nyomás:** 📅 Dátum, 🎨 Jelölés (🟢 kellemes, 🟠 semleges, 🔴 szomorú, ⚪ nincs), ➕ Hozzáadás, ⇄ Áthelyezés, 🔒 Zárolás, 🗑 Törlés. A jelölés színe a csíkon lévő pöttyön és a kereten látszik; a három szín a ⚙️ → Megjelenés alatt hexa kóddal átírható. A dátumra koppintva is módosítható.
- A 🔍 keresés a dátumot is mutatja. Jegyzetoldalról áthelyezett bejegyzés a mai dátumot kapja. A zárolás (elemenként vagy az egész oldal) itt is működik.

## 🇬🇧 Angol szavak (v5.8)
Külön oldaltípus: ⚙️ → 📑 Oldalak → ➕ Új oldal → **🇬🇧 Angol szavak**. A 2650 leggyakoribb angol szó sorrendje a programban van; az adatbázisba csak a már megíratott szavak kerülnek.
- **Szavak blokk:** az összes szó egyetlen blokkban van, sorszámozva. Mellé bármilyen más bejegyzést felvehetsz (pl. Mondatok). A v5.7 százas blokkjait az app az első megnyitáskor magától összevonja. A blokk átnevezhető.
- **Sorszám:** a fontossági (gyakorisági) hely, 1–2650. A listán nem szereplő, saját szavak 2651-től kapnak sorszámot, a felvétel sorrendjében.
- **🔢 Fontosság / 🔤 ABC:** a két sorrend között vált. ABC-ben is a fontossági sorszám látszik a szó előtt.
- **🤖 Új szavak:** 20, 40 vagy 100 szó egyszerre, mindig onnan, ahol abbamaradt; vagy saját szavak beírva. Egyetlen AI írja (alapból a Sonnet, átállítható), az ár indítás előtt látszik. Ha valami közben megszakad, a kész szavak megmaradnak. Ha egy szót nem kérsz, az indítás előtti listában koppints rá.
- **Egy szó:** alapból csak a szó látszik, koppintásra nyílik: [kiejtés] jelentés, alatta az angol példamondat és a fordítása. A szó a mondatban is a saját színével van kiemelve (ragozott alakban is). A szín: ⚙️ → 🖥 Megjelenés → 🇬🇧 Angol szavak.
- **➕ Új példamondatok:** a lenyitott szó alján (vagy a menüjében); az AI két új mondatot ír a meglévők alá. Többször is kérhető.
- A kiejtés magyar betűkkel van; a „th” a zöngétlen, a „dh” a zöngés angol th hang; a ' jel a hangsúlyos szótag előtt áll, ha az nem az első.
- A 🔍 kereső itt a szóban és a jelentésében keres; a példamondatokban csak a „☐ A szócikkek szövegében is” bekapcsolásával.

## 💬 Kérdezek az AI-tól (v5.8)
Hosszú nyomás egy angol szón, egy lexikon-szócikken vagy a történelmi idővonal egy elemén → **💬 Kérdezek az AI-tól** (az angol szavaknál a lenyitott szó alján is ott a gomb). Az appon belül nyílik egy beszélgetés: vannak kész kérdések, és bármit beírhatsz; a további kérdéseknél emlékszik az előzőekre. Csak az adott szócikk szövege és a kérdéseid mennek ki, zárt elemről nem lehet kérdezni. A beszélgetés az app bezárásáig marad meg. Az ára minden válasz alatt látszik.

**⚡ Gyors vagy 🎯 Pontos (v7.2):** a kérdés mezője fölött választható, az app megjegyzi az utolsót.
- **⚡ Gyors:** egy AI válaszol (alapból a Sonnet, alul átállítható), pár másodperc, olcsó, webes keresés nélkül.
- **🎯 Pontos:** ugyanazok az AI-k és ugyanaz az összesítő dolgozik, mint az AI-feltöltésnél, webes ellenőrzéssel (ha a 🤖 ablakban be van kapcsolva). Lassabb és drágább; néhány kérdés után az átlagára is látszik. Ha az AI-k lényegesen eltértek, a válasz alatt ⚠ jelzi, miben. A háttérben is fut, és az ablak bezárása után is elkészül; a 💬 Kérdezek gombbal nézhető meg.

**💾 Mentés (v7.1):** minden válasz alatt ott a gomb. A mentett kérdések egy helyre, a Lexikon **💬 Kérdéseim** blokkjába kerülnek (az első mentéskor jön létre a lap tetején; átnevezhető és áthelyezhető), a legújabb felül. Lenyitva a válasz, a szócikk neve, az AI és a dátum látszik; **📍 A szócikkhez** gombbal vissza lehet ugrani. A 🔍 kereső ezekben is keres; a szócikkek számába nem számítanak bele.

Ugyanezek egyetlen szövegfájlban is megvannak: `Norbi/Jegyzet/Kerdeseim.txt`, minden mentéskor frissül (megnyitás: a blokk nevén hosszú nyomás → 📄 Az összes kérdés egy fájlban). Ha a blokkot zárolod, a fájl nem frissül tovább; a korábbi fájlt ilyenkor magadnak kell törölnöd.

## 🤖 AI-feltöltés (v4.1)
Lexikon-címszavak és idővonal-bejegyzések (életrajzok, történelmi események) három AI-val: **Claude, GPT, Gemini** dolgozik, az **összesítő (alapból Claude Opus, magas effort; v4.9-től GPT vagy Gemini is lehet)** összefésüli és ellenőrzi.
- **Mentett külön kérések (v6.1):** a 📝 Saját szólista ablakban a külön kérések is listában maradnak meg (☑ ✏ 🗑 ➕), blokkonként külön; a blokk neve fölöttük látszik. A bepipáltakat veszi figyelembe. A **Más blokkok kérései ▾** alatt a többi blokké is ott van, az **➕ Ide is** gombbal átvehető. A korábbi futások külön kérései a frissítéskor maguktól a saját blokkjuk listájára kerülnek.
- **Költség részletezve (v6.1):** az átnézésnél a **💰 Mire ment el a pénz?** lépésenként mutatja az összeget, a modellt és a webes keresések számát.
- **Nincs kétszer ugyanaz (v6.6):** ha az AI maga választja a szavakat, a Lexikon másik blokkjában már meglévőket (pl. az „atom” a Fizikában) meg sem íratja, más javaslat kerül a helyükre. A saját szólistánál továbbra is te döntöd el („Ide is kérem”).
- **Példamondatok kiejtéssel (v6.5):** az angol szavaknál a szó alatt vonal, utána minden példa külön hármas: angol mondat, [kiejtés magyar betűkkel], magyar fordítás. Az új szavaknál magától jön; a régiekhez: 🤖 Új szavak → **🗣 Kiejtés pótlása**, vagy egy szónál a kinyitott szó alatti **🗣 Kiejtés** gomb.
- **Színek finomhangolása (v6.5):** minden színkód mellett a **🎚** gomb: világosság, telítettség, árnyalat, piros, zöld, kék számokkal és −/＋ gombokkal (csúszka és színkerék nincs), az eredeti és az új szín egymás mellett.
- **Rendezés jelzése (v6.5):** ha a ↕ Rendezés be van kapcsolva, és hosszan nyomsz egy elemet húzás nélkül, az app szól, és egy gombbal kikapcsolható. Ablak bezárása után egy pillanatig nem fogad el koppintást, így a dupla koppintás nem nyomja meg az alatta lévő gombot.
- **Dátum és hét (v6.4):** a fejlécben az app neve alatt a mai dátum, a nap neve és a hét száma látszik; éjfélkor magától átvált.
- **Képletöltés (v6.4):** importáláskor előbb a szövegek kerülnek be, utána jönnek a képek („Kép 5/14”). Egy képre legfeljebb 15 másodpercet vár; a **Kihagyom** gombbal bármikor befejezhető, a kimaradtak később pótolhatók.
- **Kétszer javasolt kategória (v6.4):** ha az AI ugyanazt a szót két főcsoport alá is javasolja, az elfogadott helyre a másik javaslat szócikkei is átkerülnek.
- **Hol keressen (v6.3):** a 🔍 Keresés mezője alatt bepipálható, hogy a Lexikon melyik blokkjában (vagy melyik másik oldalon) keressen; ha egyik sincs bepipálva, mindenhol. Pl. csak a Földrajzban a „folyó” szóra az idegen szavak nem jönnek elő. Kiválasztott helyen már 2 betűtől keres. A 🏷 Címkék ablakban ugyanígy választható blokk.
- **Kategória és címke keresése (v6.2):** 🏷 Címkék → a felső mezőbe beírod, pl. „folyó” vagy „városok” (ragozva is jó): a kategóriák és a címkék közül is csak az illők maradnak, a **Mutat** gomb (vagy a billentyűzet kereső gombja) rögtön kilistázza az összes ilyen szócikket.
- **Képek a lexikonban (v6.1):** ha a szócikkhez van szabadon használható kép a Wikipédián, az átnézésnél megjelenik (a jobb szélen pipálható), és importáláskor a szöveg alá kerül, a forrásával. A meglévőkhöz: hosszú nyomás a blokk nevén → **🖼 Képek a szócikkekhez**, egyetlen szónál → **🖼 Kép keresése a Wikipédián** (ugyanitt törölhető is). Koppintásra teljes képernyőn nyílik. Ingyenes, nem az AI keresi.
- **Hosszú kérések (v6.0):** a 🤖 ablak listájában a hosszabb kérés szövege a doboz teljes szélességét kitölti, a ☑ ✏ 🗑 gombok fölötte vannak; alapból csak az első 4 sor látszik, a **Teljes szöveg ▾** gomb nyitja ki.
- **Beállítás:** ⚙️ → **🤖 AI** fül: a három API-kulcs (csak ezen a telefonon tárolódik, nem kerül az adatbázisba és a mentésekbe – az AI-Aréna beállításaiból kimásolható), a modellek **legördülő listából** (v4.2: szolgáltatónként 5–6, általános feladatra való, különböző erősségű modell, árral; „✏ Más modell…” = név beírása; alapból Claude Sonnet 5.5, GPT-6.1 Sol, Gemini 3.1 Pro; összesítő: Claude Opus 5.6), az összesítő effortja (Közepes / Magas / Nagyon magas), a havi költség (becslés).
- **Hol:** a kinyitott bejegyzés alján az „Új sor…” sorban a **🤖** (vagy a bejegyzés hosszú nyomásos menüjében: 🤖 AI-feltöltés ide); idővonalon a gombsorban a **🤖**. Mindig oda tölt, ahonnan indítottad.
- **A kérés ablak:** **a kérések listája (v4.2)** – célhelyenként megmaradnak, ☑ / ☐ pipával ki-be kapcsolhatók, ✏ átírás, 🗑 törlés, új kérés: ➕ Felvétel a listára. Ami be van pipálva, azt mind elkészíti egymás után, és a végén egyben nézed át. Darabszám **kérésenként** (alapból 15, − / ＋), melyik AI dolgozzon és milyen modellel, a leírás hossza (Rövid / Közepes / Hosszú), **🌐 Webes ellenőrzés** (alapból be: bizonytalan adatnál az AI-k a weben utánanéznek).
- **A futás (egy gombnyomás, lépésenként látszik):** 1. mindhárom AI javasol címszavakat, az összesítő kiválasztja a kért darabszámot (a már meglévőket kihagyja); 2. mindhárom megírja **ugyanarra a listára** a szócikkeket; 3. az összesítő címszavanként **egyetlen, teljes változatot** ír (minden hasznos részlet bekerül, amit bármelyik AI leírt), az eltérő adatoknál dönt, és ⚠-tel jelzi, miben tértek el. (v7.0-tól a háttérben is fut, lásd lent.)
- **Átnézés:** a ⚠-es elemek elöl, koppintásra a részletek és az eltérések; pipával választod ki, mi kerüljön be; **📥 Importálás (N db)**. Import előtt magától készül egy **mentés** (⚙️ → ↩ Visszaállítás, ha valami nem tetszik).
- **Mi hova kerül:** lexikonnál egy sor: „**címszó** – magyarázat” (a címszó vastagon), a bejegyzés sorai **ábécérendben** (magyar ábécé). Idővonalon: „Albert Einstein – fizikus” kezdő és vége dátummal, alatta az **1–3 mondatos összefoglaló** (sor) és a **részletes leírás** (📝 jegyzet).
- **Háttérben fut (v7.0):** amíg az AI-k dolgoznak, átválthatsz más appra, vagy lezárhatod a telefont. Az értesítési sávban látszik, hol tart; ha kész vagy megállt, szól. Az ablak **‹ Háttérbe** gombjával az appot is használhatod közben: alul egy kis gomb mutatja az állást, arra koppintva visszajön az ablak (vagy az átnézés). Egyszerre egy feltöltés futhat. Ugyanígy a háttérben fut a könyvoldal beolvasása, a besorolás, az angol szavak és a képek letöltése is.
  - **A háttérben is végig dolgozik (v7.3):** az Android webes része a nem látszó oldalt kb. 1 perc után lefagyasztja, ezért az AI-munka csak az appba visszatérve haladt tovább. Amíg AI-munka fut, az app most láthatónak jelzi magát (`android-extra/AiWebView.java`, az elrendezést a `scripts/patch_android.py` cseréli ki); a munka végén visszaáll a rendes működés. Az app méri is: az átnézésnél és a ⚙️ → 🤖 AI → 🔋 Háttérben futás alatt látszik, hogy végig dolgozott-e, vagy a telefon elaltatta, és mennyi időre.
  - Egyszer engedélyezni kell: 🤖 ablak teteje → **🔋 Engedélyezés** (vagy ⚙️ → 🤖 AI → 🔋 Háttérben futás); ha megvan, zöld **✔ Háttérfutás engedélyezve** felirat látszik a helyén (v7.1). Honor telefonon az alkalmazásindítás beállításnál is kézi kezelés kell, a háttérben futás engedélyezésével. A legutóbbi appok közül ne söpörd ki, mert attól leáll.
  - Hálózati hibánál és túlterhelt szolgáltatónál magától újrapróbálja (10, 30, 60 mp múlva). Ha így sem megy, a visszatéréskor folytatja; ha az app közben leállt, a következő megnyitáskor.
- **Több csomag egymás után (v7.0):** „Hány csomag készüljön egymás után” (1–10). A csomagok sorban készülnek, és egyszerre nézed át őket. Indítás előtt látszik az összes darabszám és a **várható ár** (a korábbi, ugyanilyen beállítású csomagjaid tényleges árából). Indítás után a szám visszaáll 1-re.
  - **Ha a témából már alig van új** (a csomag negyede sem), a maradék csomagok nem indulnak el, és az átnézés tetején látszik, mennyi készült el.
  - **⏸ Álljon meg e csomag után** (az értesítésben is): a most készülő csomag még elkészül, a többi később folytatható.
  - Ha valamelyik szolgáltatónál elfogy az egyenleg, a többi csomag nem indul el.
- **Ha megszakad** (nincs net, hiba, bezártad): amit már megkaptál, megmarad – az ↻ Újra vagy a következő 🤖 onnan folytatja; a kész, de még át nem nézett eredmény is később átnézhető.
- **📋 Kézi mód** (a kérés ablak alján; API nélkül, az előfizetésed keretéből): 📋 Kérés másolása → beillesztés a Claude (vagy más MI) új beszélgetésébe (🌐 Claude megnyitása) → a teljes válasz visszamásolása → 📥 Átnézés.
- **Lezárt szövegek:** ami AI-ból vagy könyvből került be, ugyanúgy zárva van, mint a saját bejegyzéseid: hosszú nyomás → ✏ Szerkesztés engedélyezése; a menü bezárásakor magától visszazár (v6.7).
- **Forrásjel (v4.3):** az idővonalon a dátum sorában, a Lexikonban a lenyitott szócikk legalján, a gombok sorának jobb szélén (v7.1; ha nincs gombsor, a szöveg végén). Koppintásra kiírja a forrást: 🌐 = internetről (AI), 📖 = könyvből, 🌐📖 = mindkettőből összefésülve. A könyv neve és oldalszáma a hosszú nyomásos menü alján és az olvasó nézetben látszik.
- **Csak összefoglaló (v4.7, idővonalon):** a leírás hosszánál; név, dátumok, 1–3 mondat és kép – ez a legolcsóbb. A hosszú szöveg később: 🤖 → **📖 Részletes leírás pótlása (N)**: pipával választhatók az elemek és a hossz; csak a jegyzet kerül be, a név, a dátum és az összefoglaló nem változik. A lexikon hosszbeállítása külön van.
- **Egyetlen AI (v4.7):** ha csak egy AI van bepipálva, nincs mit összefésülni, ezért az összesítő kimarad; a dolgozó AI maga ellenőriz, és jelzi a bizonytalan adatokat.
- **🧪 Próba (v4.8, idővonalon):** egyszerre **egy** összeállítás készít el két szócikket, hogy össze lehessen hasonlítani a modelleket. Te választod ki az írókat (☑ + modell), az összesítőt, az effortot és a leírás hosszát; az app megjegyzi. Egyetlen írónál nincs összesítő. Az idővonalra semmi nem kerül be.
  - **Eddigi próbák:** a kész eredmények megmaradnak (az utolsó 20), árral és idővel; koppintásra elolvashatók, 🗑 törli. A félbemaradt próba ▶ Folytatással csak a hiányzó részt kéri.
  - **♻ Kész írói anyag felhasználása:** ha ugyanazok az írók ugyanezt már megírták (ugyanilyen hosszal), csak az összesítő fut le újra. Így olcsóbb, és csak az összesítők különbsége látszik. Kikapcsolható.
  - **📋 Kijelöltek másolása Claude-nak:** a bepipált próbák keverve, a modellek neve nélkül; a 👁 gomb mutatja meg, melyik változat melyik volt.
- **Linkek nélkül (v5.0):** a webes keresés hivatkozásait (pl. `([oldal](https://…))`, `[1]`) az app kivágja az AI szövegeiből. A korábban bekerülteket az első indításkor egyszer kijavítja (előtte mentés készül); a saját szövegeidhez nem nyúl.
- **🗂 Kategóriák (v5.3):** közös, fix lista; minden szócikk pontosan három szót kap: *Mi ez?* (ember, élőlény, tárgy, hely, esemény, fogalom) · *Milyen fajta?* (a csoporton belül: tudós, állat, háború…) · *Melyik terület?* (fizika, történelem…). Ugyanazokon az oldalakon működik, mint a címkék.
- **Hiányzó kategória (v5.9):** az app az AI válaszában bármilyen formában felismeri a listában szereplő kategóriákat. Ha egy új szócikkhez mégsem jött használható, importálás után azonnal szól, megmutatja, mit küldött az AI, és felajánlja a pótlást.
- **📖 A szavak a lexikonban (v5.4):** azokon a jegyzetoldalakon, ahol a 🏷 Kategóriák és címkék be van kapcsolva, a „szó – magyarázat” sorokban a szó külön sorban, nagyobb betűvel és saját színnel áll, alatta a magyarázat. Az oldal minden bejegyzésére érvényes, a később felvettekre is; a tárolt szöveg nem változik. A szó színe (nappali és éjszakai külön) és betűmérete: ⚙️ → 🖥 Megjelenés → 📖 Lexikon.
- **☐ Csak a szavak (v5.4):** a 🏷 Címkék gomb mellett. Bekapcsolva csak a szavak látszanak egymás alatt; koppintásra lenyílik a magyarázat a kategóriákkal és a címkékkel, újabb koppintásra becsukódik. A menü ilyenkor hosszú nyomásra jön. Oldalanként megjegyzi; keresésből odaugorva a talált szó nyitva jelenik meg.
- **Összecsukás (v5.6):** „Csak a szavak” nézetben a kinyitott szócikkek a blokk becsukása után is nyitva maradnak. Ha van nyitott szócikk, a blokk fejében megjelenik egy gomb két egymás felé mutató nyíllal: ez a blokk összes szócikkét egyszerre becsukja.
- **📖 Részletes leírás a lexikonban (v6.0):** a szócikk két részből áll, mint az idővonalon: rövid magyarázat, és alatta a „📖 Részletes ▸” gombbal nyíló hosszabb leírás.
  - *Egy szóhoz:* a lenyitott szó alján ➕ Részletes leírás, vagy hosszú nyomás → 📖. A meglévő újra is íratható.
  - *Egy blokkhoz:* hosszú nyomás a blokk nevén → 📖 Részletes leírás pótlása, vagy a 🤖 ablakban a 📖 gomb. Kiválasztod, melyik szavakhoz kéred (Első 10 / Mind / egyenként) és milyen hosszan (Rövid / Közepes / Hosszú). A rövid magyarázat nem változik; importálás előtt átnézhető.
  - *Új szavaknál:* a 🤖 ablakban „A részletes leírás hossza”: Csak összefoglaló (alap, legolcsóbb), vagy rögtön részletessel együtt.
  - A kereső a részletes szövegben csak a „☐ A szócikkek szövegében is” bekapcsolásával keres. Zárolt blokknál a leírás is titkosítva van.
- **Darabszámok (v5.5):** a Lexikonnál a felső oldalválasztó gomb mellett az egész oldal, a blokkok neve mellett jobbra az adott blokk szócikkeinek száma látszik. Ahol nem fér el a név mellett, ott „szócikk” helyett „db” áll (v7.2).
- **A magyarázat színe (v5.5):** ⚙️ → 🖥 Megjelenés → 📖 Lexikon, nappali és éjszakai külön. Üresen hagyva éjszaka az oldal színe, nappal fekete.
- **Ismétlődő szócikkek (v5.5):** az AI-feltöltés az oldal többi blokkját is megnézi. A 📝 Saját szólistában indulás előtt jelzi, melyik szó van már meg máshol és hol; ezeket kihagyja, hacsak be nem pipálod: ☐ Ide is kérem ezeket. A 📋 Átnézésnél „már megvan itt: …” felirat látszik mellettük, és alapból nincsenek bepipálva.
  - A listát csak te bővíted: 🏷 → **🗂 Kategóriák** (vagy ⚙️ → Megjelenés). Egy szóra koppintva átírható (a szócikkeken is átíródik) vagy törölhető (azok a szócikkek újra besorolásra várnak).
  - 💡 Ha az AI-nak nincs jó szava, a legközelebbit választja, és javaslatot tesz. ✔ felveszi és a szócikkekre is ráírja, ✕ elutasítja, és többet nem ajánlja.
  - A meglévők: 🏷 vagy 🤖 → **Pótlás** – csak azt kéri, ami hiányzik. Kézzel: hosszú nyomás → 🗂 Kategóriák.
  - A címkék és a kategóriák színe, betűmérete: ⚙️ → Megjelenés.
- **🏷 Címkék a szócikkeken (v5.2):** a lexikonban és a történelmi idővonalon. Oldalanként kapcsolható (⚙️ → Oldalak → ✏ → „🏷 Címkék ezen az oldalon”); az oldal belső azonosítójához tartozik, így átnevezés után is megmarad. Frissítéskor ott kapcsolódik be, ahol már van AI-s vagy könyvből való szócikk.
  - Új AI-szócikk legfeljebb 5 címkét kap ugyanabban a kérésben. A régiekhez: 🏷 vagy 🤖 → **Pótlás** (modell választható; csak a 🌐 / 📖 szócikkek mennek ki). Egy címke egyetlen szó, szótári alakban (a „fizikai” és a „fizika” nem lesz két címke), személynevek nélkül. Az AI előbb a már meglévő címkékből választ, és a saját címkéket nem veszi le.
  - Szűrés: a 🏷 gombbal (több címkénél csak az marad, amelyiken mind rajta van), vagy egy szócikk címkéjére koppintva. Kézi átírás: hosszú nyomás → 🏷 Címkék.
  - 🔍 Keresés: címkés oldalon a névben és a címkékben keres; a „A szócikkek szövegében is” gombbal a szövegekben is. Zárt elemnek nincs látható címkéje.
- **💪 Erős · ⚖️ Közepes · 🪙 Olcsó (v5.1):** a 🤖 ablakban és a ⚙️ → 🤖 AI fülön egy gomb beállítja mindhárom írót és az összesítőt. Az aktív gomb kiemelve látszik; ha egy modellt külön átállítasz, egyik sem aktív. A gombok tartalma a ⚙️ → 🤖 AI fülön átírható (gomb → modellek átállítása → 💾), ↺ visszaállítja az eredetit. A pipák (melyik AI dolgozzon) és az effort nem változnak.
- **Összesítő bármelyik szolgáltatótól (v4.9):** a 🤖 ablakban, a ⚙️ → 🤖 AI fülön és a 🧪 Próbában is lehet Claude, GPT vagy Gemini. Csak a kiválasztottak API-kulcsa kell. Az effort továbbra is csak Claude-nál számít.
- **Elfogyott egyenleg (v4.8):** az app magyarul írja ki, és a hiba alatt ott vannak a 💳 számlázási gombok (ha a címüket megadtad).
- **📝 Saját szólista (v4.5)** (a 🤖 ablak tetején): ha a szavak megvannak, csak a leírás hiányzik. Beilleszthető (soronként vagy vesszővel), vagy 📷 fotóról (kézírásról is) kiolvastatható; a bizonytalan szavakat jelzi, a mezőben javíthatók. Megadható, hány szót dolgozzon fel most (20 / 40 / 100 / Mind; 20-as adagokban halad); a már meglévőket kihagyja, a feldolgozottak import után kikerülnek a listából, a többi megmarad.
- **Hibás AI-válasz (v4.5–4.6):** a Geminitől kötelezően szabályos JSON-t kér, a rosszat (tipográfiai idézőjel a szerkezetben, fölösleges fordított perjel, nyers idézőjel, sortörés, félbeszakadt vége) az app magától javítja.
- **📷 Könyvoldal beolvasása (v4.3)** (a 🤖 ablak tetején): könyv neve (megjegyzi), oldalszám − / ＋ gombokkal (fotónként magától lép), egyszerre legfeljebb 6 fotó (kamera vagy galéria), igény szerint csak a megnevezett szócikkek. A Claude kiolvassa a szócikkeket (csak azt, ami a képen van); ami még nincs meg, 📖 jellel új; ami már megvan, azt az összesítő összefésüli, és az átnézésnél „Előtte” / „Utána” látszik. Idővonalra csak embereket és eseményeket vesz fel. A fotók a feldolgozás után törlődnek (addig: `Norbi/Jegyzet/.ocr/`).
- **Csak könyvből meglévő címszavak:** ha az AI-feltöltés kérésébe beleillenek, az AI-k az internetes adatokkal kiegészítik őket (⟳ kiegészítés, 🌐📖).
- **🖼 Képek a Wikipédiáról (v4.3, idővonalon):** az átnézés közben megkeresi a szócikk képét (magyar, majd angol Wikipédia), de csak a Wikimedia Commons szabadon használható képeit; a jobb szélen külön pipával. Import után a kép az összefoglaló alá, a forrás (szerző, licenc) linkként a végére kerül. A korábban felvettekhez: 🤖 → 🖼 Képek a meglévőkhöz (csak a 🌐 / 📖 elemekre; a saját bejegyzések szövege nem megy ki az internetre).
- **🔤 ABC sorrendbe:** a bejegyzés hosszú nyomásos menüjében – a sorokat ábécérendbe teszi (a jegyzetek, linkek, képek a helyükön maradnak).
- **Oldalmenü és a blokkok ABC sorrendje (v7.2):** hosszú nyomás a felső oldalgombon (pl. 📚 Lexikon) → **🔤 Blokkok ABC sorrendbe** és ✏ Az oldal beállításai. Bekapcsolva a sorrend így is marad: az új vagy átnevezett blokk magától a helyére kerül. A 💬 Kérdéseim mindig legfelül, az „Egyéb…” kezdetű blokk mindig legalul van. Ha kézzel húzol át egy blokkot (↕ Rendezés), az ABC kikapcsol.
- **Ikonok a blokkok előtt (v7.2):** a lexikon blokkjai a nevük alapján maguktól kapnak ikont. Másik választása: hosszú nyomás a blokkon → 🎭 Ikon (listából, a billentyűzetről, vagy „Ne legyen”). Ha a név eleve emojival kezdődik, nem kerül elé másik.
- **💳 Számlázási oldalak (v4.6):** ⚙️ → 🤖 AI alatt a Claude, a GPT és a Gemini számlázási oldalának címe beírható (✔ Mentés, 🌐 Megnyitás); a kitöltöttekhez a 🤖 ablak alján is van gomb, a böngészőben nyílnak meg.
- **🔒 AI zárolása** (⚙️ → 🤖 AI): bekapcsolva a 🤖 csak PIN-nel indul (pl. a gyerekek elől); ki- és bekapcsolni is PIN kell. Alapból ki van kapcsolva, és az utolsó állapotot megjegyzi.

## Teljes képernyős kép – nagyítás (v2.9)
- **Két ujjal** nagyíthatsz (legfeljebb 5×), az ujjaid körül. Nagyítva **egy ujjal mozgatod** a képet – ilyenkor nem lapoz.
- **Dupla koppintás:** 1,7× nagyítás a koppintás helyén; újabb dupla koppintás: vissza alapméretre.
- Lapozni alapméretben lehet; a következő / előző kép mindig alapméretben jön.

## Áthelyezés (⇄)
- Először az oldalt választod, utána: **📁 Közvetlenül az oldalra**, vagy **egy ottani bejegyzés alá**. Mindkét esetben a végére kerül.
- A bejegyzés a tartalmával, képeivel, időzítőivel együtt költözik. Olyan bejegyzés, amely alatt vannak elemek, nem tehető egy másik bejegyzés alá (egy almenü-szint van).
- Bejegyzés alá kerülve a bejegyzésből sor lesz, oldalra kerülve a sorból bejegyzés.
- Zárt bejegyzés alá költözéskor az app automatikusan titkosít, onnan kifelé visszafejt (ehhez PIN kell).

## 🔊 Hangos emlékeztető
- Egy bejegyzéshez vagy sorhoz **hangfelvétel** tartozhat: amikor az időzítés jelez (és minden újrajelzéskor), a felvétel **szól** – az **ébresztő hangerején**, így **lenémított telefonon is**. Közben egy „🔊 …” értesítés látszik **⏹ Leállítás** gombbal; a felvétel végén magától leáll. Kipipáláskor (az appban vagy az értesítés „Kész” gombjával) azonnal elhallgat.
- **Csatolás:** hosszú nyomás → **🔊 Hang** → **📎 Hangfelvétel kiválasztása** (pl. a hangrögzítő felvételei közül). Az app bemásolja a telefon `Norbi/Jegyzet/Hangok` mappájába, a bejegyzés címével azonos néven. Ugyanitt: ▶ Meghallgatás, 📎 Másik felvétel, 🗑 Hang eltávolítása.
- **Kézzel is mehet:** ha a `Norbi/Jegyzet/Hangok` mappában van egy hangfájl, amelynek a neve megegyezik a bejegyzés címével (pl. „Gyógyszer-Nebivolol” → `Gyógyszer-Nebivolol.m4a`), azt játssza le. Az ékezet, a kis-/nagybetű és az írásjelek nem számítanak; a kiterjesztés lehet m4a, mp3, wav, ogg, opus, aac, amr, 3gp, flac.
- A hangos bejegyzések szöveges értesítése csengőhang nélkül, rezgéssel jön (a felvétel szól helyette). A listában a dátum mellett 🔊 jelzi, hogy van felvétel.
- A telefon újraindítása után is megmaradnak a beütemezett hangok.

## Időzítés és értesítés
- Hosszú nyomás → **⏰ Időzítés**: rögtön látszik a dátum és az óra (új időzítésnél holnap 9:00). **Kész** = mentés, **✕** = bezárás mentés nélkül, **🗑 Időzítés törlése** = az időzítés megszüntetése (csak ha már van).
- **Időpont** (dátum + óra), **előre jelzés** (ennyivel előtte szól, alapból 1 nap), **újrajelzés** (ennyi időnként újra szól, amíg ki nem pipálod, alapból 2 óra; 0 = nincs), **ismétlődés** (naponta, hetente, havonta, évente, minden N. napon).
- Az alapértékek a ⚙️ Beállításokban állíthatók; a bejegyzésnél az „alapérték” pipával követi őket, vagy egyedi értéket kaphat.
- Ha nincs újrajelzés, de van előre jelzés, akkor az esedékesség pillanatában is szól még egyszer.
- Az értesítésen van egy **✔ Kész** gomb: azzal az app megnyitása nélkül kipipálhatod.
- Havi ismétlődésnél a hónap napja megmarad (jan. 31. → febr. 28. → márc. 31.), évesnél a febr. 29. nem létező években febr. 28.

## Kipipálás
(Bejegyzésre és sorra ugyanígy működik; jegyzeten, linken, képen nincs pipa.)
- **Időzítés nélküli** vagy **egyszeri** bejegyzés: áthúzva lekerül a „Kész” részbe (zöld pipa). Onnan a „🗑 készek törlése” gombbal törölhetők. Újra rányomva a pipára visszaállítható.
- **Ismétlődő** (havi számla, Claude-előfizetés, szülinap): nincs áthúzva, a „Kész ebben a körben” részbe kerül, és a címe alatt zölden látszik a **következő időpont**. Amikor eljön a következő előre jelzés ideje, magától visszakerül fel az aktívak közé. Ha véletlenül pipáltad ki, a pipára nyomva visszavonható.

## Zárolás (PIN + titkosítás) – elemenként
- **Bármelyik elemet zárolhatod, ami közvetlenül az oldalon van** (nem az egész oldalt): hosszú nyomás → **🔒 Zárolás**. Ugyanitt a **🔓 Zárolás megszüntetése**.
  - 📄 **Bejegyzés:** a címe látszik (mellette 🔒), minden, ami alatta van (sorok, jegyzetek, linkek, képek), titkosítva van.
  - 🖼 **Kép:** PIN nélkül a helyén csak egy csíkos 🔒 „Zárt kép” mező látszik; rákoppintva PIN-t kér, utána megjelenik (a sarkában 🔒 jelzi, hogy zárt).
  - 📝 **Jegyzet**, 🔗 **Link:** PIN nélkül csak „🔒 Zárt jegyzet” / „🔒 Zárt link” látszik.
  - Egy bejegyzés alatti elem nem zárolható külön: az a bejegyzés zárolását követi (ha sok titkos képed van, tedd őket egy zárt bejegyzés alá).
- **Az egész oldal is zárolható:** ⚙️ → 📑 Oldalak → ✏ → **🔒 Az egész oldal zárolása (PIN)** → Mentés.
  - PIN nélkül az oldal neve látszik a lapválasztóban (🔒 jellel), de rányitva csak egy nagy lakat és egy **🔓 Feloldás** gomb.
  - Az oldalon minden szöveg és kép titkosítva van; az oldalra kerülő új elemek (felvétel, megosztás, áthelyezés) is.
  - Az időzített bejegyzések címe a ⏰ oldalon és az értesítésben PIN nélkül is látszik (hogy ne maradj le semmiről) – a címbe ezért ne írj titkosat.
  - Az oldal zárolásának megszüntetése után az egyenként zárolt elemek zárva maradnak.
- Zárt bejegyzésnél PIN nélkül **csak a cím** látszik, illetve az **időzített sorok címe** (a ⏰ oldalon és az értesítésben is, hogy lásd, mi jár le). Az alatta lévő elemek (sorok, jegyzetek, linkek, képek) csak PIN-nel nyílnak meg (koppintás → PIN). **A címekbe ezért ne írj titkos adatot** (pl. „Bankkártya lejár” jó, a kártyaszám ne).
- Felül, a ⚙️ mellett a **🔓/🔒 gomb**: 🔓 = most nyitva (rányomva azonnal bezár), 🔒 = zárva (rányomva PIN-t kér). Csak akkor látszik, ha van zárt bejegyzés.
- **Időzár:** alapból **10 perc** tétlenség után visszazár (akkor is, ha közben háttérben volt az app). ⚙️ → 🔒 Zárolás alatt állítható; **0** = azonnal, amikor kilépsz az appból.
- Az első zároláskor megadod a **6 jegyű PIN-t** (kétszer), és kapsz egy **helyreállító kódot** (6×4 karakter). **Ezt tedd el a Cryptomatorba!** A Cryptomator-trezor legyen felhőbe szinkronizálva, ne csak a telefonon legyen meg.
- A zárt bejegyzések tartalma és képei **titkosítva** vannak az adatbázisban és a `Kepek` mappában (`.enc`). A kulcsot a telefon **biztonsági chipje** (Android Keystore) őrzi, a PIN ezt nyitja. Egy lemásolt adatbázis a telefonod nélkül nem fejthető vissza.
- Zárt bejegyzés alá felvett új elem (sor, jegyzet, link, kép) automatikusan titkosítva kerül be.
- Kép választása közben (kamera, galéria) nem zár vissza.
- 5 hibás PIN után egyre hosszabb várakozás (30 mp, 1 perc, 2 perc… legfeljebb 1 óra).
- **Új telefon, újratelepítés, vagy visszaállítás mentésből másik telefonon:** a chipben nincs meg a kulcs, ezért a PIN után az app kéri a **helyreállító kódot**, majd egy új PIN-t.
- **Elfelejtett PIN:** ⚙️ → 🔒 Zárolás → 🔑 Helyreállító kóddal.

## Tárolás és mentés
- Élő adatbázis: `Norbi/Jegyzet/jegyzet.db`. **Ezt a mappát ne szinkronizáld** (írás közben sérülhet a felhőbe került másolat).
- Képek: `Norbi/Jegyzet/Kepek/` – ez szinkronizálható (a képek mentés után nem változnak).
- Mappás oldalak: `Norbi/Jegyzet/<oldal neve>/`; a bélyegképek gyorsítótára: `Norbi/Jegyzet/.thumbs/` (törölhető, újra elkészül).
- Mentések: `Norbi/Jegyzet/Mentes/jegyzet_ÉÉÉÉ-HH-NN_ÓÓPP.db` – naponta egyszer automatikusan, és a ⚙️ → 💾 **Mentés most** gombbal. Alapból az utolsó **7** marad meg (állítható). **Ezt a mappát állítsd be az Autosyncben azonnali feltöltésre.**
- Visszaállítás: ⚙️ → ↩ **Visszaállítás mentésből** (előtte a mostani állapotról is készül egy mentés).
- Az adatbázis sima SQLite-fájl, a PC-n Pythonból is megnyitható (a zárt bejegyzések tartalma ott is titkosított).

## Frissítés v1.4 → v2.0
- Az első induláskor az app **mentést készít**, majd átrendezi az adatokat az új felépítésre:
  - a bejegyzések **jegyzete, linkjei, képei** külön elemekként a bejegyzés alá kerülnek (a sorok elé, ebben a sorrendben: jegyzet, linkek, képek);
  - ha egy **sornak** volt jegyzete, linkje vagy képe, azok külön elemként **közvetlenül a sor alá** kerülnek, ugyanabba a bejegyzésbe;
  - a régi Képgyűjtemény, Linkgyűjtemény és Lista bejegyzésekből sima bejegyzések lesznek, a tartalmuk alattuk marad;
  - a kézzel beállított színek megmaradnak: 🎲 Véletlen módban ezek a bejegyzések színei, 🎨 Oldal módban az oldal színe látszik.
- **Zárt bejegyzések:** ezek tartalmát az app csak a PIN-nel tudja átrendezni, ezért az **első PIN-megadáskor** (felül a 🔒 gomb, vagy egy zárt bejegyzésre koppintva) teszi meg. Addig a zárt bejegyzések a régi formában maradnak.
- A színválasztó (🎨) kikerült a bejegyzésekből: a színt az oldal felső sorában lévő 🎨 Oldal / 🎲 Véletlen kapcsoló dönti el.

## Xiaomi beállítások (fontos az értesítésekhez!)
Az app Android-beállításaiban (⚙️ → 🔔 Engedélyek → „Az app Android-beállításai”):
- **Akkumulátor:** „Nincs korlátozás”
- **Automatikus indítás:** bekapcsolva
- **Értesítések:** engedélyezve, a „Emlékeztetők” csatorna hanggal

Különben a HyperOS/MIUI elnémíthatja vagy késleltetheti az értesítéseket.

## Megosztás
A böngészőben, a galériában vagy a fájlkezelőben a **Megosztás → Norbi-Jegyzet** menüvel linket, szöveget, egy/több képet vagy bármilyen fájlt küldhetsz. Ha 📁 mappás oldalt választasz, a fájlok az eredeti nevükkel a kiválasztott mappába kerülnek; jegyzetoldalra csak a képek. Egy kis ablakban választod ki az oldalt, és hogy hová kerüljön:
- **Közvetlenül az oldalra** (alap) – külön elemekként, a lista végére (pl. képek egyenesen a „Szép képek” oldalra);
- **Új bejegyzés alá** – a megadott címmel új bejegyzés, a tartalom alatta;
- **Meglévő bejegyzés alá** – a végére.

A szövegből 📝 jegyzet, a linkekből 🔗 link, a képekből 🖼 kép lesz.

## Telepítés (GitHub)
1. Új GitHub-tároló (pl. `norbi-jegyzet-app`). Töltsd fel a mappa tartalmát **egyetlen commitban**. A `.github/workflows/build-apk.yml` már a helyén van.
2. Minden push a `main` ágra lefut, és a **Releases** oldalra kiteszi az APK-t:
   `https://github.com/<felhasznalonev>/norbi-jegyzet-app/releases/latest/download/norbi-jegyzet.apk`
3. Telepítés után az app kéri a **„Minden fájl kezelése”** engedélyt (a `Norbi/Jegyzet` mappához), majd az **értesítések** engedélyét.

Az APK a többi appoddal azonos állandó aláírókulccsal készül (`android-extra/debug.keystore`), ezért az új verzió telepítésekor az adatok és a beállítások megmaradnak. A csomagnév `hu.norbi.jegyzet`.

## Fájlok
- `src/main.js` – a felület és a működés
- `src/util.js` – idő, visszaszámláló, ismétlődés
- `src/notif.js` – értesítések ütemezése
- `src/crypto.js` – zárolás, titkosítás, PIN, helyreállító kód
- `src/native.js` – a natív rész hívása
- `www/index.html` – az oldal és a stílusok (a `www/app.js`-t az építés készíti)
- `android-extra/JgPlugin.java` – natív rész: SQLite, fájlok, megosztás, biztonsági chip
- `scripts/patch_android.py` – engedélyek, megosztás, aláírás az Android-projektben
- `build-apk.yml` (és a `.github/workflows/` alatti példánya) – a GitHub Actions munkafolyamat
