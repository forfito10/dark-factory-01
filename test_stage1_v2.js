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
  
  // Tokens
  const token = await request('/tokens', 'POST');
  
  // Releases
  const release = await request('/releases', 'POST');
  
  // Advisories
  const adv = await request('/advisories', 'POST');
  await request(`/advisories/${adv.body.id}/exploited`, 'POST');
  
  // Deployments
  const depId = 'dep123';
  await request(`/deployments/${depId}/scans`, 'POST');
  await request(`/deployments/${depId}/changes`, 'POST');
  
  const dep = await request(`/deployments/${depId}`, 'GET');
  if (dep.body.scans.length !== 1 || dep.body.changes.length !== 1) {
    throw new Error('Deployment data mismatch');
  }
  
  // Plans
  await request('/plans', 'POST');
  
  // Summary
  const sum = await request('/summary', 'GET');
  if (sum.body.tokenCount !== 1 || sum.body.releaseCount !== 1 || sum.body.advisoryCount !== 1 || sum.body.planCount !== 1) {
    throw new Error('Summary mismatch');
  }
  
  console.log('All comprehensive tests passed!');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
