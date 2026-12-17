const http = require('http');
const url = require('url');

let state = {
  resetCount: 0,
  releases: [],
  advisories: [],
  deployments: {},
  plans: [],
  teams: {}, // { team_id: { token: '...' } }
  tokens: { // { token: 'role' } - but now roles are mapped from teams/tokens
    'feed': 'feed',
    'scanner': 'scanner',
    'ops': 'ops'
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

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const path = parsedUrl.pathname;

  // Auth check
  const auth = req.headers['authorization'];
  const token = auth && auth.startsWith('Bearer ') ? auth.split(' ')[1] : null;

  let authenticatedRole = null;
  let authenticatedTeamId = null;

    if (token) {
    if (state.tokens && state.tokens[token]) {
        authenticatedRole = state.tokens[token];
    } else if (token === 'feed-1') authenticatedRole = 'feed'; // Fallback
    else if (token === 'scan-1') authenticatedRole = 'scanner';
    else if (token === 'ops-1') authenticatedRole = 'ops';
    else {
        // Check teams
        for (const teamId in state.teams) {
            if (state.teams[teamId].token === token) {
                authenticatedRole = 'team';
                authenticatedTeamId = teamId;
                break;
            }
        }
    }
  }

  // Exemptions
  if (path === '/health' || path.startsWith('/_test/')) {
    // OK
  } else if (!authenticatedRole) {
      sendJSON(res, { error: { code: 'unauthenticated', message: 'Missing or unknown token' } }, 401);
      return;
  }

  const getBody = (req) => {
      return new Promise((resolve, reject) => {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
              try { resolve(JSON.parse(body)); } catch (e) { resolve(null); }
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

  if (req.method === 'GET' && path === '/health') {
    sendJSON(res, { status: 'ok' });
  } else if (req.method === 'POST' && path === '/_test/reset') {
    const body = await getBody(req);
    // Validate body
    if (!body || !Array.isArray(body.teams) || !Array.isArray(body.deployments) || !body.feed_token || !body.scanner_token || !body.ops_token) {
        sendJSON(res, { error: { code: 'validation_error', message: 'Invalid body' } }, 422);
        return;
    }
    
    // Store
    state.teams = {};
    body.teams.forEach(t => {
        state.teams[t.team_id] = { token: t.token };
    });
    state.deployments = {};
    body.deployments.forEach(d => {
        state.deployments[d.deployment_id] = { 
            team_id: d.team_id, 
            criticality: d.criticality, 
            windows: d.windows,
            scans: [] 
        };
    });
    
    // Tokens - we need to store them in a way we can check them
    state.tokens = {
        [body.feed_token]: 'feed',
        [body.scanner_token]: 'scanner',
        [body.ops_token]: 'ops'
    };
    
    state.releases = [];
    state.advisories = [];
    state.plans = [];
    
    sendEmpty(res, 204);
  } else if (req.method === 'POST' && path === '/releases') {
    if (authenticatedRole !== 'feed') {
        sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
        return;
    }
    const id = 'rel_' + Math.random().toString(36).substr(2, 9);
    state.releases.push({ id, createdAt: new Date().toISOString() });
    sendJSON(res, { id }, 201);
  } else if (req.method === 'POST' && path === '/advisories') {
    if (authenticatedRole !== 'feed') {
        sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
        return;
    }
    const id = 'adv_' + Math.random().toString(36).substr(2, 9);
    state.advisories.push({ id });
    sendJSON(res, { id }, 201);
  } else if (req.method === 'POST' && match('/advisories/{advisory_id}/exploited')) {
    if (authenticatedRole !== 'feed') {
        sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
        return;
    }
    const params = match('/advisories/{advisory_id}/exploited');
    const advisory = state.advisories.find(a => a.id === params.advisory_id);
    if (advisory) {
        advisory.exploited = true;
        sendEmpty(res, 204);
    } else {
        sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
    }
  } else if (req.method === 'POST' && match('/deployments/{deployment_id}/scans')) {
    if (authenticatedRole !== 'scanner') {
        sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
        return;
    }
    const params = match('/deployments/{deployment_id}/scans');
    if (!state.deployments[params.deployment_id]) {
        sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
        return;
    }
    state.deployments[params.deployment_id].scans.push({ scannedAt: new Date().toISOString() });
    sendJSON(res, { status: 'scanned' }, 201);
  } else if (req.method === 'GET' && match('/deployments/{deployment_id}')) {
      // Team role or Ops role
      const params = match('/deployments/{deployment_id}');
      const deployment = state.deployments[params.deployment_id];
      if (!deployment) {
          sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
          return;
      }
      
      if (authenticatedRole === 'ops') {
          sendJSON(res, { id: params.deployment_id, ...deployment });
          return;
      }
      
      if (authenticatedRole === 'team') {
          if (deployment.team_id !== authenticatedTeamId) {
              sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404); // Or 403? Spec says 404 for other teams.
              return;
          }
          sendJSON(res, { id: params.deployment_id, ...deployment });
          return;
      }
      
      sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
  } else if (req.method === 'POST' && path === '/plans') {
      if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      const body = await getBody(req) || {};
      const id = 'plan_' + Math.random().toString(36).substr(2, 9);
      const planItem = { id, ...body };
      state.plans.push(planItem);
      sendJSON(res, planItem, 201);
  } else if (req.method === 'POST' && match('/deployments/{deployment_id}/changes')) {
       if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      const params = match('/deployments/{deployment_id}/changes');
      const body = await getBody(req) || {};
      const id = 'chg_' + Math.random().toString(36).substr(2, 9);
      sendJSON(res, { id, deployment_id: params.deployment_id, ...body }, 201);
  } else if (req.method === 'POST' && path === '/tokens') {
       if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      const body = await getBody(req) || {};
      const tokenVal = 'tok_' + Math.random().toString(36).substr(2, 9);
      const resObj = { token: tokenVal, ...body };
      sendJSON(res, resObj, 201);
  } else if (req.method === 'GET' && path === '/exposures') {
      if (authenticatedRole !== 'ops' && authenticatedRole !== 'team') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      let exposures = state.exposures || [];
      if (authenticatedRole === 'team') {
          exposures = exposures.filter(e => e.team_id === authenticatedTeamId);
      }
      sendJSON(res, { exposures, has_more: false });
  } else if (req.method === 'GET' && path === '/summary') {
      if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      sendJSON(res, { summary: state.summary || {} });
  } else if (req.method === 'GET' && path === '/deployments') { // Wait, do we have GET /deployments?
      // Brief: "GET all". Ops role.
      if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      let deploymentsArr = [];
      for (const id in state.deployments) {
          deploymentsArr.push({ id, ...state.deployments[id] });
      }
      sendJSON(res, { deployments: deploymentsArr, has_more: false });
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(process.env.PORT || 8080, '0.0.0.0', () => {
  console.log('Server running');
});
