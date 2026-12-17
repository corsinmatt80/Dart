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
Spieler und Spiel wie gewohnt einrichten, dann im Spiel auf „Mit der Kamera dieses Handys spielen“
tippen. Vor dem Start muss das Board leer sein. Nach dem Ziehen ist der Nächste dran; nicht gesehene
Darts zählen als daneben (bei Limbo 25 Punkte, deshalb gelb). Gelbe Felder stecken nah am Draht oder
waren verdeckt: antippen und bei Bedarf korrigieren. Lokal wird jeder Wurf samt Korrektur
gespeichert und lässt sich danach über „Würfe prüfen“ bestätigen.

**Geteilte Würfe:** Auf der veröffentlichten Seite bleiben die Bilder auf dem Handy. Über „Würfe
teilen“ entsteht eine ZIP-Datei; am Mac unter `#/aufnahmen` mit „Geteilte Würfe öffnen“ einlesen.

`training-data/` ist von Git ausgeschlossen, weil darauf Privates zu sehen sein kann.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/games/<spiel>/logic.ts` | Spielregeln als reine Funktionen |
| `src/games/<spiel>/*Setup.tsx`, `*Game.tsx` | Einstellungen und Spielansicht |
| `src/games/logic.ts` | Verzeichnis aller Spielregeln (nutzt der Store) |
| `src/games/registry.ts` | Verzeichnis aller Spielansichten (nutzen Menü und Routing) |
| `src/store/appStore.ts` | Spielstand, Undo, Speicherung |
| `src/vision` | Board finden, Felder berechnen, neue Darts bemerken (ohne DOM, getestet) |
| `src/camera` | Kamera-Seiten: ausrichten, aufnehmen, markieren |
| `tools` | Vite-Plugins: Aufnahmen speichern, QR-Code |
| `src/pages`, `src/lib` | Bisherige Kamera-Anbindung über den Desktop |

### Neues Spiel hinzufügen

1. `GameType` in `src/games/types.ts` ergänzen.
2. `src/games/<spiel>/logic.ts` mit `create` und `processHit` schreiben.
3. Setup- und Spielansicht anlegen.
4. In `src/games/logic.ts` und `src/games/registry.ts` eintragen. Fehlt etwas, meldet es TypeScript.
