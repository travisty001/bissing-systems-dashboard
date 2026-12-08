# Unified Roku relay

Runs locally on Omar (port 8787), not on GitHub Pages. Provides the existing room remote and arcade frontend. The former 8788 relay is retired. Node.js 22+; no package install required.

Set ROKU_CONFIG to the absolute path of a private JSON file (chmod 600); never commit it. Required keys: guestAddress (local IPv4 on a /24 guest subnet), authorizedTailnetPeer (authorized client IPv4), tailnetAddress (server tailnet IPv4), rooms (array of objects with token, name, ip and deviceId). Use the original room tokens to preserve QR URLs.

Run node server.mjs, or use the existing user systemd service with ROKU_CONFIG set. Health: /health. The app checks room identity before sending commands. Never expose the relay to the public internet.
