import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import express from "express";

const PORT = 8443;
const CERT_PATH = "./certs/fullchain.pem";
const KEY_PATH = "./certs/privkey.pem";
const PUBLIC_DIR = "./public";

// Check that certs exist
if (!fs.existsSync(CERT_PATH) || !fs.existsSync(KEY_PATH)) {
  console.error("TLS certificates not found.");
  console.error("Run: mkcert -key-file certs/privkey.pem -cert-file certs/fullchain.pem dev.yona.local");
  process.exit(1);
}

const app = express();

// Serve static files from public/
app.use(express.static(PUBLIC_DIR, {
  // Serve .json files with correct content-type
  setHeaders: (res, filePath) => {
    if (filePath.endsWith(".json")) {
      res.setHeader("Content-Type", "application/json");
    }
  }
}));

// Create HTTPS server
const server = https.createServer(
  {
    key: fs.readFileSync(KEY_PATH),
    cert: fs.readFileSync(CERT_PATH),
  },
  app
);

server.listen(PORT, () => {
  console.log(`HTTPS server running at https://dev.yona.local:${PORT}`);
  console.log(`DID document: https://dev.yona.local:${PORT}/.well-known/did.json`);
});

