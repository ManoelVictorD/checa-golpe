import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/checa-golpe/',
  plugins: [
    // Sem este plugin, o Tailwind v4 não gera NENHUMA classe utilitária:
    // o CSS final sai só com @font-face/preflight e o site fica sem estilo
    // (o build passa, o CI passa, mas a interface nasce quebrada — a lição
    // do "HTTP 200 + CI verde ≠ funcionando" é verificar visualmente).
    tailwindcss(),
    react(),
    VitePWA({
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'],
      manifest: {
        background_color: '#ffffff',
        description:
          'Checa-Golpe — protetor contra golpes para leigos: cola o link ou a mensagem e descobre se é golpe, em linguagem simples. Offline, grátis, sem conta.',
        display: 'standalone',
        icons: [
          {
            purpose: 'any',
            sizes: '192x192',
            src: 'icons/icon-192.png',
            type: 'image/png',
          },
          {
            purpose: 'any',
            sizes: '512x512',
            src: 'icons/icon-512.png',
            type: 'image/png',
          },
          {
            purpose: 'maskable',
            sizes: '512x512',
            src: 'icons/maskable-512.png',
            type: 'image/png',
          },
        ],
        lang: 'pt-BR',
        name: 'Checa-Golpe',
        short_name: 'Checa-Golpe',
        // Share target: o usuário compartilha a mensagem suspeita direto do
        // WhatsApp, SMS ou e-mail para o app (Android e iOS). O texto chega
        // como parâmetro de URL e o app já abre com o campo preenchido.
        share_target: {
          action: '/checa-golpe/',
          enctype: 'application/x-www-form-urlencoded',
          method: 'GET',
          params: {
            text: 'texto',
            title: 'titulo',
            url: 'link',
          },
        },
        start_url: '/checa-golpe/',
        theme_color: '#b91c1c',
      },
      registerType: 'autoUpdate',
      workbox: {
        // A29: o service worker só pré-cacheia o shell e os assets públicos
        // versionados (com hash). Nenhuma resposta de API, nenhum dado de
        // usuário e nenhum conteúdo colado entra no cache — as checagens
        // são 100% locais e o histórico vive só no IndexedDB do aparelho.
        globIgnores: [
          '**/*-cyrillic-*.woff2',
          '**/*-greek-*.woff2',
          '**/*-vietnamese-*.woff2',
        ],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // O PWA instalado nunca fica preso num build velho.
        skipWaiting: true,
      },
    }),
  ],
});
