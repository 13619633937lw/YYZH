
const express = require('express');
const winston = require('winston');
const helmet = require('helmet');

const app = express();
app.use(helmet()); // Security
app.use(express.json());

// 1. Logger Config
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});

// 2. Middleware: Validation
const validateLog = (req, res, next) => {
  const { droneId, telemetry } = req.body;
  if (!droneId || !telemetry) {
    return res.status(400).json({ error: 'Invalid payload' });
  }
  // Prevent Injection
  if (typeof droneId !== 'string' || !/^[a-zA-Z0-9-]+$/.test(droneId)) {
    return res.status(400).json({ error: 'Invalid ID format' });
  }
  next();
};

// 3. API Routes
app.post('/auth/login', (req, res) => {
  // Mock Huawei ID Verification
  const { token } = req.body;
  if (token === 'valid_mock_token') {
    res.json({ session: 'sess_12345', role: 'pilot' });
  } else {
    res.status(401).json({ error: 'Auth failed' });
  }
});

app.post('/flight/log', validateLog, (req, res) => {
  const { droneId } = req.body;
  logger.info(`Received log for ${droneId}`);
  // Mock OBS Storage
  res.json({ status: 'archived', storageId: `obs://${droneId}/${Date.now()}.json` });
});

// 4. Export Handler
module.exports.handler = (event, context) => {
  // Cloud Function entry point adapter
  return app; 
};
