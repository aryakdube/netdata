import express from 'express';
import { getConfig, saveConfig, testConnection } from '../services/netdataService.js';
import { restartScheduler, getSchedulerStatus } from '../services/schedulerService.js';

const router = express.Router();

// GET /api/config - Get active configuration
router.get('/', (req, res) => {
  try {
    const config = getConfig();
    const scheduler = getSchedulerStatus();
    res.json({
      config,
      scheduler
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve configuration: ' + error.message });
  }
});

// POST /api/config - Save configuration and restart scheduler
router.post('/', (req, res) => {
  try {
    const { type, baseUrl, apiKey, spaceId, nodeId, schedule } = req.body;

    if (!type || (type !== 'agent' && type !== 'cloud')) {
      return res.status(400).json({ error: 'Invalid config type. Must be "agent" or "cloud".' });
    }

    if (type === 'agent' && !baseUrl) {
      return res.status(400).json({ error: 'Base URL is required for Agent mode.' });
    }

    if (type === 'cloud' && (!apiKey || !spaceId || !nodeId)) {
      return res.status(400).json({ error: 'API Key, Space ID, and Node ID are required for Cloud mode.' });
    }

    const updatedConfig = {
      type,
      baseUrl: baseUrl || 'http://localhost:19999',
      apiKey: apiKey || '',
      spaceId: spaceId || '',
      nodeId: nodeId || '',
      schedule: schedule || '0 0 * * *'
    };

    const success = saveConfig(updatedConfig);
    if (!success) {
      return res.status(500).json({ error: 'Failed to write configuration to file.' });
    }

    // Restart the cron scheduler to apply the new schedule expression
    restartScheduler();

    res.json({
      message: 'Configuration updated successfully and scheduler re-synchronized.',
      config: updatedConfig,
      scheduler: getSchedulerStatus()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save configuration: ' + error.message });
  }
});

// POST /api/config/test - Test connection to Netdata Agent/Cloud
router.post('/test', async (req, res) => {
  try {
    const { type, baseUrl, apiKey, spaceId, nodeId } = req.body;
    
    // Create temporary config object to test
    const tempConfig = {
      type,
      baseUrl: baseUrl || 'http://localhost:19999',
      apiKey: apiKey || '',
      spaceId: spaceId || '',
      nodeId: nodeId || ''
    };

    const testResult = await testConnection(tempConfig);
    res.json(testResult);
  } catch (error) {
    res.status(500).json({ success: false, message: 'Test connection error: ' + error.message });
  }
});

export default router;
