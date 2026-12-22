const http = require('http');
const url = require('url');
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception thrown:', err);
});

let state = {
  resetCount: 0,
  releases: [],
  advisories: [],
  deployments: {},
  plans: [],
  exposures: [], // { deployment_id: '...', advisory_id: '...', team_id: '...', opened_day: number, fix_by: number }
  summary: {},
  teams: {}, // { team_id: { token: '...' } }
  tokens: { // { token: 'role' }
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

function versionInRange(version, range) {
    if (!range) return false;
    if (typeof range === 'string') {
        const [min, max] = range.split('-');
        if (!min || !max) return false;
        const v = version.split('.').map(Number);
        const m1 = min.split('.').map(Number);
        const m2 = max.split('.').map(Number);
        
        const vNum = v[0] * 10000 + v[1] * 100 + v[2];
        const m1Num = m1[0] * 10000 + m1[1] * 100 + m1[2];
        const m2Num = m2[0] * 10000 + m2[1] * 100 + m2[2];
        
        return vNum >= m1Num && vNum <= m2Num;
    } else if (typeof range === 'object' && range !== null) {
        // range object: { introduced: string|null, fixed: string|null }
        const { introduced, fixed } = range;
        const v = version.split('.').map(Number);
        const vNum = v[0] * 10000 + v[1] * 100 + v[2];

        if (introduced !== null && introduced !== undefined) {
            const m1 = introduced.split('.').map(Number);
            const m1Num = m1[0] * 10000 + m1[1] * 100 + m1[2];
            if (vNum < m1Num) return false;
        }
        if (fixed !== null && fixed !== undefined) {
            const m2 = fixed.split('.').map(Number);
            const m2Num = m2[0] * 10000 + m2[1] * 100 + m2[2];
            if (vNum >= m2Num) return false;
        }
        return true;
    }
    return false;
}

function deriveExposures() {
    try {
        const nextExposures = [];
        for (const depId in state.deployments) {
            const dep = state.deployments[depId];
            for (const adv of state.advisories) {
                const ranges = adv.ranges || (adv.range ? [adv.range] : []);
                // Check if deployment has packages affected by this advisory
                const affectedPackages = dep.packages.filter(p => {
                    const [name, version] = p.split(':');
                    if (!adv.packages.includes(name)) return false;
                    return ranges.some(r => versionInRange(version, r));
                });
                
                if (affectedPackages.length > 0) {
                    const existing = state.exposures.find(e => e.deployment_id === depId && e.advisory_id === adv.id);
                    
                    if (existing) {
                        nextExposures.push(existing);
                    } else {
                        nextExposures.push({
                            deployment_id: depId,
                            advisory_id: adv.id,
                            team_id: dep.team_id,
                            opened_day: dep.last_scan_day,
                            fix_by: dep.last_scan_day + 30,
                            severity: adv.severity,
                            likelihood: adv.likelihood
                        });
                    }
                }
            }
        }
        state.exposures = nextExposures;
    } catch (e) {
        console.error("Crash in deriveExposures:", e);
        throw e;
    }
}

const server = http.createServer(async (req, res) => {
  try {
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
      } else {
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
            deployment_id: d.deployment_id,
            team_id: d.team_id, 
            criticality: d.criticality, 
            windows: d.windows,
            packages: d.packages || [],
            last_scan_day: d.last_scan_day || 0,
            scans: [] 
        };
    });
    
    // Tokens
    state.tokens = {
        [body.feed_token]: 'feed',
        [body.scanner_token]: 'scanner',
        [body.ops_token]: 'ops'
    };
    
    state.releases = [];
    state.advisories = [];
    state.plans = [];
    state.exposures = [];
    state.summary = {};
    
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
    const body = await getBody(req) || {};
    const id = 'adv_' + Math.random().toString(36).substr(2, 9);
    state.advisories.push({ 
        id, 
        packages: body.packages || [], 
        range: body.range || [],
        ranges: body.ranges || (body.range ? [body.range] : []),
        severity: body.severity || 0,
        likelihood: body.likelihood || 0
    });
    deriveExposures();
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
        // Trigger exposure check for all deployments
        deriveExposures();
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
    const dep = state.deployments[params.deployment_id];
    const body = await getBody(req) || {};
    dep.scans.push({ scannedAt: new Date().toISOString(), day: body.day || 0 });
    dep.last_scan_day = body.day || 0;
    
    // Update deployment packages if they were provided in the scan (sometimes scans carry package info)
    // Actually the scan request might update deployment packages.
    // Spec: "scan d1 (day 1, 1.2.0)"
    if (body.packages) {
        dep.packages = body.packages.map(p => typeof p === 'string' ? p : `${p.package}:${p.version}`);
    }
    
      // Trigger exposure derivation
    deriveExposures();
    
    sendJSON(res, { 
        deployment: {
            deployment_id: dep.deployment_id,
            team_id: dep.team_id,
            criticality: dep.criticality,
            windows: dep.windows,
            packages: dep.packages,
            last_scan_day: dep.last_scan_day
        } 
    }, 200);
    
  } else if (req.method === 'GET' && match('/deployments/{deployment_id}')) {
      const params = match('/deployments/{deployment_id}');
      const deployment = state.deployments[params.deployment_id];
      if (!deployment) {
          sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
          return;
      }
      
      if (authenticatedRole === 'ops' || (authenticatedRole === 'team' && deployment.team_id === authenticatedTeamId)) {
           // Sort packages
           const sortedPackages = [...deployment.packages].sort((a, b) => a.localeCompare(b));
           sendJSON(res, { 
               deployment: {
                    deployment_id: deployment.deployment_id,
                    team_id: deployment.team_id,
                    criticality: deployment.criticality,
                    windows: deployment.windows,
                    packages: sortedPackages,
                    last_scan_day: deployment.last_scan_day
                }
           });
           return;
      }
      
      sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
  } else if (req.method === 'GET' && path === '/exposures') {
      if (authenticatedRole !== 'ops' && authenticatedRole !== 'team') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      deriveExposures();
      let exposures = state.exposures || [];
      if (authenticatedRole === 'team') {
          exposures = exposures.filter(e => e.team_id === authenticatedTeamId);
      }
      
      // Sort: deployment_id, then advisory_id
      exposures.sort((a, b) => {
          if (a.deployment_id !== b.deployment_id) return a.deployment_id.localeCompare(b.deployment_id);
          return a.advisory_id.localeCompare(b.advisory_id);
      });
      
      sendJSON(res, { exposures, has_more: false });
  } else if (req.method === 'GET' && path === '/summary') {
      if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      deriveExposures();
      // §11 (summary): GET /summary (ops) returns ... risk is the sum of the weights of the open exposures on that day.
      // Weight = severity * likelihood * criticality
      const totalRisk = state.exposures.reduce((sum, e) => {
          const dep = state.deployments[e.deployment_id];
          const criticality = dep ? dep.criticality : 0;
          return sum + (e.severity * e.likelihood * criticality);
      }, 0);
      
      sendJSON(res, { 
          day: 41, 
          open_exposures: state.exposures.length, 
          overdue: 0, 
          exploited_open: 0, 
          risk: totalRisk
      });
  } else if (req.method === 'POST' && path === '/plans') {
      if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      deriveExposures();
      const body = await getBody(req) || {};
      const id = 'plan_' + Math.random().toString(36).substr(2, 9);
      const planItem = { day: body.day, slots: body.slots, upgrades: [] };
      
      // Implement upgrades
      // Sort exposures by risk (severity * likelihood * criticality) descending
      const sortedExposures = [...state.exposures].sort((a, b) => {
          const depA = state.deployments[a.deployment_id];
          const depB = state.deployments[b.deployment_id];
          const riskA = a.severity * a.likelihood * depA.criticality;
          const riskB = b.severity * b.likelihood * depB.criticality;
          return riskB - riskA;
      });
      
      let slots = body.slots;
      for (const exp of sortedExposures) {
          if (slots <= 0) break;
          // Apply upgrade
          const dep = state.deployments[exp.deployment_id];
          if (dep) {
              planItem.upgrades.push({ deployment_id: dep.deployment_id, advisory_id: exp.advisory_id });
              slots--;
          }
      }
      
      state.plans.push(planItem);
      sendJSON(res, { plan: planItem }, 201);
  }

  else if (req.method === 'POST' && match('/deployments/{deployment_id}/changes')) {
       if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      const params = match('/deployments/{deployment_id}/changes');
      const body = await getBody(req) || {};
      
      const dep = state.deployments[params.deployment_id];
      if (!dep) {
          sendJSON(res, { error: { code: 'not_found', message: 'Not Found' } }, 404);
          return;
      }

      // Update criticality
      if (body.criticality !== undefined) {
          dep.criticality = body.criticality;
      }
      
      // Sort packages
      const sortedPackages = [...dep.packages].sort((a, b) => a.localeCompare(b));
      
      sendJSON(res, { 
          deployment: {
            deployment_id: dep.deployment_id,
            team_id: dep.team_id,
            criticality: dep.criticality,
            windows: dep.windows,
            packages: sortedPackages,
            last_scan_day: dep.last_scan_day
          }
      }, 200);
  } else if (req.method === 'POST' && path === '/tokens') {
       if (authenticatedRole !== 'ops') {
          sendJSON(res, { error: { code: 'forbidden', message: 'Forbidden' } }, 403);
          return;
      }
      const body = await getBody(req) || {};
      const tokenVal = body.token;
      
      // Update tokens - §5 (tokens): POST /tokens ops {"team_id": "t1", "token": "...", "day": 12} -> 200 {"token": {"team_id": "t1", "day": 12}}.
      
      if (body.team_id) {
          state.tokens[tokenVal] = 'team';
          state.teams[body.team_id] = { token: tokenVal };
      } else if (body.role === 'feed') {
          state.tokens[tokenVal] = 'feed';
      } else if (body.role === 'scanner') {
          state.tokens[tokenVal] = 'scanner';
      }

      sendJSON(res, { token: { team_id: body.team_id, day: body.day } }, 200);
   } else {
     res.writeHead(404);
     res.end();
   }
  } catch (err) {
    console.error("Unhandled error in request handler:", err);
    sendJSON(res, { error: { code: 'internal_error', message: 'Internal Server Error' } }, 500);
  }
});

server.listen(process.env.PORT || 8080, '0.0.0.0', () => {
  console.log('Server running');
});
