const http = require('http');

async function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = { hostname: '127.0.0.1', port: 3000, path: path, method: method, headers: {'Content-Type': 'application/json'} };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve({ body: data ? JSON.parse(data) : null }));
    });
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function run() {
  await request('POST', '/_test/reset');
  const adv = await request('POST', '/advisories');
  const rel = await request('POST', '/releases', { id: 'rel_1', requires: [adv.body.id] });
  await request('POST', `/advisories/${adv.body.id}/exploited`);
  const exp = await request('GET', '/exposures');
  console.log('Exposures:', JSON.stringify(exp.body, null, 2));
}
run();
