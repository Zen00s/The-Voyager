# The Voyager – Design

**Ziel:** Nach dem Tod des Enderdrachen öffnet sich ein riesiges schwarzes Loch am End-Himmel. Dahinter wartet der stärkste Boss des Spiels: hart, aber besiegbar.

**Ansätze:** (A) Arena weit draußen im End – gewählt, stabil und ohne experimentelle Einstellungen. (B) Eigene Dimension – verworfen, startet leer und ist je nach Version experimentell. (C) Kampf auf der Hauptinsel – verworfen, man geht nicht wirklich „hinein“.

**Ablauf**
1. Drache stirbt, 10 Sekunden später wächst das Loch bei x=64, y=130, z=0.
2. Darunter zieht ein Lichtstrahl Spieler hoch (Schleichen verhindert das). Berührung = Eintritt.
3. Arena bei x=500, y=100, z=500: runde Plattform (Radius 44, Platz für vier Spieler), acht Säulen als Deckung. Wer herunterfällt, wird mit Schaden zurückgeholt.
4. Sieg: Ausgangsportal führt zur Hauptinsel, das Loch bleibt offen. Jeder neue Drachen-Sieg bringt den Voyager zurück.
5. Sind 10 Sekunden lang keine lebenden Spieler in der Arena, setzt sich der Kampf zurück.

**Boss:** 1200 Leben (2× Wither auf „Schwer“, 6× Drache), höchstens 60 Schaden pro Treffer. Streitkolben machen keinen Schaden, der Schlag trifft den Angreifer. Aussehen nach Vorlage des Nutzers.

| Phase | Leben | Angriffe |
|---|---|---|
| 1 The Entity (Größe 1) | 1200–841 | Splitter (3 Varianten), Teleport-Schlag, Sog + Druckwelle, Sprungangriff, Kometen-Ansturm |
| 2 The Star (Größe 1,3) | 840–361 | zusätzlich Singularitäten, Sternenregen, Splitter-Spirale, Laser |
| 3 The Void (Größe 1,65) | 360–0 | zusätzlich Supernova (hinter Säulen verstecken), zweiter Laser |

Jeder Angriff kommt einmal dran, bevor sich einer wiederholt; manchmal folgen zwei direkt aufeinander.

**Verwandlung:** Je Gestalt eigenes Modell nach der Vorlage des Nutzers, größere Trefferfläche und 10 % bzw. 20 % mehr Schaden (nur die Supernova trifft mit mehr als 19). Bei jedem Wechsel bricht nach zwei Sekunden Warnung der Inselrand weg (Radius 44 → 40 → 36, stellenweise tiefer); Ausgang und Säulenfüße bleiben stehen. Beim nächsten Kampf ist die Insel wieder ganz.

**Finale:** Der tödliche Treffer startet eine Kamerafahrt von etwa 18 Sekunden (Schleichen überspringt sie): Er krümmt sich, Licht bricht aus ihm, er steigt auf, stürzt in sich zusammen und explodiert; ein letzter Stern kehrt an den Himmel zurück. Er ist dabei unverwundbar, Spieler sind geschützt, Beute und Sieg kommen mit der Explosion.

**Himmel:** Ein von innen bemalter Würfel (`build/sky.js`, Entity `arena_sky`) schwebt über der Arenamitte in der Luft, verdeckt nur in der Arena den normalen End-Himmel und wechselt mit der Gestalt.

**Kamerafahrten:** beim Öffnen des Lochs und beim ersten Betreten je Loch, mit Schleichen überspringbar.

**Voyager-Kern:** Wirft ein kleines schwarzes Loch, 12 Sekunden Abklingzeit. Schleichen + Benutzen wechselt den Modus (je Spieler gespeichert). *Mobs:* saugt 3 Sekunden Monster ein und tötet sie; Wither, Drache, Wächter und Großer Wächter nehmen 60 Schaden. *Block-Bombe:* reißt Blöcke im Umkreis von 6 heraus und explodiert dann (Stärke 7, TNT hat 4). Truhen, Obsidian und Grundgestein werden nicht eingesaugt; in der Arena gesperrt.

