const http = require('http');

async function test() {
  const server = require('child_process').spawn('node', ['server.js'], {stdio: 'inherit', cwd: '/home/hatch/workspace/dark-factory-repo/stage-3'});
  await new Promise(resolve => setTimeout(resolve, 2000));

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const req = async (method, path, body = null) => {
      await sleep(100);
      return new Promise((resolve, reject) => {
        const options = {
          hostname: '127.0.0.1',
          port: 3000,
          path: path,
          method: method,
        };
        
        const req = http.request(options, (res) => {
          let data = '';
          res.on('data', (chunk) => data += chunk);
          res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
        });
        
        req.on('error', (err) => {
            console.error(`Request to ${path} error:`, err);
            resolve({ statusCode: 500, body: 'Error: ' + err.message });
        });

        if (body) {
            req.setHeader('Content-Type', 'application/json');
            req.write(JSON.stringify(body));
        }
        req.end();
      });
  };

  try {
    // Reset
    await req('POST', '/_test/reset');

    // Releases with requires
    const releaseRes = await req('POST', '/releases', { id: 'rel_1', requires: ['rel_2'] });
    console.log('Release 1:', releaseRes);

    // GET /exposures?as_of=...
    const expRes = await req('GET', '/exposures?as_of=2026-12-15T04:30:00.000Z');
    console.log('Exposures:', expRes);

    // Test dependency holding
    // Wait, the advisories endpoint doesn't accept an ID from the request body in the server code
    // Let's check server.js again
    // const id = 'adv_' + Math.random().toString(36).substr(2, 9);
    // state.advisories.push({ id, exploited: false, createdAt: new Date().toISOString() });
    // It ignores the body.
    await req('POST', '/advisories');
    // I need to get the id back from the response
    // Let's just fix the test to parse the response
    const advRes = await req('POST', '/advisories');
    const advId = JSON.parse(advRes.body).id;
    await req('POST', `/advisories/${advId}/exploited`);
    const releaseRes2 = await req('POST', '/releases', { id: 'rel_2', requires: [advId] });
    console.log('Release 2:', releaseRes2);
    
    // Check if Release 2 is exposed
    const exportRes = await req('GET', '/_test/export');
    console.log('Export:', exportRes);

  } catch (e) {
    console.error(e);
  } finally {
    server.kill();
  }
}

test();
