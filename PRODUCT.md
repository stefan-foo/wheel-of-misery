# Wheel of Misery

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Statički HTML, CSS i JavaScript za Cloudflare Pages, bez uvođenja paketa.

## Users

Ljudi koji na telefonu ili računaru zajedno biraju jedno ime ili opciju.

## Product Purpose

Glavni točak počinje praznom listom. Točak aktivnosti se otvara sa osam
predloga koji se mogu menjati. Oba dele podešavanja i istoriju grupa uz
pristanak korisnika. Točak Yes or No uvek ima pet parova istih opcija. Posle unosa bar dve opcije,
dodir bilo kog dela točka pokreće izvlačenje.

## Operating Context

Učesnici gledaju isti ekran. Ishod mora da se vidi i sa udaljenosti.

## Capabilities and Constraints

Unos red po red ili lepljenjem, ponavljanje i mešanje polja,
precizno zaustavljanje i uklanjanje izabrane opcije. Pamćenje je izbor
korisnika. Aplikacija ne šalje imena serveru.

## Pravilo za sve sadašnje i buduće točkove

Koristi zajednički `mountSpinner` iz `public/assets/spinner.js`. Prvo se bira
polje, a tek zatim `landingOffset` određuje gde će se pokazivač zaustaviti
unutar njega. Prva i poslednja desetina polja dobijaju po 20% zaustavljanja,
a srednjih 80% polja preostalih 60%. Pravilo važi za dodir, klik, tastaturu,
ručno okretanje u oba smera i smanjeno kretanje. Ne menja šanse opcija.

## Brand Commitments

Wheel of Misery. Engleski interfejs. Kompaktan i originalan izgled.

## Accessibility & Inclusion

Čitljivi nazivi i za samo dve opcije, rad tastaturom, vidljiv fokus
i podrška za smanjeno kretanje.
