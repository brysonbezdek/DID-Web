# did:web Local Sandbox

A local `did:web` sandbox for testing DID mechanics. Serves `did:web:dev.yona.local` via HTTPS on port 8443.

## Prerequisites

- macOS
- Node.js 18+
- pnpm

## Setup

### 1. Map hostname to localhost

Edit `/etc/hosts` (requires sudo):

```bash
sudo nano /etc/hosts
```

Add this line:

```
127.0.0.1 dev.yona.local
```

Verify:

```bash
ping -c 1 dev.yona.local
# Should resolve to 127.0.0.1
```

### 2. Create trusted local TLS cert

Install mkcert:

```bash
brew install mkcert nss
```

Initialize trust store (one-time):

```bash
mkcert -install
```

Generate cert for dev.yona.local:

```bash
mkdir -p certs
mkcert -key-file certs/privkey.pem -cert-file certs/fullchain.pem dev.yona.local
```

### 3. Install dependencies

```bash
pnpm install
```

## Usage

### Generate DID document

```bash
pnpm gen -- --did did:web:dev.yona.local
```

This creates:
- `public/.well-known/did.json` - the DID document
- `secrets/ed25519-privkey.hex` - private key (hex)
- `secrets/ed25519-pubkey.hex` - public key (hex)

For path DIDs:

```bash
pnpm gen -- --did did:web:dev.yona.local:foo:bar
# Creates public/foo/bar/did.json
```

### Start the HTTPS server

```bash
pnpm dev
```

Server runs at `https://dev.yona.local:8443`

### Resolve a DID

In another terminal:

```bash
pnpm resolve -- did:web:dev.yona.local
```

### Test with curl

```bash
curl -k https://dev.yona.local:8443/.well-known/did.json
```

## How did:web works

1. DID string encodes the host: `did:web:dev.yona.local`
2. Resolver converts to URL: `https://dev.yona.local/.well-known/did.json`
3. Fetch returns a DID Document containing keys and service endpoints

Path DIDs work similarly:
- `did:web:dev.yona.local:foo:bar` → `https://dev.yona.local/foo/bar/did.json`

## Notes

- Port 8443 is a local dev convenience; production would use port 443
- The keypair is disposable—do not reuse for anything beyond testing
- This DID is not a stable identifier

