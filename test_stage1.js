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
  
  // Test tokens
  const tokenRes = await request('/tokens', 'POST');
  if (tokenRes.statusCode !== 201) throw new Error('Failed to create token');
  console.log('Token created:', tokenRes.body);

  // Test releases
  const relRes = await request('/releases', 'POST');
  if (relRes.statusCode !== 201) throw new Error('Failed to create release');
  console.log('Release created:', relRes.body);

  // Test advisories
  const advRes = await request('/advisories', 'POST');
  if (advRes.statusCode !== 201) throw new Error('Failed to create advisory');
  console.log('Advisory created:', advRes.body);

  // Test exploitation
  await request(`/advisories/${advRes.body.id}/exploited`, 'POST');
  
  // Test exposure calculation
  const expRes = await request('/exposures', 'GET');
  console.log('Exposures:', expRes.body);
  if (expRes.body.length !== 1) throw new Error('Exposure not calculated');

  // Test summary
  const sumRes = await request('/summary', 'GET');
  console.log('Summary:', sumRes.body);
  
  console.log('All tests passed!');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
