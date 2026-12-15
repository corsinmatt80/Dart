import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      'docs',
      'dist',
      // Kamera/CV ist noch in Arbeit und wird vorerst nicht geprüft
      'src/pages',
      'src/lib/connection.ts',
      'src/lib/dartDetector.ts',
      'src/lib/dartGeometry.ts',
      'src/lib/opencv.ts',
      'src/components/CameraCapture.tsx',
      'src/hooks/useCameraHits.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  }
);
