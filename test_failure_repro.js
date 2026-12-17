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

async function runTests() {
  await request('/_test/reset', 'POST');
  
  console.log('Testing Failure 1: GET /exposures returns bare list');
  const res1 = await request('/exposures', 'GET');
  if (!res1.body || res1.body.has_more === undefined || !res1.body.exposures) {
    console.error('FAIL: Expected {has_more, exposures}, got', res1.body);
  } else {
    console.log('PASS');
  }

  console.log('Testing Failure 2: POST /plans returns no plan key');
  const res2 = await request('/plans', 'POST', { day: 1, slots: 5 });
  if (!res2.body || !res2.body.plan) {
    console.error('FAIL: Expected {plan: ...}, got', res2.body);
  } else {
    console.log('PASS');
  }

  console.log('Testing Failure 3: GET /summary returns no risk key');
  const res3 = await request('/summary', 'GET');
  if (res3.body.risk === undefined) {
    console.error('FAIL: Expected risk in summary, got', res3.body);
  } else {
    console.log('PASS');
  }

  console.log('Testing Failure 4: GET /deployments/d1 as other team returns 200; expected 404');
  const res4 = await request('/deployments/d1', 'GET', null, { 'Authorization': 'Bearer other-team' });
  if (res4.statusCode !== 404) {
      console.error('FAIL: Expected 404 for team isolation, got', res4.statusCode);
  } else {
      console.log('PASS');
  }

  console.log('Testing Failure 5: POST /deployments/d1/changes returns deployment without deployment_id');
  const res5 = await request('/deployments/d1/changes', 'POST', {});
  if (!res5.body || !res5.body.deployment || !res5.body.deployment.deployment_id) {
    console.error('FAIL: Expected deployment_id, got', res5.body);
  } else {
    console.log('PASS');
  }

  console.log('Testing Failure 6: POST /tokens returns 201; expected 200');
  const res6 = await request('/tokens', 'POST', {});
  if (res6.statusCode !== 200) {
    console.error('FAIL: Expected 200, got', res6.statusCode);
  } else {
    console.log('PASS');
  }

  console.log('Testing Failure 7: Small-quarter simulation fails at plan shape');
  const res7 = await request('/plans', 'POST', { day: 1, slots: 5 });
  if (!res7.body.plan || res7.body.plan.day !== 1 || res7.body.plan.slots !== 5) {
      console.error('FAIL: Expected echoed day+slots in plan response, got', res7.body);
  } else {
      console.log('PASS');
  }
}

runTests().catch(err => { console.error(err); process.exit(1); });
