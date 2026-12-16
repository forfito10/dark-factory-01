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
  console.log('--- Starting Comprehensive Stage 3 Checks ---');

  try {
    // 1. Reset
    await request('POST', '/_test/reset');
    console.log('PASS: Reset');

    // 2. Exposure logic with advisory
    // Adv1 (exploited) -> Rel1 -> Rel2 -> Rel3
    const adv1Res = await request('POST', '/advisories');
    const adv1Id = adv1Res.body.id;
    await request('POST', `/advisories/${adv1Id}/exploited`);
    
    // Rel1 requires Adv1
    const r1 = await request('POST', '/releases', { id: 'rel_1', requires: [adv1Id] });
    
    // Rel2 requires Rel1
    const r2 = await request('POST', '/releases', { id: 'rel_2', requires: ['rel_1'] });
    
    // Rel3 requires Rel2
    const r3 = await request('POST', '/releases', { id: 'rel_3', requires: ['rel_2'] });

    const exposures = await request('GET', '/exposures');
    console.log('Exposures:', JSON.stringify(exposures.body, null, 2));

    // Verify Rel3 is exposed via [rel_2, rel_1, adv1Id]
    const rel3Exposure = exposures.body.find(e => e.release_id === 'rel_3');
    if (rel3Exposure && JSON.stringify(rel3Exposure.via) === JSON.stringify(['rel_2', 'rel_1', adv1Id])) {
        console.log('PASS: Exposure detection with deep dependency path');
    } else {
        console.log('FAIL: Exposure detection incorrect or missing');
        console.log('Expected via: ["rel_2", "rel_1", "' + adv1Id + '"]');
    }

    // 3. Verify as_of for /exposures
    const t1 = new Date().toISOString();
    await new Promise(r => setTimeout(r, 100));
    
    // Adv2 (exploited)
    const adv2Res = await request('POST', '/advisories');
    const adv2Id = adv2Res.body.id;
    await request('POST', `/advisories/${adv2Id}/exploited`);
    await request('POST', '/releases', { id: 'rel_4', requires: [adv2Id] });

    const expNow = await request('GET', '/exposures');
    const expPast = await request('GET', `/exposures?as_of=${t1}`);

    console.log('Exp Now count:', expNow.body.length);
    console.log('Exp Past count:', expPast.body.length);

    if (expNow.body.length > expPast.body.length) {
        console.log('PASS: as_of filtering works for /exposures');
    } else {
        console.log('FAIL: as_of filtering does NOT work for /exposures');
    }

  } catch (err) {
    console.error('Test error:', err);
  }
}

runTests();
