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
  console.log('--- Starting Stage 3 Checks ---');

  try {
    // 1. Reset
    await request('POST', '/_test/reset');
    console.log('PASS: Reset');

    // 2. Create releases with dependencies
    // rel_1
    // rel_2 -> rel_1
    // rel_3 -> rel_2
    const r1 = await request('POST', '/releases', { id: 'rel_1' });
    const r2 = await request('POST', '/releases', { id: 'rel_2', requires: ['rel_1'] });
    const r3 = await request('POST', '/releases', { id: 'rel_3', requires: ['rel_2'] });

    console.log('Checking releases...');
    const exportData = await request('GET', '/_test/export');
    const rels = exportData.body.releases;
    const findRel = (id) => rels.find(r => r.id === id);

    if (findRel('rel_1') && findRel('rel_2').requires.includes('rel_1') && findRel('rel_3').requires.includes('rel_2')) {
      console.log('PASS: Releases created with dependencies');
    } else {
      console.log('FAIL: Releases or dependencies missing');
      console.log(JSON.stringify(rels, null, 2));
    }

    // 3. Verify as_of query param
    // We need to see if the implementation actually filters by time.
    // The current implementation in server.js DOES NOT seem to filter.
    // Let's verify by creating something, waiting, and querying with an old timestamp.

    const t1 = new Date().toISOString();
    await new Promise(r => setTimeout(r, 100));
    await request('POST', '/tokens'); // This creates a token NOW
    
    const summaryNow = await request('GET', '/summary');
    const summaryPast = await request('GET', `/summary?as_of=${t1}`);

    console.log('Summary Now:', summaryNow.body);
    console.log('Summary Past (as_of):', summaryPast.body);

    if (summaryNow.body.tokenCount > 0 && summaryPast.body.tokenCount === 0) {
      console.log('PASS: as_of filtering works for /summary');
    } else {
      console.log('FAIL: as_of filtering does NOT work for /summary (or implementation is incomplete)');
    }

    // 4. Verify 'via' in exposures
    // (Exposure logic seems completely missing from server.js based on my read)
    const exposures = await request('GET', '/exposures');
    console.log('Exposures:', exposures.body);
    if (exposures.body.length === 0) {
        console.log('INFO: Exposures list is empty. Checking if logic exists in code.');
    }

  } catch (err) {
    console.error('Test error:', err);
  }
}

runTests();
