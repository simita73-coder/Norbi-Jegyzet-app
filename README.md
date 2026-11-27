# Norbi-Jegyzet (Android, v1.4)

Jegyzet- és emlékeztető app időzített értesítésekkel. Ugyanúgy épül, mint a Hír-Radar Mobil: GitHub Actions készíti az APK-t.

## Oldalak
- **⏰ Visszaszámláló** (mindig az első): a legközelebbi **5** időzített bejegyzés (a szám a ⚙️ Beállításokban állítható), vegyesen, időrendben, bármelyik oldalról. Mindegyiknél látszik, melyik oldalról jött.
  - **Koppints a nagy visszaszámlálóra** a nézet váltásához: vegyes („5 nap 7 óra”) → másodperc (pörög) → perc → óra → nap → vegyes. Az app megjegyzi a választást.
  - Színek: 🔴 **piros**, ha kevés az idő (alapból 24 óránál kevesebb, állítható) · ⚪ **szürke**, ha lejárt · 🟢 **zöld**, ha kész.
- **✅ Tenni, 🛒 Venni, 🗂 Adataim, 🎂 Szülinap** – induláskor ezek vannak. ⚙️ → 📑 Oldalak: új oldal, átnevezés (ikon + név), sorrend (▲▼), törlés.
- Az oldalak között **jobbra-balra húzással**, vagy a **felül középen lévő gombbal** lehet váltani: rányomva lenyílik az összes oldal, soronként hárommal. A gombok magassága ⚙️ → 🖥 Megjelenés alatt állítható.
- Oldal ikonja és színei: ⚙️ → 📑 Oldalak → ✏ – ikon a beépített ikontábláról (vagy a billentyűzet emoji gombjával), **szín** a palettáról vagy hexa kóddal (a keret és a betű ugyanazt kapja). A színek a felső gombon, a lenyíló rácsban és az oldal címénél látszanak.
- Az **⏰ oldalon a vissza gomb** megkérdezi, hogy kilépsz-e.

## Bejegyzések és sorok
Három szint van: 📁 **Oldal** → 📄 **Bejegyzés** → ▫️ **Sor**. Sor alá már nem tehető újabb sor.
- **Gyors felvétel:** az oldal tetején lévő „Új bejegyzés…” mező (Enter).
- **＋ gomb:** választható, mit hozol létre: 📝 Bejegyzés · 🖼 Képgyűjtemény · 🔗 Linkgyűjtemény · ☑ Lista. A típus csak azt dönti el, mi nyílik meg először – később bármi hozzáadható.
- **Rányomva** megnyílik a részletes ablak. Csak azok a részek látszanak, amelyekben van valami; a többit lent a **＋ Hozzáadás** sorral nyithatod meg (⏰ Időzítés · 📝 Jegyzet · 🔗 Linkek · 🖼 Képek · ▫️ Sorok · 🎨 Színek). Minden módosítás azonnal mentődik.
  - **Linkek:** több is lehet, adhatsz nekik rövid nevet (✏); rányomva a böngészőben nyílik.
  - **Képek:** 📷 Kamera vagy 🖼 Galéria, kicsinyítve (max. 2048 px) a `Norbi/Jegyzet/Kepek` mappába. Képgyűjteménynél rácsban (alapból 3 egymás mellett, ⚙️-ban állítható). Képre koppintva teljes képernyő, ott ‹ › gombokkal vagy húzással lapozhatsz; koppintás vagy vissza gomb bezárja.
  - **🎨 Színek:** a részletek ablak tetején, a ✕ mellett lévő 🎨 gombbal. Egy szín a keretre és a betűre: 13 szín × 3 árnyalat, plusz fehér, ∅ = alap, vagy saját **hexa kód** (pl. `#3fa7d6`, `3fa7d6`, `f0a`) a ✔ Alkalmaz gombbal. Bejegyzésre és sorra is. A ⏰ oldalon a kártya minden szövege (visszaszámláló, cím, dátum) ezt a színt kapja.
  - Lent: hely, **⇄ Áthelyezés**, törlés.
  - Ha egy új bejegyzést vagy sort teljesen üresen hagysz, bezáráskor nem marad meg.
