import { createServer } from 'node:http';
import { createServer as createTlsServer } from 'node:https';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PORT = 4173;
const TLS_PORT = 4174;

const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>ScriptShredder e2e</title>
    <link rel="preconnect" href="http://api.site.test:${PORT}" />
    <link rel="preconnect" href="http://cdn.test:${PORT}" />
    <link rel="dns-prefetch" href="//cdn.test" />
    <link rel="prefetch" href="http://cdn.test:${PORT}/prefetch.html" />
  </head>
  <body>
    <script src="/first-party.js"></script>
    <script src="http://api.site.test:${PORT}/same-site.js"></script>
    <script src="http://cdn.test:${PORT}/tracker.js"></script>
    <img
      src="http://cdn.test:${PORT}/pixel.png"
      width="1"
      height="1"
      alt=""
      attributionsrc="http://cdn.test:${PORT}/attribution"
    />
    <iframe
      src="http://widget.test:${PORT}/embed.html"
      width="320"
      height="160"
      title="Test embed"
    ></iframe>
    <a
      id="ping-link"
      href="http://site.test:${PORT}/clean?utm_source=ping&keep=1"
      ping="http://cdn.test:${PORT}/ping"
    >Ping link</a>
    <a
      id="tracking-link"
      href="http://site.test:${PORT}/clean?utm_source=link&fbclid=abc&keep=1"
    >Tracking link</a>
  </body>
</html>`;

const cleanPage = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Clean page</title></head>
  <body><p>clean page</p></body>
</html>`;

const checkoutPage = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Checkout</title></head>
  <body>
    <script src="https://js.stripe.com:${TLS_PORT}/payments.js"></script>
    <script src="http://cdn.test:${PORT}/tracker.js"></script>
  </body>
</html>`;

const companyPage = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Blocked company</title></head>
  <body>
    <script src="http://wixstatic.com:${PORT}/wix-lib.js"></script>
    <script src="http://cdn.test:${PORT}/tracker.js"></script>
  </body>
</html>`;

// A library CDN host, which ships allowed.
const cdnPage = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>CDN libraries</title></head>
  <body>
    <script src="https://cdnjs.cloudflare.com:${TLS_PORT}/lib.js"></script>
    <script src="http://cdn.test:${PORT}/tracker.js"></script>
  </body>
</html>`;

// The real ad-blocker-detection bundle that motivated splitting generic file
// CDNs out of the shipped-on categories.
const shieldPage = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Generic CDN</title></head>
  <body>
    <script src="https://jsdelivr.net:${TLS_PORT}/gh/ad-shield/e/index.js"></script>
    <script src="http://cdn.test:${PORT}/tracker.js"></script>
  </body>
</html>`;

const embedPage = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>Embed</title></head>
  <body><p>EMBED_LOADED</p></body>
