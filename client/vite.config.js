import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            },
            {
              name: 'i18n-vendor',
              test: /node_modules[\\/](i18next|react-i18next)[\\/]/,
            },
            {
              name: 'icons-vendor',
              test: /node_modules[\\/]lucide-react[\\/]/,
            },
            {
              name: 'network-vendor',
              test: /node_modules[\\/](axios|socket\.io-client|engine\.io-client|@socket\.io)[\\/]/,
            },
            {
              name: 'locale-en',
              test: /src[\\/]i18n[\\/]locales[\\/]en\.json$/,
            },
            {
              name: 'locale-hi',
              test: /src[\\/]i18n[\\/]locales[\\/]hi\.json$/,
            },
            {
              name: 'locale-kn',
              test: /src[\\/]i18n[\\/]locales[\\/]kn\.json$/,
            },
            {
              name: 'locale-ta',
              test: /src[\\/]i18n[\\/]locales[\\/]ta\.json$/,
            },
          ],
        },
      },
    },
  },
});
