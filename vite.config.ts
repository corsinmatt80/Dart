import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { recordingsPlugin } from './tools/recordingsPlugin'
import { phoneQrPlugin } from './tools/phoneQrPlugin'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // `npm run dev:phone`: im WLAN erreichbar und per https, sonst gibt iOS die Kamera nicht frei
  const phone = mode === 'phone'
  return {
    base: '/Dart/',
    plugins: [react(), recordingsPlugin(), ...(phone ? [basicSsl(), phoneQrPlugin()] : [])],
    server: {
      port: 5173,
      host: phone,
      open: !phone,
      // Aufnahmen sind kein Quellcode: kein Neuladen, wenn eine dazukommt
      watch: { ignored: ['**/training-data/**'] }
    },
    build: {
      outDir: 'docs',
      assetsDir: 'assets',
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]'
        }
      }
    }
  }
})
