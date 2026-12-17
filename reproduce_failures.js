const http = require('http');

function request(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 8080,
      path: path,
      method: method,
      headers: { 'Content-Type': 'application/json' }
    };
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode, body: body ? JSON.parse(body) : null }));
    });
    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function runTests() {
  await request('/_test/reset', 'POST');

  console.log('--- Testing Failure 1: GET /exposures ---');
  const res1 = await request('/exposures', 'GET');
  console.log('Response:', JSON.stringify(res1.body));
  if (Array.isArray(res1.body)) {
      console.log('FAIL: Expected object with has_more + exposures.');
  } else {
      console.log('PASS: Got expected format.');
  }

  console.log('\n--- Testing Failure 2: POST /plans ---');
  const res2 = await request('/plans', 'POST');
  console.log('Response:', JSON.stringify(res2.body));
  if (!res2.body.plan) {
      console.log('FAIL: Expected "plan" key.');
  } else {
      console.log('PASS: Got "plan" key.');
  }

  console.log('\n--- Testing Failure 3: GET /summary ---');
  const res3 = await request('/summary', 'GET');
  console.log('Response:', JSON.stringify(res3.body));
  if (res3.body.risk === undefined) {
      console.log('FAIL: Expected "risk" key.');
  } else {
      console.log('PASS: Got "risk" key.');
  }

  console.log('\n--- Testing Failure 4: GET /deployments/d1 (as other team) ---');
  // How to simulate "as other team"? The API doesn't seem to check team headers. 
  // I will check if it just returns 200 for any deployment ID.
  const res4 = await request('/deployments/nonexistent', 'GET');
  console.log('Response:', res4.statusCode, JSON.stringify(res4.body));
  if (res4.statusCode === 200) {
      console.log('FAIL: Expected 404 for nonexistent deployment.');
  } else {
      console.log('PASS/INCONCLUSIVE: Received', res4.statusCode);
  }

  console.log('\n--- Testing Failure 5: POST /deployments/d1/changes ---');
  const res5 = await request('/deployments/d1/changes', 'POST');
  console.log('Response:', JSON.stringify(res5.body));
  if (!res5.body.deployment || !res5.body.deployment.deployment_id) {
      console.log('FAIL: Expected deployment_id in deployment object.');
  } else {
      console.log('PASS: Got deployment_id.');
  }

  console.log('\n--- Testing Failure 6: POST /tokens ---');
  const res6 = await request('/tokens', 'POST');
  console.log('Response status:', res6.statusCode);
  if (res6.statusCode !== 200) {
      console.log('FAIL: Expected 200, got', res6.statusCode);
  } else {
      console.log('PASS: Got 200.');
  }
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
