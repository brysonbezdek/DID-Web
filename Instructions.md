# Local did:web sandbox (dev.yona.local → 127.0.0.1) — build + run instructions

This sets up a standards-aligned did:web test DID that resolves via HTTPS to a DID Document you host locally. The DID is `did:web:dev.yona.local` and it resolves to `https://dev.yona.local/.well-known/did.json`. Your machine serves that file over HTTPS on port 8443, and you map `dev.yona.local` to `127.0.0.1` in `/etc/hosts`. You use a locally trusted TLS cert via mkcert so typical DID resolvers / fetch libraries accept it.

## Preconditions

You are on macOS. You have Node.js 18+ and pnpm installed.

You will install mkcert (for a trusted local certificate) and then trust its local CA once on your machine.

## Step 1 — Map the hostname to localhost

Edit `/etc/hosts` (requires sudo) and add this line:

`127.0.0.1 dev.yona.local`

Confirm it resolves:

`ping -c 1 dev.yona.local`

It should resolve to `127.0.0.1`.

## Step 2 — Create a trusted local TLS cert for dev.yona.local

Install mkcert (Homebrew):

`brew install mkcert nss`

Initialize mkcert trust store (one-time):

`mkcert -install`

From your project folder, create a `certs/` directory and generate a cert:

`mkdir -p certs`
`mkcert -key-file certs/privkey.pem -cert-file certs/fullchain.pem dev.yona.local`

You now have:
`certs/fullchain.pem`
`certs/privkey.pem`

## Step 3 — What to tell Cursor to build (copy/paste this section into Cursor)

Build a Node.js TypeScript project that implements a local did:web sandbox for `did:web:dev.yona.local` served from my laptop via HTTPS.

Functional requirements:
The HTTPS server listens on port 8443 and uses TLS cert files at `./certs/fullchain.pem` and `./certs/privkey.pem`. The server statically serves files from `./public`.

The server must serve a DID document at the did:web canonical path for the host DID:
Request `GET /.well-known/did.json` returns the JSON file at `public/.well-known/did.json`.

Also support path DIDs (optional but easy): `did:web:dev.yona.local:foo:bar` maps to `GET /foo/bar/did.json` and should serve from `public/foo/bar/did.json`.

Provide a generator script that creates a throwaway Ed25519 keypair and writes a valid W3C DID document for a provided did:web DID.
The generator must:
1) accept `--did` (default `did:web:dev.yona.local`)
2) derive the correct output file path:
   - `did:web:dev.yona.local` → `public/.well-known/did.json`
   - `did:web:dev.yona.local:foo:bar` → `public/foo/bar/did.json`
3) generate an Ed25519 keypair (use `@noble/ed25519`)
4) encode the public key into `publicKeyMultibase` with base58btc multibase (use `multiformats` if possible)
5) write the DID document JSON with:
   - `@context`: `["https://www.w3.org/ns/did/v1"]`
   - `id`: the DID
   - `verificationMethod`: array with a single entry:
     - `id`: `${did}#key-1`
     - `type`: `"Ed25519VerificationKey2020"`
     - `controller`: the DID
     - `publicKeyMultibase`: the multibase string
   - `authentication`: [`${did}#key-1`]
   - `assertionMethod`: [`${did}#key-1`]
Optionally include a `service` array with one entry:
   - `id`: `${did}#messaging`
   - `type`: `"DIDCommMessaging"` (or `"Messaging"`)
   - `serviceEndpoint`: `"https://dev.yona.local/api/didcomm"` (placeholder)

Persist the private key only for local testing. Write it to `./secrets/ed25519-privkey.hex` (hex) and the public key to `./secrets/ed25519-pubkey.hex`. Add `secrets/` to `.gitignore`.

Provide a resolver test script that resolves a did:web DID by converting it to the correct URL and fetching it from `https://dev.yona.local:8443/...` (note: for local testing we terminate TLS on 8443). It should:
1) accept a DID argument
2) compute the did:web URL path:
   - host DID → `/.well-known/did.json`
   - path DID → `/<segments>/did.json`
3) fetch with Node’s fetch API from `https://dev.yona.local:8443` + that path
4) print the DID document
5) validate that `doc.id` equals the DID and that `${did}#key-1` exists in `verificationMethod`.

Project requirements:
Use TypeScript with a minimal build/run workflow. Provide scripts:
- `pnpm dev` starts the HTTPS server
- `pnpm gen -- --did did:web:dev.yona.local` generates the DID doc + keys
- `pnpm resolve -- did:web:dev.yona.local` fetches and validates resolution

Implementation details:
Use a small HTTPS static server (Express is fine, or Node https + serve-static). Make sure it serves exactly the JSON file bytes for `/.well-known/did.json`. Do not invent extra endpoints beyond the optional service placeholder.

Deliverables:
Create these files:
- `package.json` with scripts and deps
- `tsconfig.json`
- `src/server.ts`
- `src/gen.ts`
- `src/resolve.ts`
- `.gitignore`
- `README.md` explaining how to run everything on macOS with mkcert and /etc/hosts.

## Step 4 — After Cursor generates the project, run these commands

From the project root:

`pnpm i`

Generate the DID document:

`pnpm gen -- --did did:web:dev.yona.local`

Start the HTTPS server:

`pnpm dev`

In another terminal, resolve it:

`pnpm resolve -- did:web:dev.yona.local`

You should see the DID document printed and validation pass.

## Step 5 — Sanity check with curl (optional)

Because this is a local mkcert cert, curl may still need `-k` depending on your trust store:

`curl -k https://dev.yona.local:8443/.well-known/did.json`

You should get the JSON back.

## Notes about correctness (don’t skip)

did:web is defined as HTTPS on the origin derived from the DID. This test matches that model except for the port (8443), which is purely a local dev convenience. In real deployment you’d terminate TLS on 443 and serve the same paths. For learning, the important parts are: the DID string encodes the host, the resolver fetches a deterministic URL, and the DID document contains keys and endpoints—not “identity proof”.

This setup is intentionally disposable. Do not reuse the keypair for anything beyond this local test. Do not treat this DID as a stable identifier.
