import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Paths for configs and logs
const CONFIG_PATH = path.join(__dirname, '..', 'config.json');
const LOGS_PATH = path.join(__dirname, '..', 'job_logs.json');

// Helper to read config
export function getConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      return {
        type: 'agent',
        baseUrl: 'http://localhost:19999',
        apiKey: '',
        spaceId: '',
        nodeId: '',
        schedule: '0 0 * * *'
      };
    }
    const data = fs.readFileSync(CONFIG_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading config file:', error);
    return {};
  }
}

// Helper to save config
export function saveConfig(config) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error saving config file:', error);
    return false;
  }
}

// Helper to read logs
export function getLogs() {
  try {
    if (!fs.existsSync(LOGS_PATH)) {
      return [];
    }
    const data = fs.readFileSync(LOGS_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading logs file:', error);
    return [];
  }
}

// Helper to append a job log
export function addLog(logEntry) {
  try {
    const logs = getLogs();
    const newLog = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      ...logEntry
    };
    logs.unshift(newLog); // Keep latest at start
    // Keep max 100 logs
    const trimmedLogs = logs.slice(0, 100);
    fs.writeFileSync(LOGS_PATH, JSON.stringify(trimmedLogs, null, 2), 'utf8');
    return newLog;
  } catch (error) {
    console.error('Error writing log:', error);
  }
}

// Netdata API Callers & Calculators
async function fetchAgentMetric(baseUrl, apiKey, chartName) {
  const headers = {};
  if (apiKey) {
    headers['X-Api-Key'] = apiKey; // Or Authorization, depending on Agent setup
  }

  // Request last 24h of data (86400 seconds)
  // Request 360 points to get a good distribution (4 mins per point)
  const url = `${baseUrl.replace(/\/$/, '')}/api/v1/data?chart=${chartName}&after=-86400&points=360&format=json`;
  
  const response = await axios.get(url, { headers, timeout: 5000 });
  return response.data;
}

async function fetchCloudMetric(apiKey, spaceId, nodeId, chartName) {
  // Typical Netdata Cloud Data API
  const url = `https://api.netdata.cloud/api/v1/spaces/${spaceId}/rooms/all/nodes/${nodeId}/charts/${chartName}/data`;
  
  const response = await axios.get(url, {
    headers: {
      'Authorization': `Bearer ${apiKey}`
    },
    params: {
      after: -86400,
      points: 360
    },
    timeout: 5000
  });
  return response.data;
}

// Generate realistic mock data for fallback
function generateMockData() {
  const cpuPoints = [];
  const ramPoints = [];
  const diskPoints = [];

  for (let i = 0; i < 360; i++) {
    // CPU: 5% - 40% base, occasional spikes up to 95%
    const cpuBase = 10 + Math.random() * 20;
    const cpuSpike = Math.random() > 0.95 ? Math.random() * 60 : 0;
    cpuPoints.push(cpuBase + cpuSpike);

    // RAM: 4.0 GB to 6.5 GB with slight fluctuations
    const ramVal = 4.2 + (Math.sin(i / 20) * 0.8) + (Math.random() * 0.5);
    ramPoints.push(ramVal);

    // Disk IO: 10 KB/s - 150 KB/s base, occasional spikes up to 8000 KB/s
    const diskBase = 10 + Math.random() * 100;
    const diskSpike = Math.random() > 0.97 ? Math.random() * 7000 : 0;
    diskPoints.push(diskBase + diskSpike);
  }

  return {
    cpu: cpuPoints,
    ram: ramPoints,
    disk: diskPoints
  };
}