- **Koppintás a bejegyzésre:** lenyitja / visszacsukja a sorait (ha még nincs sora, megjelenik az „Új sor…” mező). **Hosszan nyomva** (alapból 2 mp, ⚙️ → 🖥 Megjelenés) megnyílik a bejegyzés; közben egy kék csík tölti ki az alját.
- **Sorok:** a listában a bejegyzés alatt „▸ N sor” látszik. Lenyitva a sorok kipipálhatók, és alul új sor írható (Enter = új sor a szövegen belül, a ＋ menti). A sor végén a **⋮** megnyitja a sor saját részleteit (időzítő, jegyzet, link, kép, szín). Az időzített sor a ⏰ oldalon „Bejegyzés › Sor” formában jelenik meg.
- **↕ Rendezés: KI/BE** kapcsoló: bekapcsolva ▲▼ gombokkal vagy a ☰ fogantyú húzásával rendezheted a bejegyzéseket és a sorokat is; a **⇄** gombbal áthelyezhetsz. Ilyenkor az oldal nem lapoz el véletlenül.

## Áthelyezés (⇄)
- Először az oldalt választod, utána: **📄 Önálló bejegyzésként ide**, vagy **sorként** egy ottani bejegyzés alá.
- A bejegyzés a soraival, képeivel, időzítőivel együtt költözik. Sorokkal rendelkező bejegyzés nem tehető sorként egy másik alá.
- Zárt bejegyzés alá sorként költözéskor az app automatikusan titkosít, onnan kifelé (sorként nyitott bejegyzés alá) visszafejt (ehhez PIN kell). Önálló bejegyzésként a sor megtartja a zárolást.
  - Ha egy új bejegyzést teljesen üresen hagysz, bezáráskor nem marad meg.
- **↕ Rendezés: KI/BE** kapcsoló az oldal tetején: bekapcsolva ▲▼ gombokkal vagy a ☰ fogantyú húzásával rendezheted a bejegyzéseket. Ilyenkor az oldal nem lapoz el véletlenül.

## Időzítés és értesítés
- **Időpont** (dátum + óra), **előre jelzés** (ennyivel előtte szól, alapból 1 nap), **újrajelzés** (ennyi időnként újra szól, amíg ki nem pipálod, alapból 2 óra; 0 = nincs), **ismétlődés** (naponta, hetente, havonta, évente, minden N. napon).
- Az alapértékek a ⚙️ Beállításokban állíthatók; a bejegyzésnél az „alapérték” pipával követi őket, vagy egyedi értéket kaphat.
- Ha nincs újrajelzés, de van előre jelzés, akkor az esedékesség pillanatában is szól még egyszer.
- Az értesítésen van egy **✔ Kész** gomb: azzal az app megnyitása nélkül kipipálhatod.
- Havi ismétlődésnél a hónap napja megmarad (jan. 31. → febr. 28. → márc. 31.), évesnél a febr. 29. nem létező években febr. 28.

## Kipipálás
(Bejegyzésre és sorra ugyanígy működik.)
- **Időzítés nélküli** vagy **egyszeri** bejegyzés: áthúzva lekerül a „Kész” részbe (zöld pipa). Onnan a „🗑 készek törlése” gombbal törölhetők. Újra rányomva a pipára visszaállítható.
- **Ismétlődő** (havi számla, Claude-előfizetés, szülinap): nincs áthúzva, a „Kész ebben a körben” részbe kerül, és a címe alatt zölden látszik a **következő időpont**. Amikor eljön a következő előre jelzés ideje, magától visszakerül fel az aktívak közé. Ha véletlenül pipáltad ki, a pipára nyomva visszavonható.

