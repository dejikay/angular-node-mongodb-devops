const express = require('express');
const mongoose = require('mongoose');
const Task = require('../models/task');

const router = express.Router();

router.get('/', async (_req, res, next) => {
  try {
    const tasks = await Task.find().sort({ createdAt: -1 }).lean();
    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    if (!title || title.length > 120) {
      return res.status(400).json({ message: 'Title must contain 1 to 120 characters.' });
    }
    const task = await Task.create({ title });
    return res.status(201).json(task);
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID.' });
    }
    const changes = {};
    if (typeof req.body.title === 'string') {
      const title = req.body.title.trim();
      if (!title || title.length > 120) {
        return res.status(400).json({ message: 'Title must contain 1 to 120 characters.' });
      }
      changes.title = title;
    }
    if (typeof req.body.completed === 'boolean') changes.completed = req.body.completed;
    if (Object.keys(changes).length === 0) {
      return res.status(400).json({ message: 'Provide a title or completed value to update.' });
    }
    const task = await Task.findByIdAndUpdate(req.params.id, changes, {
      new: true,
      runValidators: true
    });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    return res.json(task);
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID.' });
    }
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    return res.json({ message: 'Task deleted.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
