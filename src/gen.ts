import * as ed from "@noble/ed25519";
import { base58btc } from "multiformats/bases/base58";
import fs from "node:fs";
import path from "node:path";

// Parse --did argument
function parseArgs(): string {
  const args = process.argv.slice(2);
  let did = "did:web:dev.yona.local";
  
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--did" && args[i + 1]) {
      did = args[i + 1];
      break;
    }
  }
  return did;
}

// Convert did:web to file path
// did:web:dev.yona.local → public/.well-known/did.json
// did:web:dev.yona.local:foo:bar → public/foo/bar/did.json
function didToFilePath(did: string): string {
  const prefix = "did:web:";
  if (!did.startsWith(prefix)) {
    throw new Error(`Invalid did:web DID: ${did}`);
  }
  
  const remainder = did.slice(prefix.length);
  const parts = remainder.split(":");
  
  // First part is the host (we ignore it for path purposes)
  const pathParts = parts.slice(1);
  
  if (pathParts.length === 0) {
    // Host-only DID: did:web:dev.yona.local
    return "public/.well-known/did.json";
  } else {
    // Path DID: did:web:dev.yona.local:foo:bar → public/foo/bar/did.json
    return `public/${pathParts.join("/")}/did.json`;
  }
}

// Multibase encode Ed25519 public key
// Multicodec prefix for Ed25519 public key is 0xed01
function encodePublicKeyMultibase(publicKey: Uint8Array): string {
  // Multicodec prefix for ed25519-pub: 0xed (237 in decimal)
  // Varint encoding of 0xed is [0xed, 0x01]
  const multicodecPrefix = new Uint8Array([0xed, 0x01]);
  const prefixedKey = new Uint8Array(multicodecPrefix.length + publicKey.length);
  prefixedKey.set(multicodecPrefix);
  prefixedKey.set(publicKey, multicodecPrefix.length);
  
  // Base58btc multibase prefix is 'z'
  return base58btc.encode(prefixedKey);
}

async function main() {
  const did = parseArgs();
  console.log(`Generating DID document for: ${did}`);
  
  const filePath = didToFilePath(did);
  console.log(`Output path: ${filePath}`);
  
  // Generate Ed25519 keypair
  const privateKey = ed.utils.randomPrivateKey();
  const publicKey = await ed.getPublicKeyAsync(privateKey);
  
  // Encode public key as multibase
  const publicKeyMultibase = encodePublicKeyMultibase(publicKey);
  
  // Build DID document
  const didDocument = {
    "@context": ["https://www.w3.org/ns/did/v1"],
    id: did,
    verificationMethod: [
      {
        id: `${did}#key-1`,
        type: "Ed25519VerificationKey2020",
        controller: did,
        publicKeyMultibase: publicKeyMultibase,
      },
    ],
    authentication: [`${did}#key-1`],
    assertionMethod: [`${did}#key-1`],
    service: [
      {
        id: `${did}#messaging`,
        type: "DIDCommMessaging",
        serviceEndpoint: "https://dev.yona.local/api/didcomm",
      },
    ],
  };
  
  // Ensure output directory exists
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  
  // Write DID document
  fs.writeFileSync(filePath, JSON.stringify(didDocument, null, 2));
  console.log(`DID document written to: ${filePath}`);
  
  // Persist keys to secrets/
  fs.mkdirSync("secrets", { recursive: true });
  fs.writeFileSync("secrets/ed25519-privkey.hex", Buffer.from(privateKey).toString("hex"));
  fs.writeFileSync("secrets/ed25519-pubkey.hex", Buffer.from(publicKey).toString("hex"));
  console.log("Keys written to secrets/ed25519-privkey.hex and secrets/ed25519-pubkey.hex");
  
  console.log("\nDID Document:");
  console.log(JSON.stringify(didDocument, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