## Zárolás (PIN + titkosítás) – bejegyzésenként
- **Bejegyzést zárolhatsz** (nem oldalt): megnyitás → ⚙ Egyéb → **🔒 Zárolás**. Ugyanitt a **🔓 Zárolás megszüntetése**. A zárt bejegyzés címe mellett 🔒 látszik.
- Zárt bejegyzésnél PIN nélkül **csak a cím** látszik, illetve az **időzített sorok címe** (a ⏰ oldalon és az értesítésben is, hogy lásd, mi jár le). A jegyzet, a linkek, a képek és a többi sor csak PIN-nel nyílik meg (koppintás vagy hosszú nyomás → PIN). **A címekbe ezért ne írj titkos adatot** (pl. „Bankkártya lejár” jó, a kártyaszám ne).
- Felül, a ⚙️ mellett a **🔓/🔒 gomb**: 🔓 = most nyitva (rányomva azonnal bezár), 🔒 = zárva (rányomva PIN-t kér). Csak akkor látszik, ha van zárt bejegyzés.
- **Időzár:** alapból **10 perc** tétlenség után visszazár (akkor is, ha közben háttérben volt az app). ⚙️ → 🔒 Zárolás alatt állítható; **0** = azonnal, amikor kilépsz az appból.
- Az első zároláskor megadod a **6 jegyű PIN-t** (kétszer), és kapsz egy **helyreállító kódot** (6×4 karakter). **Ezt tedd el a Cryptomatorba!** A Cryptomator-trezor legyen felhőbe szinkronizálva, ne csak a telefonon legyen meg.
- A zárt bejegyzések tartalma (jegyzet, linkek, sorok) és képei **titkosítva** vannak az adatbázisban és a `Kepek` mappában (`.enc`). A kulcsot a telefon **biztonsági chipje** (Android Keystore) őrzi, a PIN ezt nyitja. Egy lemásolt adatbázis a telefonod nélkül nem fejthető vissza.
- **v1.3 → v1.4 frissítés:** az oldalak zárolása megszűnt. A régi zárt oldal tartalma addig titkosítva marad, amíg egyszer meg nem adod a PIN-t (felül a 🔒 gomb) – utána nyitott lesz, és a titkos bejegyzéseket egyenként zárolhatod. Előtte az app mentést készít.
- Kép választása közben (kamera, galéria) nem zár vissza.
- 5 hibás PIN után egyre hosszabb várakozás (30 mp, 1 perc, 2 perc… legfeljebb 1 óra).
- **Új telefon, újratelepítés, vagy visszaállítás mentésből másik telefonon:** a chipben nincs meg a kulcs, ezért a PIN után az app kéri a **helyreállító kódot**, majd egy új PIN-t.
- **Elfelejtett PIN:** ⚙️ → 🔒 Zárolás → 🔑 Helyreállító kóddal.

## Tárolás és mentés
- Élő adatbázis: `Norbi/Jegyzet/jegyzet.db`. **Ezt a mappát ne szinkronizáld** (írás közben sérülhet a felhőbe került másolat).
- Képek: `Norbi/Jegyzet/Kepek/` – ez szinkronizálható (a képek mentés után nem változnak).
- Mentések: `Norbi/Jegyzet/Mentes/jegyzet_ÉÉÉÉ-HH-NN_ÓÓPP.db` – naponta egyszer automatikusan, és a ⚙️ → 💾 **Mentés most** gombbal. Alapból az utolsó **7** marad meg (állítható). **Ezt a mappát állítsd be az Autosyncben azonnali feltöltésre.**
- Visszaállítás: ⚙️ → ↩ **Visszaállítás mentésből** (előtte a mostani állapotról is készül egy mentés).
- Az adatbázis sima SQLite-fájl, a PC-n Pythonból is megnyitható (a zárt bejegyzések tartalma ott is titkosított).
- **v1.0 → v1.1 frissítés:** az első induláskor az app előbb mentést készít, majd kiegészíti az adatbázist (sorok, típus, színek). A meglévő bejegyzések változatlanok maradnak.

## Xiaomi beállítások (fontos az értesítésekhez!)
Az app Android-beállításaiban (⚙️ → 🔔 Engedélyek → „Az app Android-beállításai”):
- **Akkumulátor:** „Nincs korlátozás”
- **Automatikus indítás:** bekapcsolva
- **Értesítések:** engedélyezve, a „Emlékeztetők” csatorna hanggal

Különben a HyperOS/MIUI elnémíthatja vagy késleltetheti az értesítéseket.

## Megosztás
A böngészőben vagy a galériában a **Megosztás → Norbi-Jegyzet** menüvel linket, szöveget vagy egy/több képet küldhetsz. Egy kis ablakban választod ki az oldalt, és hogy **új bejegyzés** legyen belőle, vagy egy **meglévőhöz** kerüljön. A linkek a 🔗 részbe, a szöveg a jegyzetbe, a képek a 🖼 részbe kerülnek.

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
