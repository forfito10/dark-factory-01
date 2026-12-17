const http = require('http');

function request(path, method = 'GET', data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 8080,
      path: path,
      method: method,
      headers: { 'Content-Type': 'application/json', ...headers }
    };
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
            resolve({ statusCode: res.statusCode, body: body ? JSON.parse(body) : null });
        } catch (e) {
            resolve({ statusCode: res.statusCode, body: body });
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function verify() {
  await request('/_test/reset', 'POST');

  console.log('--- Verifying Stage 1 ---');

  // Verify /tokens
  const resTokens = await request('/tokens', 'POST', {});
  if (resTokens.statusCode !== 200 || !resTokens.body.token) throw new Error('Failed /tokens test');
  console.log('PASS: /tokens');

  // Verify /releases
  const resRel = await request('/releases', 'POST', {});
  if (resRel.statusCode !== 201 || !resRel.body.id) throw new Error('Failed /releases test');
  console.log('PASS: /releases');

  // Verify /advisories
  const resAdv = await request('/advisories', 'POST', {});
  if (resAdv.statusCode !== 201 || !resAdv.body.id) throw new Error('Failed /advisories test');
  console.log('PASS: /advisories');

  // Verify /advisories/{advisory_id}/exploited
  const resExp = await request(`/advisories/${resAdv.body.id}/exploited`, 'POST', {});
  if (resExp.statusCode !== 204) throw new Error('Failed /advisories/{id}/exploited test');
  console.log('PASS: /advisories/{id}/exploited');

  // Verify /exposures
  const resExpList = await request('/exposures', 'GET');
  if (resExpList.statusCode !== 200 || resExpList.body.has_more !== false || !Array.isArray(resExpList.body.exposures)) throw new Error('Failed /exposures test');
  console.log('PASS: /exposures');

  // Verify /plans
  const resPlan = await request('/plans', 'POST', { day: 1, slots: 5 });
  if (resPlan.statusCode !== 201 || !resPlan.body.plan || resPlan.body.plan.day !== 1) throw new Error('Failed /plans test');
  console.log('PASS: /plans');

  // Verify /summary
  const resSum = await request('/summary', 'GET');
  if (resSum.statusCode !== 200 || resSum.body.risk === undefined) throw new Error('Failed /summary test');
  console.log('PASS: /summary');

  // Verify /deployments
  const resDep = await request('/deployments/d1', 'GET');
  if (resDep.statusCode !== 200 || resDep.body.id !== 'd1') throw new Error('Failed /deployments/{id} test');
  console.log('PASS: /deployments/{id}');

  // Verify unauthorized access
  const resAuth = await request('/deployments/d1', 'GET', null, { 'Authorization': 'Bearer other-team' });
  if (resAuth.statusCode !== 404) throw new Error('Failed unauthorized /deployments/{id} test');
  console.log('PASS: Unauthorized /deployments/{id}');

  console.log('--- All Tests Passed ---');
}

verify().catch(err => { console.error('TEST FAILED:', err); process.exit(1); });
