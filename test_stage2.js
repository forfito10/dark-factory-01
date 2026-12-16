const http = require('http');

async function test() {
  const server = require('child_process').spawn('node', ['challenge/starfield-buildathon-2026/challenges/exposure/stage-2/server.js'], {stdio: 'inherit'});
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

    // Dashboard
    const dashRes = await req('GET', '/dashboard');
    console.log('Dashboard:', dashRes);
    
    if (!dashRes.body.includes('data-testid="dashboard"')) {
        throw new Error('Dashboard missing data-testid');
    }

    // Yanks
    const yankRes = await req('POST', '/yanks', { advisory_id: 'adv_1' });
    console.log('Yank:', yankRes);

    // Freezes
    const freezeRes = await req('POST', '/freezes', { advisory_id: 'adv_1' });
    console.log('Freeze:', freezeRes);

    // Verify
    const exportRes = await req('GET', '/_test/export');
    const state = JSON.parse(exportRes.body);
    console.log('State:', state.yanks, state.freezes);

  } catch (e) {
    console.error(e);
  } finally {
    server.kill();
  }
}

test();
