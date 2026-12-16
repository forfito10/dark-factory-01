const http = require('http');

const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/_test/reset',
    method: 'POST'
};

const req = http.request(options, (res) => {
    console.log('Reset status:', res.statusCode);
    
    // Add import test
    const importOptions = {
        hostname: 'localhost',
        port: 3000,
        path: '/_test/import',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
    };
    const importReq = http.request(importOptions, (res) => {
        console.log('Import status:', res.statusCode);
        
        // Add summary test
        const summaryOptions = {
            hostname: 'localhost',
            port: 3000,
            path: '/summary',
            method: 'GET'
        };
        http.get(summaryOptions, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                console.log('Summary:', data);
            });
        });
    });
    importReq.write(JSON.stringify({ advisories: [{ id: 'adv_1' }] }));
    importReq.end();
});
req.end();
