const express = require("express");
const https = require("https");
const fs = require("fs");
const { X509Certificate } = require("crypto");

const app = express();
const backendHostname = "backend.vault-demo.svc.cluster.local";
const backendCA = fs.readFileSync("/etc/demo-ca/ca-chain.crt");
const clientCert = fs.readFileSync("/etc/frontend-client-tls/tls.crt");   // [VSO]
const clientKey = fs.readFileSync("/etc/frontend-client-tls/tls.key");    // [VSO]

function frontendDetails() {
  const cert = new X509Certificate(clientCert);
  return {
    subject: cert.subject,
    issuer: cert.issuer,
    serialNumber: cert.serialNumber,
    validFrom: cert.validFrom,
    validTo: cert.validTo
  };
}

function backendDetails(cert) {
  return {
    subject: cert.subject,
    issuer: cert.issuer,
    serialNumber: cert.serialNumber,
    validFrom: cert.valid_from,
    validTo: cert.valid_to
  };
}

// One mTLS call to the backend; returns status, body and the backend's certificate.
function callBackend(path) {
  return new Promise((resolve, reject) => {
    const request = https.get({
      hostname: backendHostname,
      path,
      agent: false,
      ca: backendCA,
      cert: clientCert,
      key: clientKey,
      timeout: 10000
    }, response => {
      const peer = response.socket.getPeerCertificate(true);
      let body = "";
      response.on("data", chunk => body += chunk);
      response.on("end", () => resolve({ status: response.statusCode, body, peer }));
    });
    request.on("timeout", () => request.destroy(new Error("Backend timeout")));
    request.on("error", reject);
  });
}

// [VSO] certificates on both sides of the mTLS connection
app.get("/api/backend", async (req, res) => {
  try {
    const r = await callBackend("/api/info");
    if (r.status !== 200) {
      return res.status(502).json({ connectivity: "FAILED", error: "Backend HTTP " + r.status });
    }
    res.json({
      connectivity: "CONNECTED",
      backend: JSON.parse(r.body),
      frontendClientCertificate: frontendDetails(),
      backendServerCertificate: backendDetails(r.peer)
    });
  } catch (error) {
    res.status(502).json({ connectivity: "FAILED", error: error.message });
  }
});

// [Agent Injector] KV secret the backend's Vault Agent wrote to a file
app.get("/api/secret", async (req, res) => {
  try {
    const r = await callBackend("/api/secret");
    if (r.status !== 200) {
      return res.status(502).json({ error: "Backend HTTP " + r.status });
    }
    res.set("Cache-Control", "no-store").json(JSON.parse(r.body));
  } catch (error) {
    res.status(502).json({ error: error.message });
  }
});

app.get("/", (req, res) => res.sendFile(__dirname + "/index.html"));

// [VSO] Server certificate for the browser. Send it together with its issuing
// (intermediate) CA, so the browser can build the chain up to the root CA it trusts.
function serverCertChain() {
  const leaf = fs.readFileSync("/etc/frontend-tls/tls.crt", "utf8");
  const issuingCA = "/etc/frontend-tls/issuing_ca";
  return fs.existsSync(issuingCA)
    ? leaf.trim() + "\n" + fs.readFileSync(issuingCA, "utf8")
    : leaf;
}

https.createServer({
  key: fs.readFileSync("/etc/frontend-tls/tls.key"),     // [VSO]
  cert: serverCertChain()                                 // [VSO]
}, app).listen(8443, "0.0.0.0");
