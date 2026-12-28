# Sending songs from the laptop to the phone

1. Laptop: open `/sync`. It shows a QR code.
2. Phone: open UncleMelo from the Home Screen, tap the gear, "Get songs from my laptop", and scan.
3. Laptop: choose songs or a folder.

- The QR holds a random secret. Both sides use it to meet in a Supabase Realtime room (`src/sync/relay.ts`, no tables) and swap two encrypted messages.
- Songs then go straight from one device to the other over the same Wi-Fi (WebRTC). They never touch a server.
- If the phone locks or drops off, it reconnects by itself and carries on. Songs already there are skipped and nothing is overwritten.
- `src/sync/sink.worker.ts` does the saving, because iPhone only lets a worker write to the app's storage reliably.