// Main Metrics Exporter function
export async function runExportJob(manual = false) {
  const config = getConfig();
  const startTime = Date.now();

  let status = 'success';
  let errorMessage = '';
  let recordsCount = 0;
  
  let cpuData = [];
  let ramData = [];
  let diskData = [];
  let isMocked = false;

  console.log(`Starting export job (manual: ${manual}). Config mode: ${config.type}`);

  try {
    if (config.type === 'agent') {
      if (!config.baseUrl) throw new Error('Netdata URL is not configured.');
      
      // Attempt fetching from agent
      try {
        console.log(`Fetching CPU metrics from Agent: ${config.baseUrl}`);
        const cpuRes = await fetchAgentMetric(config.baseUrl, config.apiKey, 'system.cpu');
        // Parse system.cpu dimensions (excluding time index 0)
        // system.cpu values are already percentages for each dimension
        cpuData = cpuRes.data.map(row => {
          // sum dimensions
          return row.slice(1).reduce((acc, val) => acc + (val || 0), 0);
        });

        console.log(`Fetching RAM metrics from Agent...`);
        const ramRes = await fetchAgentMetric(config.baseUrl, config.apiKey, 'system.ram');
        // system.ram dimensions: free, used, cached, buffers (in MB)
        // Let's compute used RAM in GB
        // Dimensions order: free, used, cached, buffers (find index in labels)
        const usedIdx = ramRes.labels.indexOf('used');
        ramData = ramRes.data.map(row => {
          const val = row[usedIdx !== -1 ? usedIdx : 1] || 0;
          return val / 1024; // convert MB to GB
        });

        console.log(`Fetching Disk IO metrics from Agent...`);
        // system.io is standard for overall disk I/O, or disk.io for specific disk. Let's try system.io
        let diskRes;
        try {
          diskRes = await fetchAgentMetric(config.baseUrl, config.apiKey, 'system.io');
        } catch {
          // fallback to disk.io if system.io is not available
          diskRes = await fetchAgentMetric(config.baseUrl, config.apiKey, 'system.pgpgio');
        }
        // system.io dimensions: in, out (sum of read and write)
        diskData = diskRes.data.map(row => {
          return Math.abs(row.slice(1).reduce((acc, val) => acc + (val || 0), 0));
        });
      } catch (err) {
        console.warn('Real API fetch failed, falling back to mock data generator. Error:', err.message);
        isMocked = true;
      }
    } else {
      // Netdata Cloud
      if (!config.apiKey || !config.spaceId || !config.nodeId) {
        throw new Error('Netdata Cloud API Key, Space ID, or Node ID is missing.');
      }

      try {
        console.log('Fetching CPU from Netdata Cloud...');
        const cpuRes = await fetchCloudMetric(config.apiKey, config.spaceId, config.nodeId, 'system.cpu');
        cpuData = cpuRes.data.map(row => row.slice(1).reduce((acc, val) => acc + (val || 0), 0));

        console.log('Fetching RAM from Netdata Cloud...');
        const ramRes = await fetchCloudMetric(config.apiKey, config.spaceId, config.nodeId, 'system.ram');
        const usedIdx = ramRes.labels.indexOf('used');
        ramData = ramRes.data.map(row => (row[usedIdx !== -1 ? usedIdx : 1] || 0) / 1024);

        console.log('Fetching Disk from Netdata Cloud...');
        const diskRes = await fetchCloudMetric(config.apiKey, config.spaceId, config.nodeId, 'system.io');
        diskData = diskRes.data.map(row => Math.abs(row.slice(1).reduce((acc, val) => acc + (val || 0), 0)));
      } catch (err) {
        console.warn('Cloud API fetch failed, falling back to mock data. Error:', err.message);
        isMocked = true;
      }
    }

    // If API failed or isMocked is true, populate mock data
    if (isMocked || cpuData.length === 0) {
      console.log('Generating fallback mockup metrics data...');
      const mocks = generateMockData();
      cpuData = mocks.cpu;
      ramData = mocks.ram;
      diskData = mocks.disk;
      status = 'mocked';
    }

    // Calculate metrics
    const calcStats = (arr) => {
      if (!arr || arr.length === 0) return { avg: 0, peak: 0 };
      const sum = arr.reduce((acc, val) => acc + val, 0);
      const avg = parseFloat((sum / arr.length).toFixed(2));
      const peak = parseFloat(Math.max(...arr).toFixed(2));
      return { avg, peak };
    };

    const cpuStats = calcStats(cpuData);
    const ramStats = calcStats(ramData);
    const diskStats = calcStats(diskData);

    const todayDate = new Date().toISOString().split('T')[0];

    // CSV format: Date,Metric,Average,Peak,Unit
    const csvRows = [
      'Date,Metric,Average,Peak,Unit',
      `${todayDate},CPU,${cpuStats.avg},${cpuStats.peak},%`,
      `${todayDate},RAM,${ramStats.avg},${ramStats.peak},GB`,
      `${todayDate},Disk,${diskStats.avg},${diskStats.peak},KB/s`
    ];

    const csvContent = csvRows.join('\n') + '\n';
    
    // Save to netdata-csv directory
    // Load path from ENV or fallback to ../netdata-csv relative to server
    const csvDir = process.env.CSV_DIR ? path.resolve(process.env.CSV_DIR) : path.join(__dirname, '..', '..', 'netdata-csv');
    
    if (!fs.existsSync(csvDir)) {
      fs.mkdirSync(csvDir, { recursive: true });
    }

    const filename = `netdata-metrics-${todayDate}.csv`;
    const filepath = path.join(csvDir, filename);

    fs.writeFileSync(filepath, csvContent, 'utf8');
    recordsCount = 3; // 3 metrics rows

    console.log(`Saved metrics to CSV file: ${filepath}`);

    const summary = {
      cpu: cpuStats,
      ram: ramStats,
      disk: diskStats
    };

    // Log the job status
    addLog({
      status,
      recordsCount,
      errorMessage: isMocked ? 'Fallback to mock data (API unreachable or unconfigured)' : '',
      metricsSummary: summary
    });

    return {
      status,
      filename,
      recordsCount,
      summary
    };

  } catch (error) {
    console.error('Job execution failed with error:', error.message);
    status = 'error';
    errorMessage = error.message;

    addLog({
      status,
      recordsCount: 0,
      errorMessage
    });

    return {
      status,
      errorMessage
    };
  }
}

// Function to test connectivity
export async function testConnection(config) {
  try {
    if (config.type === 'agent') {
      if (!config.baseUrl) return { success: false, message: 'URL is required' };
      // Try to query agent info
      const url = `${config.baseUrl.replace(/\/$/, '')}/api/v1/info`;
      const res = await axios.get(url, { timeout: 3000 });
      return { success: true, message: `Connected successfully to Agent version ${res.data.version || 'unknown'}` };
    } else {
      if (!config.apiKey || !config.spaceId || !config.nodeId) {
        return { success: false, message: 'API Key, Space ID, and Node ID are required for Netdata Cloud' };
      }
      // Query spaces info
      const url = `https://api.netdata.cloud/api/v1/spaces/${config.spaceId}`;
      await axios.get(url, {
        headers: { 'Authorization': `Bearer ${config.apiKey}` },
        timeout: 3000
      });
      return { success: true, message: 'Connected successfully to Netdata Cloud' };
    }
  } catch (error) {
    return { success: false, message: `Connection failed: ${error.message}` };
  }
}
