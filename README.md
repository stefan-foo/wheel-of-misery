# Wheel of Misery

Statički točak za izvlačenje imena i drugih opcija. Sve funkcije su na početnoj stranici.
Engleski interfejs, bez paketa, instalacije ili koraka za izgradnju.

## Lokalno

Iz korena projekta pokreni `python -m http.server 8000 --bind 127.0.0.1 --directory public`
i otvori [lokalni pregled](http://127.0.0.1:8000/). Koristi HTTP zbog JavaScript modula.
Za testove sa Node.js 24 pokreni `node --test`.

## Izvlačenje

Dodirni bilo koji deo točka. Za novo izvlačenje dodirni ga ponovo. Trajanje je u podešavanjima.
Zvuk je podrazumevano uključen i čuje se tek pri okretanju točka. Isključi ga preko zvučnika u zaglavlju.

- Prva poseta počinje praznim poljem. Unesi bar dve opcije ili nalepi više redova u jedno polje.
  Lepljenje zamenjuje izabrani red. Sačuvana prazna lista ostaje prazna pri ponovnoj poseti.
- Pritisni Enter za sledeći red, a Done ili Escape za izlaz iz uređivanja.
  Backspace iz praznog reda prelazi na kraj prethodne opcije. Prazni redovi ne učestvuju.
  Lista prima do 200 redova sa najviše 120 znakova po opciji. Kada su polja preuska za natpise, izabrani tekst se i dalje prikazuje na sredini.
- Svaki popunjeni red ima jednaku šansu. Namerno ponovljeni redovi daju imenu više šansi.
  Ponavljanja množe sva polja jednako i automatski mešaju raspored.
- Izbor koristi Web Crypto sa odbacivanjem viška uzoraka. Točak usporava do tačke unutar izabranog polja.
  Podrazumevano traje šest sekundi. Uz sistemsko smanjeno kretanje rezultat je odmah vidljiv.
- Dodir na × uz rezultat ili na označenom redu briše sve istoimene redove i njihova polja, bez obzira na veličinu slova.
- Pamćenje u pregledaču je opciono. Detalji su u [obaveštenju o privatnosti](public/privacy.html).

### Kako se bira polje

Za N polja prihvata se tačno najveći umnožak N koji staje u 2³² mogućih vrednosti
iz [crypto.getRandomValues](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues).
Uzorak iz preostalog raspona se odbacuje i uzorkovanje se ponavlja. Svaki ostatak pri
deljenju sa N zato ima jednak broj prihvaćenih vrednosti. Isti postupak bira indekse
pri mešanju po algoritmu Fisher–Yates. Ishod je izabran pre animacije. Prethodni
rezultat, trajanje i broj isporučenih kadrova ne menjaju izbor. Isti ishod može se ponoviti.

## Cloudflare

Objavi samo sadržaj direktorijuma `public`. Za [Cloudflare Pages](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)
izaberi granu `main`, bez okvira, komandu `exit 0` i izlazni direktorijum `public`.
Pravila za statičke odgovore su u [public/_headers](public/_headers).
Nema funkcija, baze, promenljivih okruženja ni ugrađenog domena.

Pre objave proveri konfiguraciju hostinga, evidenciju zahteva, bezbednosne kolačiće i eventualno
ubacivanje skripti. Ostavi analitiku isključenom. Uskladi obaveštenje sa stvarnom obradom,
uključujući identitet i kontakt rukovaoca, svrhe, pravne osnove, primaoce i prenose,
rokove čuvanja i način ostvarivanja prava gde je primenljivo.
Proveri [smernice Poverenika](https://poverenik.rs/zastita-podataka/obaveze-rukovaoca/).
Pregledaj HTTP zaglavlja i probaj izvlačenje i brisanje na konačnom domenu.
Vidi [provere privatnosti](PRIVACY.md).

## Licenca

[MIT](LICENSE)
