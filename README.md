# Dart Game Hub

Web-App zum Mitzählen beim Dart: **Killer**, **501** (auch 301/701), **Cricket** (Cut Throat)
und **Limbo**. Spieler und laufendes Spiel werden im Browser gespeichert.
Die Treffererkennung per Handy-Kamera ist noch in Arbeit.

## Entwicklung

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Tests der Spiellogik und des Stores
npm run lint
npm run typecheck
npm run build      # prüft Typen und baut nach docs/
```

`docs/` ist der fertige Build und wird mit eingecheckt. Der Basispfad ist `/Dart/`
(siehe `vite.config.ts`).

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/games/<spiel>/logic.ts` | Spielregeln als reine Funktionen |
| `src/games/<spiel>/*Setup.tsx`, `*Game.tsx` | Einstellungen und Spielansicht |
| `src/games/logic.ts` | Verzeichnis aller Spielregeln (nutzt der Store) |
| `src/games/registry.ts` | Verzeichnis aller Spielansichten (nutzen Menü und Routing) |
| `src/store/appStore.ts` | Spielstand, Undo, Speicherung |
| `src/pages`, `src/lib` | Kamera und Verbindung zum Handy |

### Neues Spiel hinzufügen

1. `GameType` in `src/games/types.ts` ergänzen.
2. `src/games/<spiel>/logic.ts` mit `create` und `processHit` schreiben.
3. Setup- und Spielansicht anlegen.
4. In `src/games/logic.ts` und `src/games/registry.ts` eintragen. Fehlt etwas, meldet es TypeScript.
