# TrainingLog V2

Statische HTML/CSS/JavaScript-app met Firebase Authentication en Firestore.
Bestaand cloudpad `trainingLogs/{uid}` en revisieprotocol behouden. De v2-app leest bestaande v1-back-ups/cloudpayloads en bewaart historie als afzonderlijke snapshots (dagnaam, oefening, eenheid, eerder geregistreerde waarden). Oude per-set waarden worden niet verzonnen.

## Functionaliteit

- Registratie, inloggen, uitloggen, wachtwoordherstel en eigen profiel/instellingen.
- Persoonlijke trainingsdagen aanmaken, bewerken, dupliceren, verwijderen en oefeningen ordenen. Bestaande alternatieven/optionele oefeningen blijven ondersteund.
- 78 standaardoefeningen, categorieën/subcategorieën, zoekfunctie, persoonlijke oefeningen en tags.
- Per-set registratie van gewicht/reps of tijd/afstand; beoordelingen, vorige resultaten, gepland/advies, overgeslagen oefeningen.
- Strategie A (gewicht), B (reps), C (sets), D (double progression), E (vast gewicht, sets of reps), F (handmatig). Geen automatische verhoging bij onvoldoende uitvoering; cardio/tijd/afstand blijft handmatig. Standaard gewichtsstap 2,5 kg, maxima per oefening instelbaar. Gecombineerd verhoogt eerst reps binnen het bereik en daarna het gewicht; bij verhogen resetten sets/reps naar basis. Historie per geplande oefenings-ID; dupliceren creëert nieuwe IDs.
- Historie direct corrigeren (ook per set voor nieuwe registraties), datum aanpassen, individueel of volledig verwijderen na bevestiging. Adviezen en aantallen/volume worden opnieuw afgeleid. Oude samenvattingen worden niet als exacte per-set volume geïnterpreteerd.

## Testen

Node 22 aanbevolen; geen dependencies voor de model- en mock-DOM-tests:
```sh
npm test
```
Deze tests controleren v1-migratie, snapshotbehoud, strategieën en limieten, correcties, overslaan, profiel en lokale accountisolatie. De mock-DOM is geen echte browser; hij test geen live Firebase-netwerk, CSS of e-mail.

### Afzonderlijke Firebase-emulator (geen productie)

Installeer lokaal een onderling compatibele versie van Firebase CLI, Firebase JS SDK en rules-unit-testing; bijvoorbeeld via `npm install --no-save --package-lock=false firebase@12.19.0 firebase-tools @firebase/rules-unit-testing@5.0.2 playwright`. Gebruik de vereiste Java-versie voor de emulator. De exacte SDK- en CLI-compatibiliteit moet bij installatie worden gecontroleerd. Voer uitsluitend vanuit deze checkout uit:
```sh
npx firebase-tools emulators:exec --config firebase.emulator.json --project demo-traininglog --only firestore "node tests/firestore.rules.test.cjs"
```
Voor browseracceptatie, start de lokale emulators en in een tweede terminal een statische server:
```sh
npx firebase-tools emulators:start --config firebase.emulator.json --project demo-traininglog --only auth,firestore
python -m http.server 8000 --bind 127.0.0.1
```
Open uitsluitend http://127.0.0.1:8000/?emulator=1 . De app toont een expliciete testmarkering, gebruikt demo-traininglog, en weigert emulatormodus op externe hosts. Op localhost wordt de verbinding met productie geweigerd als de parameter ontbreekt. Op externe hosts is de emulatormodus geblokkeerd. Gebruik een apart browserprofiel, uitsluitend fictieve gegevens. E-mailacties kunnen lokaal in de Auth-emulator worden geïnspecteerd. De lokale caches zijn per project en UID, niet versleuteld; gebruik aparte browserprofielen op gedeelde apparaten.

### Acceptatie en vrijgave (productie nog niet uitgevoerd)

