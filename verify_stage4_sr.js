const http = require('http');

async function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: 8080,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(data ? JSON.parse(data) : null);
        } else {
          reject(new Error(`Request failed with status ${res.statusCode}: ${data}`));
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTest() {
  console.log('--- Starting Final Review Test ---');
  try {
    // 1. Health check
    const health = await request('GET', '/health');
    console.log('Health:', health);

    // 2. Reset
    await request('POST', '/_test/reset');
    console.log('Reset complete');

    // 3. Create releases and advisory (Stage 1/2/3 flow)
    const adv = await request('POST', '/advisories');
    console.log('Created advisory:', adv.id);

    const rel1 = await request('POST', '/releases', { id: 'rel_1', requires: [adv.id] });
    const rel2 = await request('POST', '/releases', { id: 'rel_2', requires: ['rel_1'] });
    console.log('Created releases rel_1, rel_2');

    // 4. Exploit advisory
    await request('POST', `/advisories/${adv.id}/exploited`);
    console.log('Exploited advisory');

    // 5. Check exposure
    const exposures = await request('GET', '/exposures');
    console.log('Exposures:', exposures.length);
    if (exposures.some(e => e.release_id === 'rel_2')) {
      console.log('SUCCESS: rel_2 is exposed via dependency chain');
    } else {
      console.log('FAIL: rel_2 not exposed');
    }

    // 6. Test as_of filter (Stage 3)
    const T1 = new Date().toISOString();
    await new Promise(r => setTimeout(r, 1000));
    await request('POST', '/tokens');
    const summaryBefore = await request('GET', '/summary');
    const summaryAsOfT1 = await request('GET', `/summary?as_of=${T1}`);
    console.log('Summary (now):', summaryBefore.tokenCount);
    console.log('Summary (as_of T1):', summaryAsOfT1.tokenCount);
    if (summaryBefore.tokenCount > summaryAsOfT1.tokenCount) {
      console.log('SUCCESS: as_of filtering works for tokens');
    } else {
      console.log('FAIL: as_of filtering failed');
    }

    // 7. Stage 4 endpoints
    await request('POST', `/advisories/${adv.id}/amendments`, { description: 'amended' });
    await request('POST', `/advisories/${adv.id}/withdrawal`, { description: 'withdrawn' });
    console.log('Stage 4 amendments/withdrawal complete');

    console.log('--- Final Review Test Complete ---');
    process.exit(0);
  } catch (err) {
    console.error('Test failed:', err);
    process.exit(1);
  }
}

runTest();
