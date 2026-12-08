# TrainingLog

Statische HTML/CSS/JavaScript-app met Firebase Authentication en Firestore.
Bestaand v1 JSON-formaat en documentpad `trainingLogs/{uid}` behouden.

## Conceptwijziging: eerste fase

- Historie direct aanpassen (datum, gewicht, sets, reps, beoordeling), individuele oefeningen of hele sessies verwijderen na bevestiging. De laatste oefening verwijderen verwijdert de sessie.
- Progressie wordt afgeleid van de laatste geldige eerdere sessie; er is geen aparte adviescache.
- Registratie en wachtwoordherstel via Firebase; lokale data per Firebase-UID; scherm en concepttraining worden gewist bij accountwisseling.
- Firestore-regels beperken toegang tot het eigen document. **Niet automatisch in productie geïnstalleerd.** Clientcache is niet versleuteld; gebruik aparte browserprofielen op gedeelde apparaten.

## Migratie / releaseblokkers

1. Exporteer vóór uitrol op elk gebruikt apparaat een JSON-back-up van het bestaande log, zeker bij niet-gesynchroniseerde wijzigingen. De oorspronkelijke `trainingslog.v1` sleutel blijft onaangeroerd; hij wordt niet automatisch aan een nieuw account gekoppeld.
2. Maak ook een Firestore-back-up en controleer bestaande regels in het Firebase-project. Vergelijk met `firestore.rules`; voeg eigenaarregels toe zonder bestaande benodigde regels voor andere collecties te overschrijven. Test met Firebase Emulator of testproject vóór productie. Activeer e-mail/wachtwoord en herstelmail in Authentication.
3. Log in met het bestaande Firebase-account. De app haalt het eigen bestaande cloud-document op. Vergelijk historie met back-up. Als cloudgegevens ontbreken of achterlopen, importeer uitsluitend je eigen gecontroleerde back-up. Synchronisatie vraagt bij een eerste upload expliciete toestemming. Het bestaande conflictprotocol blijft van toepassing.
4. Maak twee testaccounts. Controleer dat A noch B elkaars document kan lezen of schrijven (ook via directe SDK-aanroepen), dat uitloggen het scherm wist en dat een tweede account geen oude data ziet. Test import tijdens accountwisseling, offline wijzigingen, refresh, conflicten en herstelmail.
5. Test historische correctie, datumconflict, annuleren, verwijderen laatste oefening en progressie na verwijderen. Controleer mobiel en desktop.
6. Merge/deploy pas na succesvolle stagingtests. Hostinginstellingen konden niet vanuit de repository worden vastgesteld. Geen productiegegevens gewijzigd door deze branch.

Nog niet geïmplementeerd: schema-editor, oefeningenbibliotheek, per-set registratie, cardio-eenheden, individuele strategieën A–F, uitgebreid profiel/instellingen, en onafhankelijke historische snapshots bij schemawijziging. De app blijft voor nieuwe gebruikers afhankelijk van JSON-import. Firebase-rules en functionele tests moeten nog op een testproject worden uitgevoerd.
