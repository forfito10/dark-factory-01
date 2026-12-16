const http = require('http');

async function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: 3000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      }
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data ? JSON.parse(data) : null
        });
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('--- Starting Reproduction of Out-of-Order Defect ---');

  try {
    // 1. Reset
    await request('POST', '/_test/reset');
    
    // 2. Out-of-Order Creation
    // Rel2 depends on Rel1 (but Rel2 created first)
    // Then Rel1 created.
    // Rel2 should NOT be exposed initially, but should be exposed AFTER Rel1 is created IF Rel1 is exposed.
    
    // Actually, the requirement is "dependency tracking ... for releases".
    // If we create Rel2 depends on Rel1, but Rel1 doesn't exist yet, it's just a dependency.
    
    // Let's create:
    // Adv1 (exploited)
    // Rel2 requires Rel1
    // Rel1 requires Adv1
    
    const advRes = await request('POST', '/advisories');
    const advId = advRes.body.id;
    await request('POST', `/advisories/${advId}/exploited`);
    
    // Rel2 requires Rel1 (Rel1 not created yet)
    await request('POST', '/releases', { id: 'rel_2', requires: ['rel_1'] });
    
    // Rel1 requires Adv1
    await request('POST', '/releases', { id: 'rel_1', requires: [advId] });

    const exposures = await request('GET', '/exposures');
    console.log('Exposures:', JSON.stringify(exposures.body, null, 2));

    const rel2Exp = exposures.body.find(e => e.release_id === 'rel_2');
    if (rel2Exp) {
        console.log('PASS: Rel2 correctly exposed after Rel1 created');
    } else {
        console.log('FAIL: Rel2 NOT exposed');
    }

  } catch (err) {
    console.error('Test error:', err);
  }
}

runTests();