**Story:** Fünf Ruinen der Sterndeuter in der Oberwelt (Sternwarte, Startplatz, Krater, Steinkreis, Statue) und ein Monolith im End, jeweils mit einem Buchfragment. Zusammen erzählen die sechs Bücher, wie jeder Angriff funktioniert (Zuordnung in `build/story-texts.js`). Höchstens eine je 320×320 Blöcke, nur auf natürlichem, nicht zu steilem Gelände. Nachts (13000–23000) fällt dafür ein sichtbarer Stern vom Himmel; beim Einschlag entsteht die Ruine, höchstens ein Stern pro Minute (`scripts/story.js`).

**Klang und Stimmung:** Eigene Musik (Ankunft und je Phase eine Schleife, gemeinsames Leitmotiv mit Tritonus) und eigene Effekte, alles erzeugt von `build/audio.mjs`. Leichter dunkler Nebel je Phase; beim Phasenwechsel 4 Sekunden Dunkelheit, dazu selten Flüstern hinter dem Spieler und Herzschlag ab 4 Herzen. Nach dem Sieg Stille.

## Prinzessin Elaria (ab 2.2.0)

Letzte Tochter der Sterndeuter. Erscheint jedem Spieler einmal (auch in bestehenden Welten), sobald er in der Oberwelt an der Oberfläche steht und sich umsieht: Kamerafahrt von 31 Sekunden, 62 Blöcke über dem Boden in einem Himmelswürfel, mit Trugbildern von The Voyager und dem König. Schleichen überspringt; danach stehen die drei Aufgaben im Chat. `scripts/princess.js`, Modell und Gesten `build/princess.js`, Prüfung `build/test-princess.mjs`. Noch einmal ansehen: `/scriptevent voyager:prinzessin`.

## Nach dem Sieg und Sternenausrüstung (ab 2.1.0)

**Schwarzes Loch:** Bleibt nach dem Sieg über The Voyager offen und führt auf die stille Insel. Den Voyager selbst ruft erst ein neuer Enderdrachen-Sieg zurück.

**Sternenstahl:** 4 bis 6 in jeder Ruine, 8 vom Voyager. Rezepte in `build/packs.js`, Bilder in `build/gear.js`, Boni in `scripts/gear.js`. Alles ist unzerstörbar und verzauberbar.
- *Sternenklinge* (+20 Schaden; Netherit-Schwert +8): 2 Sternenstahl, 1 Netheritbarren.
- *Void-Klinge* (+32): Beute vom Voyager oder 4 Sternenstahl, 4 Nethersterne, 1 Netheritbarren.
- *Sternenrüstung* (Schutz wie Netherit): je Teil 10 % mehr eigener Schaden, auch mit Bogen und Kern, und 8 % weniger Schaden durch die Bosse. Höchstens 60 je Treffer gegen Bosse gilt weiter.

## Der König des Multiversums (ab 2.0.0)

**Beschwörung:** Voyager-Kern in die Mitte, 8 Nethersterne außen → Königssiegel. Es wirkt nur auf der Insel des besiegten Voyager. Benutzen (auf freier, ebener Fläche, höchstens 32 Blöcke von der Mitte) startet eine Kamerafahrt von etwa 10 Sekunden; danach steht dort ein Portal. Es bleibt offen, bis der König besiegt ist; immer nur eines zur gleichen Zeit.

**Schauplatz:** Eigene leere Dimension `voyager:multiverse` (Ersatz: die Leere im Ende, falls die Anmeldung scheitert). Insel mit Radius 44, acht Farbfeldern, acht Säulen als Deckung und acht gläsernen Universen; eigener Himmel je Gestalt (`build/king-sky.js`).

**Kampf:** 3000 Leben, höchstens 60 Schaden je Treffer, Streitkolben prallt ab. Einstellungen oben in `scripts/king.js`.
- *Weltenweber* (3000–1800): acht Universen, jedes ein Angriff (Feuer, Sonne, Gift, Schwerkraft, Frost, Sturm, Leere, Zeit). Je 150 Schaden zerbricht eines; sein Angriff fällt weg, der König wird schneller.
- *Das Auge* (1800–900): Blick, kreisende Strahlen, „Schau weg!“ (Lider zu = unverwundbar), Tränen, Druckwellen.
- *Multiversum* (900–0): beide verschmolzen, alle Universen zurück, dazu der Kollaps: nur hinter einer Säule überlebt man, danach ist er 4 Sekunden erschöpft.

