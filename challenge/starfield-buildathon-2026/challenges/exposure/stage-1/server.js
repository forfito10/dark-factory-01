const http = require('http');

let state = {
  resetCount: 0
};

const server = http.createServer((req, res) => {
  console.log(`Received request: ${req.method} ${req.url}`);
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
  } else if (req.method === 'POST' && req.url === '/_test/reset') {
    state.resetCount++;
    res.writeHead(204);
    res.end();
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(3000, '0.0.0.0', () => {
  console.log('Server running on port 3000');
});
