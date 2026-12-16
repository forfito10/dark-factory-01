const http = require('http');

function get(path) {
    return new Promise((resolve, reject) => {
        http.get('http://localhost:3000' + path, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
        }).on('error', reject);
    });
}

async function runTest() {
    console.log("--- Starting as_of Query Verification ---");
    // Reset state
    await new Promise(resolve => {
        const req = http.request('http://localhost:3000/_test/reset', { method: 'POST' }, () => resolve());
        req.end();
    });

    // Create a release
    await new Promise(resolve => {
        const req = http.request('http://localhost:3000/releases', { method: 'POST', headers: { 'Content-Type': 'application/json' } }, () => resolve());
        req.write(JSON.stringify({ id: "rel_1" }));
        req.end();
    });

    const T1 = new Date().toISOString();
    console.log("T1:", T1);

    // Create another release after T1
    await new Promise(resolve => setTimeout(resolve, 1000));
    await new Promise(resolve => {
        const req = http.request('http://localhost:3000/releases', { method: 'POST', headers: { 'Content-Type': 'application/json' } }, () => resolve());
        req.write(JSON.stringify({ id: "rel_2" }));
        req.end();
    });

    // Verify /summary?as_of=T1
    const summary = await get('/summary?as_of=' + encodeURIComponent(T1));
    console.log("Summary (as_of=T1):", summary.body);
    if (summary.body.releaseCount === 1) {
        console.log("PASS: Summary filtered correctly");
    } else {
        console.log("FAIL: Summary not filtered correctly");
    }

    // Verify /exposures?as_of=T1
    const exposures = await get('/exposures?as_of=' + encodeURIComponent(T1));
    console.log("Exposures (as_of=T1):", exposures.body);
}

runTest().catch(console.error);
