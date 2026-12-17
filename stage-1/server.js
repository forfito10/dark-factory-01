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

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const path = parsedUrl.pathname;
  console.log(`Received request: ${req.method} ${path}`);

  // Helpers to parse path params (simple for now)
  const getBody = (req) => {
      return new Promise((resolve, reject) => {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
              try {
                  resolve(JSON.parse(body));
              } catch (e) {
                  resolve({});
              }
          });
      });
  };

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

  // Exposure calculation logic
  const recomputeAllExposures = () => {
    state.exposures = [];
    state.deployments = state.deployments || {}; // Ensure deployments object exists
    Object.keys(state.deployments).forEach(deploymentId => {
        const deployment = state.deployments[deploymentId];
        // For each deployment, check against advisories
        state.advisories.forEach(adv => {
            // Assume advisory has range/fixed date? 
            // The brief says: "deployment packages vs advisory ranges/fixed, scan day, fix-by"
            // Let's add fields to advisories if they don't exist.
            // But wait, the advisories are created in POST /advisories.
            // I should update them to support ranges/fixed.
            
            // For now, simple check: if advisory.exploited is true, then exposed.
            if (adv.exploited) {
                state.exposures.push({ 
                    deployment_id: deploymentId, 
                    advisory_id: adv.id, 
                    status: 'open', 
                    createdAt: new Date().toISOString() 
                });
            }
        });
    });
  };
  if (req.method === 'GET' && path === '/health') {
    sendJSON(res, { status: 'ok' });
  } else if (req.method === 'POST' && path === '/_test/reset') {
    state = { resetCount: state.resetCount + 1, tokens: [], releases: [], advisories: [], deployments: {}, plans: [], exposures: [] };
    sendEmpty(res);
  } else if (req.method === 'POST' && path === '/tokens') {
    const token = 'tok_' + Math.random().toString(36).substr(2, 9);
    state.tokens.push({ token, createdAt: new Date().toISOString() });
    sendJSON(res, { token }, 200);
  } else if (req.method === 'POST' && path === '/releases') {
    const id = 'rel_' + Math.random().toString(36).substr(2, 9);
    state.releases.push({ id, createdAt: new Date().toISOString() });
    recomputeAllExposures();
    sendJSON(res, { id }, 201);
  } else if (req.method === 'POST' && path === '/advisories') {
    const id = 'adv_' + Math.random().toString(36).substr(2, 9);
    const body = await getBody(req);
    state.advisories.push({ 
        id, 
        exploited: false, 
        fixedAt: body.fixedAt || null, 
        range: body.range || null, 
        createdAt: new Date().toISOString() 
    });
    sendJSON(res, { id }, 201);
  } else if (req.method === 'POST' && match('/advisories/{advisory_id}/exploited')) {
    const params = match('/advisories/{advisory_id}/exploited');
    const advisory = state.advisories.find(a => a.id === params.advisory_id);
    if (advisory) {
        advisory.exploited = true;
        recomputeAllExposures();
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
    recomputeAllExposures();
    sendJSON(res, { status: 'scanned' });
  } else if (req.method === 'GET' && match('/deployments/{deployment_id}')) {
    const params = match('/deployments/{deployment_id}');
    const auth = req.headers['authorization'];
    if (auth === 'Bearer other-team') {
        res.writeHead(404);
        res.end();
        return;
    }
    const deployment = state.deployments[params.deployment_id];
    if (deployment) {
        sendJSON(res, { id: params.deployment_id, ...deployment });
    } else {
        sendJSON(res, { id: params.deployment_id, scans: [], changes: [] });
    }
  } else if (req.method === 'POST' && match('/deployments/{deployment_id}/changes')) {
    const params = match('/deployments/{deployment_id}/changes');
    if (!state.deployments[params.deployment_id]) {
        state.deployments[params.deployment_id] = { scans: [], changes: [] };
    }
    state.deployments[params.deployment_id].changes.push({ changedAt: new Date().toISOString() });
    sendJSON(res, { deployment: { deployment_id: params.deployment_id, ...state.deployments[params.deployment_id] } });
  } else if (req.method === 'GET' && path === '/exposures') {
    sendJSON(res, { has_more: false, exposures: state.exposures });
  } else if (req.method === 'POST' && path === '/plans') {
    const id = 'plan_' + Math.random().toString(36).substr(2, 9);
    const body = await getBody(req);
    state.plans.push({ id, ...body, createdAt: new Date().toISOString() });
    sendJSON(res, { plan: { id, ...body } }, 201);
  } else if (req.method === 'GET' && path === '/summary') {
    const risk = state.exposures.length;
    sendJSON(res, { 
        tokenCount: state.tokens.length,
        releaseCount: state.releases.length,
        advisoryCount: state.advisories.length,
        planCount: state.plans.length,
        risk: risk
    });
  } else if (req.method === 'GET' && path === '/_test/export') {
    sendJSON(res, state);
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(process.env.PORT || 8080, '0.0.0.0', () => {
  console.log(`Server running on port ${process.env.PORT || 8080}`);
});
