const http = require('http');

async function test() {
  const server = require('child_process').spawn('node', ['challenge/starfield-buildathon-2026/challenges/exposure/stage-1/server.js'], {stdio: 'inherit'});
  await new Promise(resolve => setTimeout(resolve, 2000));

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const req = async (method, path, body = null) => {
      await sleep(100); // Wait between requests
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
    // 1. Reset
    await req('POST', '/_test/reset');

    // 2. Tokens
    const tokenRes = await req('POST', '/tokens');
    console.log('Tokens:', tokenRes);

    // 3. Releases
    const releaseRes = await req('POST', '/releases');
    console.log('Releases:', releaseRes);

    // 4. Advisories
    const advRes = await req('POST', '/advisories');
    console.log('Advisories:', advRes);

    // 5. Exploited
    const advId = JSON.parse(advRes.body).id;
    const exploRes = await req('POST', `/advisories/${advId}/exploited`);
    console.log('Exploited:', exploRes);

    // 6. Deployments/Scans
    const scanRes = await req('POST', '/deployments/dep1/scans');
    console.log('Scans:', scanRes);

    // 7. Deployments GET
    const depRes = await req('GET', '/deployments/dep1');
    console.log('Deployments:', depRes);

    // 8. Deployments/Changes
    const changeRes = await req('POST', '/deployments/dep1/changes');
    console.log('Changes:', changeRes);

    // 9. Summary
    const summaryRes = await req('GET', '/summary');
    console.log('Summary:', summaryRes);

    // 10. Plans
    const planRes = await req('POST', '/plans');
    console.log('Plans:', planRes);

    // 11. Exposures
    const expRes = await req('GET', '/exposures');
    console.log('Exposures:', expRes);

    // 12. Export
    const exportRes = await req('GET', '/_test/export');
    console.log('Export:', exportRes);

  } catch (e) {
    console.error(e);
  } finally {
    server.kill();
  }
}

test();
