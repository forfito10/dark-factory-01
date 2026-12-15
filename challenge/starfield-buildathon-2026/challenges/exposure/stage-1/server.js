const http = require('http');
const url = require('url');

let state = {
  resetCount: 0,
  tokens: [],
  releases: [],
  advisories: [],
  deployments: {},
  plans: [],
  exposures: []
};

function sendJSON(res, data, statusCode = 200) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function sendEmpty(res, statusCode = 204) {
  res.writeHead(statusCode);
  res.end();
}

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const path = parsedUrl.pathname;
  console.log(`Received request: ${req.method} ${path}`);

  // Helpers to parse path params (simple for now)
  const match = (pattern) => {
    const parts = pattern.split('/');
    const pathParts = path.split('/');
    if (parts.length !== pathParts.length) return null;
    const params = {};
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].startsWith('{') && parts[i].endsWith('}')) {
        params[parts[i].slice(1, -1)] = pathParts[i];
      } else if (parts[i] !== pathParts[i]) {
        return null;
      }
    }
    return params;
  };

  // Route Handling
  if (req.method === 'GET' && path === '/health') {
    sendJSON(res, { status: 'ok' });
  } else if (req.method === 'POST' && path === '/_test/reset') {
    state = { resetCount: state.resetCount + 1, tokens: [], releases: [], advisories: [], deployments: {}, plans: [], exposures: [] };
    sendEmpty(res);
  } else if (req.method === 'POST' && path === '/tokens') {
    // TODO: implement logic
    sendJSON(res, { token: 'mock-token' }, 201);
  } else if (req.method === 'POST' && path === '/releases') {
    // TODO: implement logic
    sendJSON(res, { id: 'release-1' }, 201);
  } else if (req.method === 'POST' && path === '/advisories') {
    // TODO: implement logic
    sendJSON(res, { id: 'adv-1' }, 201);
  } else if (req.method === 'POST' && match('/advisories/{advisory_id}/exploited')) {
    // TODO: implement logic
    sendEmpty(res);
  } else if (req.method === 'POST' && match('/deployments/{deployment_id}/scans')) {
    // TODO: implement logic
    sendEmpty(res);
  } else if (req.method === 'GET' && match('/deployments/{deployment_id}')) {
    // TODO: implement logic
    sendJSON(res, { id: 'dep-1' });
  } else if (req.method === 'POST' && match('/deployments/{deployment_id}/changes')) {
    // TODO: implement logic
    sendEmpty(res);
  } else if (req.method === 'GET' && path === '/exposures') {
    sendJSON(res, []);
  } else if (req.method === 'POST' && path === '/plans') {
    // TODO: implement logic
    sendJSON(res, { id: 'plan-1' }, 201);
  } else if (req.method === 'GET' && path === '/summary') {
    sendJSON(res, { summary: 'todo' });
  } else if (req.method === 'GET' && path === '/_test/export') {
    sendJSON(res, state);
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(3000, '0.0.0.0', () => {
  console.log('Server running on port 3000');
});
