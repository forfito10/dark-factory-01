const http = require('http');
const url = require('url');

let state = {
  resetCount: 0,
  tokens: [],
  releases: [],
  advisories: [],
  deployments: {},
  plans: [],
  exposures: [],
  yanks: [],
  freezes: [],
  ecosystems: {
    plain: { ordering: 'semver' },
    wren: { ordering: 'timestamp' },
    heron: { ordering: 'semver' },
    crane: { ordering: 'timestamp' }
  }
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
  let body = '';
  req.on('data', chunk => { body += chunk.toString(); });
  req.on('end', () => {
    req.body = body;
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
      state = { resetCount: state.resetCount + 1, tokens: [], releases: [], advisories: [], deployments: {}, plans: [], exposures: [], yanks: [], freezes: [], ecosystems: state.ecosystems };
      sendEmpty(res);
    } else if (req.method === 'POST' && path === '/tokens') {
      const token = 'tok_' + Math.random().toString(36).substr(2, 9);
      state.tokens.push({ token, createdAt: new Date().toISOString() });
      sendJSON(res, { token }, 201);
    } else if (req.method === 'POST' && path === '/releases') {
      const id = 'rel_' + Math.random().toString(36).substr(2, 9);
      state.releases.push({ id, createdAt: new Date().toISOString() });
      sendJSON(res, { id }, 201);
    } else if (req.method === 'POST' && path === '/advisories') {
      const id = 'adv_' + Math.random().toString(36).substr(2, 9);
      state.advisories.push({ id, exploited: false, createdAt: new Date().toISOString() });
      sendJSON(res, { id }, 201);
    } else if (req.method === 'POST' && match('/advisories/{advisory_id}/exploited')) {
      const params = match('/advisories/{advisory_id}/exploited');
      const advisory = state.advisories.find(a => a.id === params.advisory_id);
      if (advisory) {
          advisory.exploited = true;
          sendEmpty(res);
      } else {
          sendJSON(res, { error: 'Not Found' }, 404);
      }
    } else if (req.method === 'POST' && match('/deployments/{deployment_id}/scans')) {
      const params = match('/deployments/{deployment_id}/scans');
      if (!state.deployments[params.deployment_id]) {
          state.deployments[params.deployment_id] = { scans: [], changes: [] };
      }
      state.deployments[params.deployment_id].scans.push({ scannedAt: new Date().toISOString() });
      sendEmpty(res);
    } else if (req.method === 'GET' && match('/deployments/{deployment_id}')) {
      const params = match('/deployments/{deployment_id}');
      const deployment = state.deployments[params.deployment_id];
      if (deployment) {
          sendJSON(res, { id: params.deployment_id, ...deployment });
      } else {
          sendJSON(res, { error: 'Not Found' }, 404);
      }
    } else if (req.method === 'POST' && match('/deployments/{deployment_id}/changes')) {
      const params = match('/deployments/{deployment_id}/changes');
      if (!state.deployments[params.deployment_id]) {
          state.deployments[params.deployment_id] = { scans: [], changes: [] };
      }
      state.deployments[params.deployment_id].changes.push({ changedAt: new Date().toISOString() });
      sendEmpty(res);
    } else if (req.method === 'GET' && path === '/exposures') {
      sendJSON(res, state.exposures);
    } else if (req.method === 'POST' && path === '/plans') {
      const id = 'plan_' + Math.random().toString(36).substr(2, 9);
      state.plans.push({ id, createdAt: new Date().toISOString() });
      sendJSON(res, { id }, 201);
    } else if (req.method === 'GET' && path === '/summary') {
      sendJSON(res, { 
          tokenCount: state.tokens.length,
          releaseCount: state.releases.length,
          advisoryCount: state.advisories.length,
          planCount: state.plans.length
      });
    } else if (req.method === 'GET' && path === '/_test/export') {
      sendJSON(res, state);
    } else if (req.method === 'POST' && path === '/yanks') {
      const body = JSON.parse(req.body || '{}');
      state.yanks.push({ advisory_id: body.advisory_id, yankedAt: new Date().toISOString() });
      sendEmpty(res);
    } else if (req.method === 'POST' && path === '/freezes') {
      const body = JSON.parse(req.body || '{}');
      state.freezes.push({ advisory_id: body.advisory_id, frozenAt: new Date().toISOString() });
      sendEmpty(res);
    } else if (req.method === 'GET' && path === '/dashboard') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><body><h1>Dashboard</h1><div data-testid="dashboard"></div></body></html>');
    } else {
      res.writeHead(404);
      res.end();
    }
  });
});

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
    const token = 'tok_' + Math.random().toString(36).substr(2, 9);
    state.tokens.push({ token, createdAt: new Date().toISOString() });
    sendJSON(res, { token }, 201);
  } else if (req.method === 'POST' && path === '/releases') {
    const id = 'rel_' + Math.random().toString(36).substr(2, 9);
    state.releases.push({ id, createdAt: new Date().toISOString() });
    sendJSON(res, { id }, 201);
  } else if (req.method === 'POST' && path === '/advisories') {
    const id = 'adv_' + Math.random().toString(36).substr(2, 9);
    state.advisories.push({ id, exploited: false, createdAt: new Date().toISOString() });
    sendJSON(res, { id }, 201);
  } else if (req.method === 'POST' && match('/advisories/{advisory_id}/exploited')) {
    const params = match('/advisories/{advisory_id}/exploited');
    const advisory = state.advisories.find(a => a.id === params.advisory_id);
    if (advisory) {
        advisory.exploited = true;
        sendEmpty(res);
    } else {
        sendJSON(res, { error: 'Not Found' }, 404);
    }
  } else if (req.method === 'POST' && match('/deployments/{deployment_id}/scans')) {
    const params = match('/deployments/{deployment_id}/scans');
    if (!state.deployments[params.deployment_id]) {
        state.deployments[params.deployment_id] = { scans: [], changes: [] };
    }
    state.deployments[params.deployment_id].scans.push({ scannedAt: new Date().toISOString() });
    sendEmpty(res);
  } else if (req.method === 'GET' && match('/deployments/{deployment_id}')) {
    const params = match('/deployments/{deployment_id}');
    const deployment = state.deployments[params.deployment_id];
    if (deployment) {
        sendJSON(res, { id: params.deployment_id, ...deployment });
    } else {
        sendJSON(res, { error: 'Not Found' }, 404);
    }
  } else if (req.method === 'POST' && match('/deployments/{deployment_id}/changes')) {
    const params = match('/deployments/{deployment_id}/changes');
    if (!state.deployments[params.deployment_id]) {
        state.deployments[params.deployment_id] = { scans: [], changes: [] };
    }
    state.deployments[params.deployment_id].changes.push({ changedAt: new Date().toISOString() });
    sendEmpty(res);
  } else if (req.method === 'GET' && path === '/exposures') {
    sendJSON(res, state.exposures);
  } else if (req.method === 'POST' && path === '/plans') {
    const id = 'plan_' + Math.random().toString(36).substr(2, 9);
    state.plans.push({ id, createdAt: new Date().toISOString() });
    sendJSON(res, { id }, 201);
  } else if (req.method === 'GET' && path === '/summary') {
    sendJSON(res, { 
        tokenCount: state.tokens.length,
        releaseCount: state.releases.length,
        advisoryCount: state.advisories.length,
        planCount: state.plans.length
    });
  } else if (req.method === 'POST' && path === '/yanks') {
    const { advisory_id } = JSON.parse(req.body || '{}'); // Need body parser? Assuming simple json
    // Simplified: just store the yank
    state.yanks.push({ advisory_id, yankedAt: new Date().toISOString() });
    sendEmpty(res);
  } else if (req.method === 'POST' && path === '/freezes') {
    const { advisory_id } = JSON.parse(req.body || '{}');
    state.freezes.push({ advisory_id, frozenAt: new Date().toISOString() });
    sendEmpty(res);
  } else if (req.method === 'GET' && path === '/dashboard') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<html><body><h1>Dashboard</h1><div data-testid="dashboard"></div></body></html>');
    res.writeHead(404);
    res.end();
  }
});

server.listen(3000, '0.0.0.0', () => {
  console.log('Server running on port 3000');
});