**Ursteine (ab 2.2.0):** Ab dem Auge ist jeder zweite Angriff ein Urstein, sie kreisen sichtbar über seiner Krone. Phase 2: Raum (er springt, Portale feuern quer durch deinen Platz), Zeit (Zurückspulen, dann Zeitstopp mit Splitterring), Seele (Witherskelette, Eiswanderer, Diener, Lohen; höchstens 8, verschwinden nach 45 Sekunden). Phase 3 zusätzlich: Macht (jedes zweite Feld bricht auf), Geist (drei Trugbilder, nur beim echten König ist es sicher), Realität (Mauern aus Glas mit einer Lücke).

**Finale:** Kamerafahrt von etwa 20 Sekunden, dann bringt ein Portal zurück zum Ort der Beschwörung. Beute: Multiversum-Kern (wie der Voyager-Kern, größer und mit 6 statt 12 Sekunden Abklingzeit, dritter Modus: Strahl über 48 Blöcke mit 150 Schaden, Bosse 60) und 8 Nethersterne.

**Mehrspieler:** `node build/test-multi.mjs [Startzahl]` spielt alles mit vier Spielern, die sterben, das Spiel verlassen und wiederkommen (`CHAOS=0.004` = sehr viele Abbrüche). Angriffe auf Spielergruppen zählen einmal je Gruppe (`groups` in `scripts/king.js`), überlappende Einschläge treffen jeden nur einmal.

**Prüfen:** `node build/test-king.mjs` (mit `ersatz` ohne eigene Dimension). Test-Befehl im Spiel: `/scriptevent voyager:king`.

**Nicht enthalten:** Bücher über den König.

## Welten, Palast und neue Bosse (ab 3.0.0)

Wünsche: neue Bosse, alle verschieden, je mit Kamerafahrt und detailreich; Palast, Weltensplitter, Handschuh, Beute je Spieler, Stärke nach Spielerzahl, Albtraum-Modus, Sternensturm. **Nicht:** Flügel, Bogen, Spitzhacke, Begleiter. Alles im Überleben erreichbar, keine Befehle nötig.

- **Sternenkompass** (Rezept) → **Sternenpalast** (`palace.js`) in `voyager:multiverse`: Händler, Trophäen, Tore zu allen neuen Bossen. Nach Elarias Befreiung steht sie dort.
- **Tore:** Sternenwächter (sofort) → Thalassor, Gott der Gezeiten (nach dem Wächter) → acht Weltensplitter (nach The Voyager) → verdorbene Elaria (nach dem König) → Erster Stern (geheim: alles besiegt und alle sechs Buchfragmente mitgebracht).
- **Grundgerüst** `engine.js`: Arena bauen, Eintritt, Kamerafahrt, Kampf (Generator-Angriffe), Absturz, Zurücksetzen, Finale, Beute je Spieler, Rückweg. Jeder Boss ist eine Datei mit Angriffen.
- **Orte** (x, z): König −500/−500, Wächter −500/500, Thalassor 500/−500, Elaria 0/700, Erster Stern 0/−700, Palast 700/0, Splitter um −750/0.
- **Splitter:** Parkour → Reihenfolge-Rätsel → Schatz und Wächter. Jeder besiegte Wächter nimmt dem König 75 Leben.
- **Albtraum:** hergestelltes Albtraumherz benutzen schaltet den Modus für die Welt ein oder aus (nicht während eines Kampfs) → alle Bosse sind härter und lassen Albtraumsplitter fallen (acht davon um die Void-Klinge = Albtraumklinge).

- **Bodenzeichen (ab 3.1.0):** `node build/fx.js VoyagerRP` erzeugt Texturen und Partikel. In den Skripten: `telegraph` (Runenkreis füllt sich), `impact`, `surge` (Druckwelle), `cataclysm` (große Entladung) aus `lib.js`.
- **Befehle (ab 3.0.3):** `/voyager:debug` (Operator, Tore und Standbilder, `voyager:switches`), `/patchnotes` (jeder; Texte in `build/patchnotes.js`, bei jeder Version ergänzen).

## Globus, Mensch und Der Namenlose (ab 3.2.0)

Wunsch: Nach dem Ersten Stern steht im Palast ein Globus der Minecraft-Welt. Ein gewöhnlicher Mensch verteidigt ihn und nimmt alle Bosse nacheinander an, danach wartet riesig und fast unschlagbar Der Namenlose.

