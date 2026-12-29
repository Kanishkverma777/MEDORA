const express = require('express');
const { serverConfig } = require('./config');
const { rateLimit } = require('express-rate-limit');
const { errorResponse } = require('./utils/common');
const { clientKey } = require('./utils/helpers/rateLimit.helper');
const apiRoutes = require('./routes');

const app = express();

const limiter = rateLimit({
    keyGenerator: clientKey,
    windowMs: 2 * 60 * 1000,
    max: 120,
    message: { ...errorResponse, message: 'Too many requests. Please try again later.' }
});

app.use(limiter);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api', apiRoutes);

if (require.main === module) {
    app.listen(serverConfig.PORT, () => {
        console.log(`Vaidya API server running on port ${serverConfig.PORT}`);
    });
}

module.exports = app;
