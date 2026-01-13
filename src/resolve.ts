// Resolver test script for did:web
// Resolves a did:web DID by computing the URL and fetching from https://dev.yona.local:8443

// Allow self-signed/local certs for dev testing
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const BASE_URL = "https://dev.yona.local:8443";

// Convert did:web to URL path
// did:web:dev.yona.local → /.well-known/did.json
// did:web:dev.yona.local:foo:bar → /foo/bar/did.json
function didToUrlPath(did: string): string {
  const prefix = "did:web:";
  if (!did.startsWith(prefix)) {
    throw new Error(`Invalid did:web DID: ${did}`);
  }
  
  const remainder = did.slice(prefix.length);
  const parts = remainder.split(":");
  
  // First part is the host (we use it to verify but not for path)
  const pathParts = parts.slice(1);
  
  if (pathParts.length === 0) {
    return "/.well-known/did.json";
  } else {
    return `/${pathParts.join("/")}/did.json`;
  }
}

interface VerificationMethod {
  id: string;
  type: string;
  controller: string;
  publicKeyMultibase?: string;
}

interface DIDDocument {
  "@context": string[];
  id: string;
  verificationMethod: VerificationMethod[];
  authentication?: string[];
  assertionMethod?: string[];
  service?: unknown[];
}

async function main() {
  const did = process.argv[2];
  
  if (!did) {
    console.error("Usage: pnpm resolve -- <did>");
    console.error("Example: pnpm resolve -- did:web:dev.yona.local");
    process.exit(1);
  }
  
  console.log(`Resolving DID: ${did}`);
  
  const urlPath = didToUrlPath(did);
  const fullUrl = `${BASE_URL}${urlPath}`;
  console.log(`Fetching: ${fullUrl}`);
  
  try {
    const response = await fetch(fullUrl);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const doc: DIDDocument = await response.json();
    
    console.log("\nDID Document:");
    console.log(JSON.stringify(doc, null, 2));
    
    // Validation
    console.log("\n--- Validation ---");
    
    // Check doc.id matches the DID
    if (doc.id === did) {
      console.log(`✓ doc.id matches DID`);
    } else {
      console.error(`✗ doc.id mismatch: expected "${did}", got "${doc.id}"`);
      process.exit(1);
    }
    
    // Check that ${did}#key-1 exists in verificationMethod
    const keyId = `${did}#key-1`;
    const keyExists = doc.verificationMethod?.some((vm) => vm.id === keyId);
    
    if (keyExists) {
      console.log(`✓ verificationMethod contains ${keyId}`);
    } else {
      console.error(`✗ verificationMethod missing ${keyId}`);
      process.exit(1);
    }
    
    console.log("\n✓ Resolution and validation successful!");
    
  } catch (err) {
    console.error("Resolution failed:", err);
    process.exit(1);
  }
}

main();