- **Globus** (`globe.js`, Palastmitte): schleichen = berühren. Erst Mensch, dann Der Namenlose, danach Menü für Sieger (`voyager:won_above`): Tageszeit, Wetter, Monster in der Oberwelt aus (`voyager:no_monsters`), Reisen, noch einmal kämpfen. Wer gegen den Namenlosen verliert, muss den Menschen nicht wiederholen.
- **Mensch** (`human.js`, 700/700): 14 Gestalten in `FORMS`, jede mit Modell, Musik und Angriffen des echten Bosses. `S.look` in `engine.js` ist die aktuelle Gestalt, `frail` verkürzt ihr Leben, der Balken startet trotzdem voll. The Voyager und der König haben hier eigene Angriffe.
- **Der Namenlose** (`above.js`, 700/−700): Arena = seine offene Hand. 8000 Leben, Gesicht nimmt 40 %, die Hand am Boden vollen, gebrochen doppelten Schaden. Die Hand ist ein eigenes Wesen (`one_hand`) und gibt Treffer weiter.
- **Bauen:** Modelle `build/above.js`, Texte `build/above-texts.js`, Himmel 6 und 7, Musik `above`. **Prüfen:** `node build/test-above.mjs human|above|globe [Spieler]` und `node build/test-chaos.mjs human|above`.
- Der Name des letzten Bosses gilt seit 3.2.1; im Code heißt er `the_one` (Wesen) und `above` (Kampf).

## Sprache (ab 3.3.0)

`/settings` (`settings.js`): Jeder Spieler wählt Deutsch oder Englisch, gespeichert in `voyager:lang` am Spieler; ohne Wahl gilt die Sprache von Minecraft. `build/packs.js` schreibt dafür jeden `voyager.`-Text zusätzlich als `de.voyager.…` und `en.voyager.…` in beide Sprachdateien, `speak` in `lib.js` wählt den passenden. **Texte deshalb nur über `hud`, `chat`, `title` und in Menüs `t(key, p)` ausgeben.** Bücher und Gegenstandsnamen kann das Spiel nicht je Spieler umstellen. Der Name am Lebensbalken kommt aus `minecraft:boss` → `name` und ist fest deutsch (`build/packs.js`); fehlt er, zeigt Minecraft „Unbekannt“.

## Spielanfang (ab 3.4.0)

`scripts/early.js`, Modelle `build/early.js`, Texte `build/early-texts.js`, Prüfung `build/test-early.mjs`.

**Sternschnuppen:** Nachts alle 2 bis 3 Minuten eine, 30 bis 58 Blöcke entfernt; wer sie sieht, wartet gemeinsam auf die nächste. Sie verändert keine Blöcke. In den ersten 30 Sekunden 3 Meteoreisen, danach 1, für jeden im Umkreis von 12 Blöcken. Sofort testen: `/scriptevent voyager:schnuppe`.

**Krater-Ausrüstung:** Eisenrezepte mit einem Meteoreisen je Teil. Schwert +7 (hält 780 Schläge), Rüstung 17 Punkte und 4 % weniger Schaden durch Bosse je Teil. Nutzt sich ab, Reparatur mit Meteoreisen.

**Altar der Zählung:** Ein Wesen, weil das Paket keine eigenen Blöcke hat. Anklicken oder daneben schleichen = Auftrag, schlagen = abbauen. Fortschritt je Spieler in `voyager:quest` (1 bis 4 = läuft, 5 = alle geschafft). Der Tempel im Nether folgt, siehe `docs/konzepte/Nether-und-Early-Game.md`.

**Orvan, der Zähler (ab 3.5.0):** `scripts/orvan.js`, Prüfung `build/test-orvan.mjs`. Ab dem dritten Auftrag nachts am Altar mit 2 Meteoreisen rufen (Oberwelt, freier Himmel), höchstens ein Kampf gleichzeitig. 200 Leben, ab der Hälfte Phase 2. Außerhalb des Lichts zählen Treffer nur 20 %; jeder Lichtkreis hält 3 Treffer je Mitspieler. Seine Angriffe sind normale Angriffe, Rüstung hilft also. Sind alle 30 Sekunden weg, verschwindet er. Der Preis steht als `voyager:orvan_paid` beim Spieler und kommt ohne Sieg immer ins Inventar zurück. Die Beute gibt es beim letzten Treffer, nicht erst nach der Szene. Beute je Sieg: Sternenlinse, 3 Sternenstahl, 4 Meteoreisen. Sofort testen: `/scriptevent voyager:orvan`.
