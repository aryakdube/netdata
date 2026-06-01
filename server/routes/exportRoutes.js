import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getLogs, runExportJob } from '../services/netdataService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Helper to resolve the CSV directory path
function getCsvDir() {
  return process.env.CSV_DIR ? path.resolve(process.env.CSV_DIR) : path.join(__dirname, '..', '..', 'netdata-csv');
}

// GET /api/exports - List all exported CSV files
router.get('/', (req, res) => {
  try {
    const csvDir = getCsvDir();
    
    if (!fs.existsSync(csvDir)) {
      return res.json([]);
    }

    const files = fs.readdirSync(csvDir)
      .filter(file => file.endsWith('.csv'))
      .map(file => {
        const filePath = path.join(csvDir, file);
        const stats = fs.statSync(filePath);
        return {
          filename: file,
          size: stats.size, // in bytes
          createdAt: stats.birthtime || stats.mtime
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); // Newest first

    res.json(files);
  } catch (error) {
    res.status(500).json({ error: 'Failed to list export files: ' + error.message });
  }
});

// GET /api/exports/download/:filename - Download a specific CSV file
router.get('/download/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    
    // Security check to avoid path traversal
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    const csvDir = getCsvDir();
    const filePath = path.join(csvDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.download(filePath, filename);
  } catch (error) {
    res.status(500).json({ error: 'Failed to download file: ' + error.message });
  }
});

// GET /api/exports/preview/:filename - Read CSV file and parse into JSON for chart visualization
router.get('/preview/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    
    // Security check
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return res.status(400).json({ error: 'Invalid filename' });
    }

    const csvDir = getCsvDir();
    const filePath = path.join(csvDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const fileContent = fs.readFileSync(filePath, 'utf8');
    const lines = fileContent.trim().split('\n');
    
    if (lines.length < 2) {
      return res.json([]);
    }

    // Header: Date,Metric,Average,Peak,Unit
    // Rows: 2026-06-01,CPU,15.4,68.2,%
    const parsedData = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const [date, metric, average, peak, unit] = line.split(',');
      parsedData.push({
        date,
        metric,
        average: parseFloat(average) || 0,
        peak: parseFloat(peak) || 0,
        unit
      });
    }

    res.json(parsedData);
  } catch (error) {
    res.status(500).json({ error: 'Failed to preview file: ' + error.message });
  }
});

// POST /api/exports/trigger - Manually trigger an export
router.post('/trigger', async (req, res) => {
  try {
    const result = await runExportJob(true);
    if (result.status === 'error') {
      return res.status(500).json(result);
    }
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Manual trigger failed: ' + error.message });
  }
});

// GET /api/exports/logs - Get run execution history logs
router.get('/logs', (req, res) => {
  try {
    const logs = getLogs();
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch job logs: ' + error.message });
  }
});

export default router;
