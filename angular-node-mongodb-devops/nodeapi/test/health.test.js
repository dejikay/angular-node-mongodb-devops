const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');

test('GET /api/health/live returns HTTP 200', async () => {
  const response = await request(createApp()).get('/api/health/live');
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ok');
});

test('GET /api/health/ready reports not-ready when MongoDB is disconnected', async () => {
  const originalState = mongoose.connection.readyState;
  // A fresh test process has no open MongoDB connection.
  const response = await request(createApp()).get('/api/health/ready');
  if (originalState !== 1) {
    assert.equal(response.status, 503);
    assert.equal(response.body.database, 'disconnected');
  }
});
