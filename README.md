# The Voyager

Boss-Add-on für **Minecraft Bedrock** (ab 1.26.40), komplett im Überleben spielbar.

![Globus, Mensch und Der Namenlose](docs/bilder/3.2-Globus-Mensch-Namenloser.png)

## Installieren
Die `.mcaddon`-Datei der [neuesten Version](https://github.com/Zen00s/The-Voyager/releases/latest) herunterladen, doppelt anklicken und beide Pakete in der Welt aktivieren.

## So geht es los
1. Nachts zu den Sternschnuppen laufen: Aus Meteoreisen entstehen Kraterschwert, Kraterrüstung und der Altar der Zählung mit den ersten Aufträgen. Dort rufst du später nachts Orvan, den Zähler, den ersten Mini-Boss.
2. Nach großen fallenden Sternen suchen, dort steht eine Ruine mit Sternenstahl.
3. Vier Sternenstahl um einen Kompass legen: Der Sternenkompass bringt dich in den Sternenpalast.
4. Der Chat nennt immer das nächste Ziel.

Im Spiel: `/settings` stellt Deutsch oder Englisch ein, `/patchnotes` zeigt alle Neuerungen, `/voyager:debug` (Operator) schaltet Tore und Standbilder.

## Ordner
- `VoyagerBP`, `VoyagerRP`: Verhaltens- und Ressourcenpaket
- `build`: erzeugt JSON, Modelle, Bilder und Musik; dazu die Tests. `build/audio.mjs` braucht das npm-Paket `wasm-media-encoders`.
- `docs`: Vorschaubilder und Konzeptzeichnungen
- [DESIGN.md](DESIGN.md): wie alles aufgebaut ist

## Neue Version (Windows, Git Bash, Node)
1. Nummer in `build/packs.js` erhöhen, Neuerungen in `build/patchnotes.js` und `VoyagerBP/scripts/patchnotes.js` eintragen.
2. `bash build/test-all.sh` startet alle Tests.
3. `bash build/pack.sh` baut die `.mcaddon`-Datei. Sie kommt auf GitHub unter „Releases“, nicht ins Projekt.

Kein offizielles Minecraft-Produkt, nicht mit Mojang oder Microsoft verbunden.
