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

async function verifyStage4() {
  await request('/_test/reset', 'POST');
  console.log('--- Verifying Stage 4 ---');

  // Verify /advisories/{advisory_id}/amendments
  const resAdv = await request('/advisories', 'POST', {});
  const advId = resAdv.body.id;
  const resAmend = await request(`/advisories/${advId}/amendments`, 'POST', { description: 'test amendment' });
  if (resAmend.statusCode !== 204) throw new Error('Failed /advisories/{id}/amendments test');
  console.log('PASS: /advisories/{id}/amendments');

  // Verify /advisories/{advisory_id}/withdrawal
  const resWith = await request(`/advisories/${advId}/withdrawal`, 'POST', { description: 'test withdrawal' });
  if (resWith.statusCode !== 204) throw new Error('Failed /advisories/{id}/withdrawal test');
  console.log('PASS: /advisories/{id}/withdrawal');

  // Verify /acceptances
  const resRel = await request('/releases', 'POST', { id: 'rel1' });
  const resAcc = await request('/acceptances', 'POST', { release_id: 'rel1', advisory_id: advId });
  if (resAcc.statusCode !== 204) throw new Error('Failed /acceptances test');
  console.log('PASS: /acceptances');

  // Verify exposures with asOf
  const now = new Date().toISOString();
  const resExp = await request(`/exposures?as_of=${now}`, 'GET');
  if (resExp.statusCode !== 200) throw new Error('Failed /exposures?as_of test');
  console.log('PASS: /exposures?as_of');

  console.log('--- All Stage 4 Tests Passed ---');
}

verifyStage4().catch(err => { console.error('TEST FAILED:', err); process.exit(1); });
