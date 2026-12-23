# Privatnost pre objave

Ovo je tehnički pregled za osobu koja objavljuje sajt. Primena propisa zavisi od
stvarne obrade i publike. Proveri obaveštenje pre javnog puštanja u rad i pri promeni hostinga.

## 1. Uređaj i izbor korisnika

[Zakon o elektronskim komunikacijama, član 160, st. 4–5](https://www.parlament.gov.rs/upload/archive/files/lat/pdf/zakoni/13_saziv/302-23%20lat..pdf#page=107)
obuhvata upis i pristup podacima u terminalnoj opremi. Domet pravila prevazilazi kolačiće.
Za dobrovoljno čuvanje liste za sledeću posetu sajt traži izričit izbor.
Kada ne postoji zapis, traka pri dnu stranice nudi „No thanks” i „Allow”.
Točak radi i bez odluke. Korišćenje sajta ne predstavlja pristanak.
Bez pristanka nema upisa, pa se pitanje ponavlja pri sledećem otvaranju.
Pamćenje može da se uključi i isključi u podešavanjima.
Glavni točak i /what-should-i-do koriste jedan zapis za izbor pamćenja, podešavanja,
glavnu listu i nedavne grupe. Pri prelasku između njih oznaka #wheel sprečava ponovno
prikazivanje trake i ne daje saglasnost. Točak aktivnosti se otvara sa osam predloga.
Izmene aktivnosti ostaju na stranici, a završena vrtnja dodaje listu u zajedničke
grupe samo ako je pamćenje uključeno. Ne postavlja poseban identifikator za odbijanje.
Isključivanje pamćenja uklanja taj zapis. Čuvaju se samo izbor korisnika, popunjene
opcije glavne liste i broj ponavljanja svake opcije, način unosa, broj kopija, trajanje okretanja, zvuk, tema i nedavne grupe, bez roka isteka.
Nakon vrtnje čuva se do 10 grupa sa ukupno 300 unosa. Promena redosleda i uklanjanje
izvučene opcije ne stvaraju nove grupe. Grupe se brišu odvojeno od liste i podešavanja.
Poslednjih 50 ishoda ostaje samo u memoriji otvorene stranice. Pri učitavanju
ispravnog starog zapisa prethodni ishodi se uklanjaju bez prikazivanja ako
pregledač dozvoljava upis.

[Zakon o zaštiti podataka o ličnosti, čl. 3, 4, 15 i 23](https://www.paragraf.rs/propisi/zakon_o_zastiti_podataka_o_licnosti.html)
razlikuje ličnu i kućnu upotrebu od drugih obrada. Proceni posebno podatke posetilaca
javnog sajta. Nemoj pretpostaviti da je celokupan rad javno dostupnog servisa lična
upotreba samo zato što se veza šalje prijateljima. Izbor pamćenja sam za sebe ne
daje dozvolu za obradu podataka o drugim ljudima u bilo koju svrhu.

Stranice sa objašnjenjem verovatnoće i privatnosti mogu da pročitaju isti zapis radi primene teme.
Točak na `/yes-no` ima dve zadate opcije i pet kopija. Ne čita niti menja lokalno skladište.
Podešavanja i do 50 ishoda ostaju samo u memoriji do ponovnog učitavanja.

## 2. Posetioci iz EU

Proveri gde je rukovalac osnovan, da li nudi uslugu ljudima u EU ili prati njihovo
ponašanje u EU. Sama dostupnost sajta iz EU nije dovoljna da pokaže ciljano nuđenje.
Pogledaj [GDPR, član 3 i uvodne odredbe 23 i 32](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/).
Kada je primenljiv, proveri i obaveštavanje po članu 13. Ne oslanjaj se na unapred
označeno polje kao pristanak. Posebno proveri nacionalna pravila koja primenjuju
član 5(3) Direktive o privatnosti i elektronskim komunikacijama na ciljnim tržištima.
[EDPB smernice 2/2023](https://www.edpb.europa.eu/documents/guideline/guidelines-22023-on-technical-scope-of-art-53-of-eprivacy-directive_en)
objašnjavaju njihov tehnički domet.

## 3. Provera stvarne konfiguracije

- Objavi na zasebnom poreklu (protokol, domen i port). Druge aplikacije na istom
  poreklu mogu da pristupe istom lokalnom skladištu.
- U čistom profilu prati mrežne zahteve, zaglavlja Set-Cookie, kolačiće i skladište.
  Ponovi proveru posle unosa, izvlačenja, uključivanja pamćenja, ponovne posete i brisanja.
  Proveri i da li otvaranje i korišćenje /yes-no ostavlja ranije sačuvan zapis nepromenjen.
  Imena se ne smeju pojaviti u URL-u, zahtevima ili dnevnicima.
- Proveri stvarne rokove i lokacije obrade mrežnih zapisa, ugovor, primaoce, eventualne
  međunarodne prenose i bezbednosne funkcije. Na primer, [Cloudflare opisuje kolačiće
  za određene režime zaštite](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/).
  Ne obećavaj da ceo domen nema kolačiće na osnovu samog izvornog koda aplikacije.
- Dopuni javno obaveštenje proverenim podacima o rukovaocu, kontaktom i načinom
  ostvarivanja prava, svrhama, pravnim osnovima, čuvanjem i primaocima podataka gde je
  potrebno. Za nedoumice traži pravnu procenu konkretne obrade.
- Proveri da li objavljena stranica prikazuje ime rukovaoca iz promenljive
  `PUBLIC_OPERATOR_NAME` i adresu za kontakt. Ime je javno na sajtu.
  Po završetku zahteva i potrebne prepiske obriši poruke, odgovore i priloge iz Gmail-a
  osim ako zakon nalaže duže čuvanje.
  Proveri primenu [člana 23 ZZPL](https://www.parlament.gov.rs/upload/archive/files/lat/pdf/zakoni/2018/2959-18-lat.pdf#page=12),
  osnov obrade zahteva i prepiske, rok brisanja u Gmail-u i uslove prenosa kod pružalaca usluga.
- Proveri [izveštaje o greškama mreže](https://developers.cloudflare.com/network-error-logging/)
  i da li Cloudflare poštuje [no-transform](https://developers.cloudflare.com/web-analytics/get-started/).
  Pregledaj i isporučeni HTML i mrežne zahteve, čak i ako je umetnuta skripta blokirana.

## 4. Slične usluge

[Wheel of Names](https://wheelofnames.com/faq/saving) opisuje automatsko lokalno čuvanje
i mogućnost izbora između datoteke i oblaka. [Picker Wheel](https://pickerwheel.com/terms-and-conditions/)
opisuje lokalno čuvanje za neregistrovane posetioce. Njihova praksa ne utvrđuje pravni
osnov za ovaj sajt. Wheel of Misery koristi samo opciono lokalno pamćenje, bez naloga,
slanja liste i čuvanja u oblaku.