- Test de regels met de emulator: A/B mogen alleen eigen documenten ophalen of aanpassen; directe SDK-aanroepen voor een andere UID, anonieme toegang, lijsten en ongeldige enveloppen moeten falen. De regels kunnen de inhoud van de JSON-string niet individueel valideren.
- Test beide accounts in een echte mobiele en desktopbrowser: registreren, login, reset, logout, schemabeheer, eigen oefeningen, sessies, skip, correcties, annuleren, dubbele datum, cardio, strategieën A–F, offline lokale wijzigingen, conflictsituaties met twee tabbladen, import tijdens accountwisseling, grens van documentgrootte.
- Controleer de huidige Firebase SDK-laadbaarheid en actieve Authentication-configuratie, herstelmail en Firestore-regels. Hostingconfiguratie is niet beschikbaar vanuit deze repository.
- Controleer de huidige Firestore-regels van alle andere collecties vóór eventueel samenvoegen met de voorgestelde regels; deze regels zijn **niet geïnstalleerd in productie**.
- Maak een volledige Firestore-back-up en exporteer op elk apparaat het oorspronkelijke JSON-bestand, zeker bij niet-gesynchroniseerde wijzigingen. De oorspronkelijke lokale sleutel `trainingslog.v1` blijft onaangeroerd en wordt nooit automatisch aan een nieuw account gekoppeld.
- Migreer eerst op een testkopie met gecontroleerde back-up. Log daarna uitsluitend met het eigen bestaande Firebase-account in. De app haalt het eigen v1-clouddocument op en migreert in geheugen/lokale opslag; pas bij expliciete lokale wijzigingen gaat v2 naar de cloud. Controleer aantallen, datums, gewichten, beoordelingen en schema’s vóór vrijgave. Als alleen lokale gegevens bestaan, importeer uitsluitend de eigen gecontroleerde back-up en bevestig de eerste upload. Overschrijf geen conflicterende versies zonder back-up.
- Een v2-clouddocument wordt niet door de oude v1-client begrepen: stop gebruik van de oude client voor een eventuele uitrol en behoud een terugrolback-up. Niet alle historisch toegestane, maar onlogische v1-waarden (zoals omgekeerde herhalingsranges of extreem hoge sets) worden door het strengere v2-model geaccepteerd; bij afwijzing blijft het bronbestand onaangeroerd, herstel op een kopie vóór import.
- Firestore bewaart per gebruiker één document; maximaal circa 950 kB payload. Dat is een beperking van de bestaande architectuur. Voor verdere schaalvergroting migreren naar afzonderlijke sessiedocumenten na afzonderlijk ontwerp/test.
- Geen productie-deploy, merge of Firebase-regelwijziging totdat alle bovengenoemde controles en een gecontroleerde migratie zijn afgerond.

## Besluiten en beperkingen

Conservatieve progressielogica: gewichtsverhoging alleen bij aantoonbaar voldoende prestatie; vaste-gewichtstrategieën blijven op ingesteld gewicht; dubbele progressie bouwt eerst reps op. Er is maximaal één trainingssessie per geplande dag per kalenderdatum, net als in v1. Een gedeelde browser is geen veiligheidsgrens tegen personen met toegang tot ontwikkelaarstools. Het oorspronkelijke opdrachtbestand eindigt midden in de voorbeeldtabel van hoofdstuk 8; eventuele ontbrekende vervolgvereisten zijn niet geïmplementeerd.

De ontwikkelbranch blijft een concept. De model-, mock-DOM-, synchronisatie-, emulator- en Chromium-tests zijn uitgevoerd met fictieve gegevens. De productieacceptatie, echte e-mailbezorging, controle van de actieve regels en migratie van de echte trainingshistorie staan nog open.

De GitHub Actions-workflow `isolated-acceptance.yml` gebruikt een afzonderlijk demo-project en Chromium op twee schermformaten; voert geen deployment uit. De rules-test-SDK is Firebase 12.19.0 wegens de peer-dependency van rules-unit-testing 5.0.2; de browsertest gebruikt de bestaande CDN-SDK 13.3.0.

## Bevestigd testresultaat

[GitHub Actions-run 48066623003](https://github.com/michonkoen/trainingslog/actions/runs/48066623003) — geslaagd, codecommit `35f1eb206f64ca815adb8443f928ff595acfd7e2`.

| Testgroep | Geslaagde asserties |
|---|---:|
| Model/progressie | 32 |
| UI (mock DOM) | 33 |
| Cloudsynchronisatie (mock SDK) | 20 |
| Firestore-regels (emulator) | 19 |
| Chromium desktop/mobiel (emulator) | 56 |
| V1-migratie, conflict en cardio (Chromium/emulator) | 26 |
| Totaal | 186 |

De browser-tests blokkeerden onverwachte externe netwerkverzoeken; uitsluitend de Firebase CDN-SDK en lokale demo-emulators waren toegestaan. De tests verifiëren o.a. eigenaarsisolatie, herstelmailverzoek, historiecorrectie, behoud van oude snapshots, export, revisieconflicten, cardio, en blokkering van onleesbare lokale gegevens. Werkelijke bezorging van e-mail, fysieke mobiele apparaten en productieconfiguratie zijn niet getest. De lokale onleesbare kopie wordt geblokkeerd en kan als oorspronkelijk bestand worden gedownload; herstel vereist een gecontroleerde kopie. Geen merge/deploy. GitHub Pages is ingeschakeld; de exacte publicatiebron is nog te controleren.

## V2.1 — Overzicht

Read-only dashboard per account, default on sign-in. Periods 30/90/365 days or all; first vs last observed performance, per scheduled exercise and unit; missing legacy per-set cardio is excluded. Epley estimates for completed sets of 1–10 reps (legacy summary uses low end of reps range); temporary body weight input only, cleared on account switch/reload. Distance includes all registered distance activities, not just running. Today's suggestion follows the existing weekday/index convention, not a calendar. No schema, Firebase, storage-key or sync-protocol change.
