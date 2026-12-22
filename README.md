# Dart Game Hub

Web-App zum Mitzählen beim Dart: **Killer**, **501** (auch 301/701), **Cricket** (Cut Throat)
und **Limbo**. Spieler und laufendes Spiel werden im Browser gespeichert.
Die Treffererkennung per Handy-Kamera ist noch in Arbeit.

## Entwicklung

```bash
npm install
npm run dev        # Entwicklungsserver
npm run dev:phone  # wie dev, aber im WLAN und per https fürs Handy (zeigt QR-Code)
npm test           # Tests der Spiellogik und des Stores
npm run lint
npm run typecheck
npm run build      # prüft Typen und baut nach docs/
```

`docs/` ist der fertige Build und wird mit eingecheckt. Der Basispfad ist `/Dart/`
(siehe `vite.config.ts`).

## Kamera am Handy testen

Die automatische Erkennung ist im Aufbau und nur im Entwicklungsserver sichtbar.

1. Mac und iPhone ins gleiche WLAN, dann `npm run dev:phone` starten.
2. QR-Code scannen. Safari warnt einmalig vor dem selbst erstellten Zertifikat:
   „Details einblenden“ → „öffne diese Website“.
3. Handy aufstellen, **Kamera starten**, prüfen, ob die gelbe 20 auf der 20 liegt.
4. **Aufnahme starten** und werfen. Bei jedem Ton liegt ein Bild in `training-data/` auf dem Mac.
5. **Markieren**: auf jedem Bild die Dartspitze antippen. Das geht auch am Mac (`npm run dev`,
   dann `http://localhost:5173/Dart/#/aufnahmen`). Der gelbe Kreis zeigt, was die Automatik findet.
   „Stimmt genau“ nur drücken, wenn er wirklich auf dem Einstich sitzt, sonst selbst antippen.

**Spielen mit Kamera (alle vier Spiele, Testversion, auch auf der veröffentlichten Seite):**
Spieler und Spiel einrichten, dann „Mit Kamera spielen“ antippen. Das Kamerabild ist nur beim
Ausrichten zu sehen, danach zeigt das Handy den Spielstand im Stil des Spiels. Vor dem Start muss
das Board leer sein. Nach dem Ziehen ist der Nächste dran; nicht gesehene Darts zählen als daneben
(bei Limbo 25 Punkte, deshalb gelb). Gelbe Felder stecken nah am Draht oder waren verdeckt:
antippen und bei Bedarf korrigieren. Lokal wird jeder Wurf samt Korrektur gespeichert und lässt sich
danach über „Würfe prüfen“ bestätigen.

Das Gerät darf hochkant oder quer stehen. Ist die Ausrichtungssperre an, liest die App die Lage aus
dem Zahlenring; stimmt sie nicht, beim Ausrichten im Bild auf die 20 tippen.

**Geteilte Würfe:** Auf der veröffentlichten Seite bleiben die Bilder auf dem Handy. Über „Würfe
teilen“ entsteht eine ZIP-Datei; am Mac unter `#/aufnahmen` mit „Geteilte Würfe öffnen“ einlesen.

`training-data/` ist von Git ausgeschlossen, weil darauf Privates zu sehen sein kann.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/games/<spiel>/logic.ts` | Spielregeln als reine Funktionen |
| `src/games/<spiel>/*Setup.tsx`, `*Game.tsx` | Einstellungen und Spiel ohne Kamera |
| `src/games/<spiel>/*Board.tsx` | Spielstand im Stil des Spiels, mit und ohne Kamera |
| `src/styles/global.css` | Farben und Schrift je Spiel (`data-world`) und gemeinsame Bausteine |
| `src/games/logic.ts` | Verzeichnis aller Spielregeln (nutzt der Store) |
| `src/games/registry.ts` | Verzeichnis aller Spielansichten (nutzen Menü und Routing) |
| `src/store/appStore.ts` | Spielstand, Undo, Speicherung, Sprache |
| `src/hooks/useT.ts`, `src/lib/i18n.ts` | Deutsch/Englisch: Texte stehen direkt im Code als `t('Deutsch', 'English')` |
| `src/vision` | Board finden, Felder berechnen, neue Darts bemerken (ohne DOM, getestet) |
| `src/camera` | Kamera-Seiten: ausrichten, aufnehmen, markieren |
| `tools` | Vite-Plugins: Aufnahmen speichern, QR-Code |
| `src/remote` | Handy filmt, Laptop zeigt an: Verbindung über PeerJS (WebRTC), Spielstand auf beiden Geräten gleich |

### Neues Spiel hinzufügen

1. `GameType` in `src/games/types.ts` ergänzen.
2. `src/games/<spiel>/logic.ts` mit `create` und `processHit` schreiben.
3. Setup, Spielansicht und `*Board.tsx` anlegen, dazu `Motif.tsx`, `GameBoard.tsx` und die Farben in `global.css`.
4. In `src/games/logic.ts` und `src/games/registry.ts` eintragen. Fehlt etwas, meldet es TypeScript.
5. Alle Texte zweisprachig schreiben: `t('…', '…')` in Komponenten, `text('…', '…')` für Ansagen in den Regeln.