</html>`;

const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let lastImageHeaders = null;
let lastPageUrl = null;
let paymentsHits = 0;
let libHits = 0;
let wixHits = 0;
let shieldHits = 0;

function selectedHeaders(headers) {
  return {
    referer: headers.referer,
    'sec-gpc': headers['sec-gpc'],
    'sec-ch-ua': headers['sec-ch-ua'],
    'x-client-data': headers['x-client-data'],
  };
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');

  if (url.pathname === '/health') {
    response.writeHead(200, { 'content-type': 'text/plain' });
    response.end('ok');
    return;
  }

  response.setHeader('cache-control', 'no-store');

  if (url.pathname === '/') {
    lastPageUrl = request.url;
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(page);
    return;
  }

  if (url.pathname === '/clean') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(cleanPage);
    return;
  }

  if (url.pathname === '/checkout') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(checkoutPage);
    return;
  }

  if (url.pathname === '/company-page') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(companyPage);
    return;
  }

  if (url.pathname === '/wix-lib.js') {
    wixHits += 1;
    response.writeHead(200, { 'content-type': 'text/javascript' });
    response.end('window.wixLoaded = true;');
    return;
  }

  if (url.pathname === '/wix-hits.json') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ hits: wixHits }));
    return;
  }

  if (url.pathname === '/reset-wix-hits') {
    wixHits = 0;
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === '/cdn-page') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(cdnPage);
    return;
  }

  if (url.pathname === '/shield-page') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(shieldPage);
    return;
  }

  if (url.pathname === '/shield-hits.json') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ hits: shieldHits }));
    return;
  }

  if (url.pathname === '/reset-shield-hits') {
    shieldHits = 0;
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === '/lib-hits.json') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ hits: libHits }));
    return;
  }

  if (url.pathname === '/reset-lib-hits') {
    libHits = 0;
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === '/embed.html') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(embedPage);
    return;
  }

  if (url.pathname === '/prefetch.html') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(cleanPage);
    return;
  }

  if (url.pathname === '/pixel.png') {
    lastImageHeaders = selectedHeaders(request.headers);
    response.writeHead(200, { 'content-type': 'image/png' });
    response.end(pixel);
    return;
  }

  if (url.pathname === '/headers.json') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ image: lastImageHeaders }));
    return;
  }

  if (url.pathname === '/page-url.json') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ url: lastPageUrl }));
    return;
  }

  if (url.pathname === '/reset-page-url') {
    lastPageUrl = null;
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === '/reset-headers') {
    lastImageHeaders = null;
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === '/payments-hits.json') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ hits: paymentsHits }));
    return;
  }

  if (url.pathname === '/reset-payments-hits') {
    paymentsHits = 0;
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === '/ping') {
    response.writeHead(204);
    response.end();
    return;
  }

  if (url.pathname === '/first-party.js') {
    response.writeHead(200, { 'content-type': 'text/javascript' });
    response.end('window.firstPartyLoaded = true;');
    return;
  }

  if (url.pathname === '/same-site.js') {
    response.writeHead(200, { 'content-type': 'text/javascript' });
    response.end('window.sameSiteLoaded = true;');
    return;
  }

  if (url.pathname === '/tracker.js') {
    response.writeHead(200, { 'content-type': 'text/javascript' });
    response.end('window.thirdPartyLoaded = true;');
    return;
  }

  response.writeHead(404, { 'content-type': 'text/plain' });
  response.end('not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`e2e server listening on http://127.0.0.1:${PORT}`);
});

const fixtureDir = new URL('./fixtures/', import.meta.url);

// js.stripe.com is on the HSTS preload list, so Chromium refuses plain HTTP
// for it. Serve the mapped payment host over TLS to match how it really loads.
createTlsServer(
  {
    key: readFileSync(fileURLToPath(new URL('stripe-test-key.pem', fixtureDir))),
    cert: readFileSync(
      fileURLToPath(new URL('stripe-test-cert.pem', fixtureDir)),
    ),
  },
  (request, response) => {
    const url = new URL(request.url ?? '/', 'https://localhost');

    response.setHeader('cache-control', 'no-store');

    if (url.pathname === '/gh/ad-shield/e/index.js') {
      shieldHits += 1;
      response.writeHead(200, { 'content-type': 'text/javascript' });
      response.end('window.shieldLoaded = true;');
      return;
    }

    if (url.pathname === '/lib.js') {
      libHits += 1;
      response.writeHead(200, { 'content-type': 'text/javascript' });
      response.end('window.libLoaded = true;');
      return;
    }

    if (url.pathname === '/payments.js') {
      paymentsHits += 1;
      response.writeHead(200, { 'content-type': 'text/javascript' });
      response.end(
        'window.stripeLoaded = true; window.paymentsOrigin = location.origin;',
      );
      return;
    }

    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('not found');
  },
).listen(TLS_PORT, '127.0.0.1', () => {
  console.log(`e2e tls server listening on https://127.0.0.1:${TLS_PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
