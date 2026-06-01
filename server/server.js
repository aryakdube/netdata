import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Load environmental variables
dotenv.config();

// Imports routes
import configRoutes from './routes/configRoutes.js';
import exportRoutes from './routes/exportRoutes.js';

// Import Scheduler service
import { startScheduler } from './services/schedulerService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS
app.use(cors());

// Enable request body JSON parsing
app.use(express.json());

// Initialize folders
const csvDir = process.env.CSV_DIR ? path.resolve(process.env.CSV_DIR) : path.join(__dirname, '..', 'netdata-csv');
if (!fs.existsSync(csvDir)) {
  console.log(`Creating CSV directory at: ${csvDir}`);
  fs.mkdirSync(csvDir, { recursive: true });
}

// Serve static build in production (optional, if frontend is bundled into server/public)
// For dev they run separately (Vite on 5173, backend on 5000)

// Register routes
app.use('/api/config', configRoutes);
app.use('/api/exports', exportRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Start scheduler on launch
startScheduler();

// Start Express server
app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`  Netdata Metrics Exporter Server Running`);
  console.log(`  Port: ${PORT}`);
  console.log(`  CSV Folder: ${csvDir}`);
  console.log(`===============================================`);
});
