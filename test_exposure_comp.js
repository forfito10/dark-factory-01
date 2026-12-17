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
  
  // Create advisory
  const advRes = await request('/advisories', 'POST', { fixedAt: '2026-12-31' });
  const advId = advRes.body.id;
  
  // Create deployment
  await request('/deployments/dep1/scans', 'POST', {});
  
  // Exploit
  await request('/advisories/' + advId + '/exploited', 'POST', {});
  
  // Trigger scan
  await request('/deployments/dep1/scans', 'POST', {});
  
  // Check exposures
  const expRes = await request('/exposures', 'GET');
  console.log('Exposures:', JSON.stringify(expRes.body, null, 2));
  
  if (!expRes.body.exposures || expRes.body.exposures.length === 0) {
      console.error('FAIL: No exposures found');
      process.exit(1);
  } else {
      console.log('PASS');
  }
}

runTests().catch(err => { console.error(err); process.exit(1); });
