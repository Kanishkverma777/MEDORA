const { isIP } = require('node:net');
const { ipKeyGenerator } = require('express-rate-limit');

function clientKey(req) {
    // Railway's public edge supplies X-Real-IP. Ignore forwarded headers on direct local requests.
    if (process.env.NODE_ENV === 'production' && process.env.RAILWAY_SERVICE_ID) {
        const address = req.get('x-real-ip');
        if (isIP(address)) return ipKeyGenerator(address);
    }
    return ipKeyGenerator(req.ip);
}

module.exports = { clientKey };
