
const express = require('express');
const helmet = require('helmet');
const path = require('node:path');
const mongoose = require('mongoose');
const taskRoutes = require('./routes/tasks');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '10kb' }));

  // Liveness probe
  app.get('/api/health/live', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'task-manager-api'
    });
  });

  // Readiness probe
  app.get('/api/health/ready', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;

    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not-ready',
      database: ready ? 'connected' : 'disconnected'
    });
  });

  // Backend API routes
  app.use('/api/tasks', taskRoutes);

  // Serve Angular frontend only outside production.
  // In production, Nginx serves the frontend independently.
  if (process.env.NODE_ENV !== 'production') {
    const frontendPath = path.resolve(__dirname, '../client/dist');

    app.use(express.static(frontendPath));

    app.get(/.*/, (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({
          message: 'API endpoint not found.'
        });
      }

      return res.sendFile(
        path.join(frontendPath, 'index.html'),
        (error) => {
          if (error) next(error);
        }
      );
    });
  }

  // Global error handler: active in both environments.
  app.use((error, _req, res, _next) => {
    console.error(error);

    if (res.headersSent) return;

    const status = error.name === 'ValidationError' ? 400 : 500;

    return res.status(status).json({
      message: status === 400
        ? error.message
        : 'Internal server error.'
    });
  });

  return app;
}

module.exports = { createApp };
