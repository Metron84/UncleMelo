# UncleMelo Direct Sync

No music is uploaded. WebRTC is configured without STUN or TURN servers, and the connection details are exchanged locally through two QR codes (or manually). This avoids additional infrastructure and is intended for compatible devices on the same network. Open the installed iPhone app to use its existing local library, not a separate browser tab. Keep both screens awake. A new transfer skips already present paths/sizes and never replaces filename conflicts. Resume is at file boundaries. Camera access is optional.

Third-party QR code libraries are vendored to avoid CDN requests: qrcode-generator by Kazuhiko Arase (MIT), jsQR by Cozmo (Apache-2.0). Original licenses are in src/sync/vendor. jsQR's UMD wrapper was adapted for ESM.

Test on a real iPhone before large transfers; browser storage quotas, Wi-Fi client isolation, local WebRTC compatibility and background suspension can affect reliability.
