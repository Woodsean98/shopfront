# Shopfront mobile app

The app for iPhone and Android, built with Expo.

```bash
cp .env.example .env   # then add your Supabase URL and anon key
npm install
npx expo start         # scan the QR code with Expo Go
npm run typecheck
```

Screens live in `src/app` (one file per screen), the four main tabs in `src/screens`, shared code in `src/lib` and `src/components`. Full setup: [../../docs/SETUP.md](../../docs/SETUP.md).
