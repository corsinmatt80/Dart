import { spawn } from 'node:child_process';
import qrcode from 'qrcode-terminal';
import type { Plugin } from 'vite';

/** Zeigt beim Start einen QR-Code, um die App auf dem Handy zu öffnen. */
export function phoneQrPlugin(): Plugin {
  return {
    name: 'dart-handy-qr',
    apply: 'serve',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        // Schläft der Mac ein, kann das Handy nichts mehr speichern
        if (process.platform === 'darwin')
          spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' })
            .on('error', () => console.warn('  Achtung: Der Mac kann während der Aufnahme einschlafen.'))
            .unref();
        // Vite füllt resolvedUrls erst nach diesem Ereignis
        setTimeout(() => {
          const urls = server.resolvedUrls?.network ?? [];
          const url = urls.find((u) => /\/\/(192\.168|10)\./.test(u)) ?? urls[0];
          if (!url) {
            console.log('\n  Keine Netzwerkadresse gefunden. Ist der Mac im WLAN?\n');
            return;
          }
          const target = `${url}#/kamera`;
          console.log(`\n  Mit dem iPhone scannen (gleiches WLAN):\n  ${target}\n`);
          qrcode.generate(target, { small: true });
          console.log(
            '  Beim ersten Mal warnt Safari vor dem Zertifikat:\n' +
              '  „Details einblenden“ → „öffne diese Website“. Das ist hier in Ordnung,\n' +
              '  weil die Seite von deinem eigenen Mac kommt.\n'
          );
        }, 300);
      });
    },
  };
}
