const http = require('http');
const url = require('url');

let state = {
  resetCount: 0,
  tokens: {},
  releases: [],
  advisories: [],
  deployments: {},
  plans: [],
  exposures: [],
  teams: {}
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

  let roles = [];
  if (token) {
      if (state.tokens[token]) {
          roles = [state.tokens[token]];
      } else {
          for (const teamId in state.teams) {
              if (state.teams[teamId].token === token) {
                  roles = ['team'];
                  break;
              }
          }
      }
  }

  const isAuthorized = (path, method, roles) => {
      if (path === '/health') return true;
      if (path === '/_test/reset') return true;
      
      if (!token) return false;
      if (roles.length === 0) return false;

      if (roles.includes('ops')) return true;

      if (roles.includes('feed')) {
          return ['/releases', '/advisories'].includes(path) || path.startsWith('/advisories/');
      }
      if (roles.includes('scanner')) {
          return path.includes('/scans') || path === '/exposures';
      }
      if (roles.includes('team')) {
          return path.startsWith('/deployments/');
      }
      return false;
  };

  if (!isAuthorized(path, req.method, roles)) {
      if (!token) {
          sendJSON(res, { error: { code: 'unauthenticated', message: 'Missing or unknown token' } }, 401);
      } else {
          sendJSON(res, { error: { code: 'forbidden', message: 'Unauthorized' } }, 403);
      }
      return;
  }

  const getBody = (req) => {
      return new Promise((resolve, reject) => {
          let body = '';
          req.on('data', chunk => body += chunk);
          req.on('end', () => {
              try { resolve(JSON.parse(body)); } catch (e) { resolve({}); }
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

  const recomputeAllExposures = () => {
    state.exposures = [];
    Object.keys(state.deployments).forEach(deploymentId => {
        const deployment = state.deployments[deploymentId];
        state.advisories.forEach(adv => {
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
    const body = await getBody(req);
    state = { 
        resetCount: state.resetCount + 1, 
        tokens: body.tokens || {}, 
        releases: body.releases || [], 
        advisories: body.advisories || [], 
        deployments: body.deployments || {}, 
        plans: body.plans || [], 
        exposures: body.exposures || [],
        teams: body.teams || {}
    };
    sendEmpty(res, 204);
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
        sendEmpty(res, 204);
    } else {
        sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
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
    // Check ownership: Deployment team matches token?
    // Token is "tok_team1". Deployments are "dep1" for "team1".
    // We need to check if the team who owns the deployment owns the token.
    // If we have token, we can check its team.
    
    // Simplification: In the auth check, we already identified token, but not which team it belongs to.
    // We only identified it as 'team' role.
    // We need more granular auth.
    
    const deployment = state.deployments[params.deployment_id];
    if (!deployment) {
        sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
        return;
    }

    // Verify ownership
    // How do we know which team the token belongs to?
    // Let's store tokens in teams.
    const team = Object.keys(state.teams).find(t => state.teams[t].token === token);
    
    // If ops, can read everything
    if (!roles.includes('ops')) {
        if (deployment.team !== team) {
            sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
            return;
        }
    }
    
    sendJSON(res, { id: params.deployment_id, ...deployment });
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
        tokenCount: Object.keys(state.tokens).length,
        releaseCount: state.releases.length,
        advisoryCount: state.advisories.length,
        planCount: state.plans.length,
        risk: risk
    });
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(process.env.PORT || 8080, '0.0.0.0', () => {
  console.log('Server running');
});
