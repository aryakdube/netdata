import cron from 'node-cron';
import { getConfig, runExportJob } from './netdataService.js';

let activeCronJob = null;
let currentSchedule = '';

export function startScheduler() {
  const config = getConfig();
  const scheduleExpr = config.schedule || '0 0 * * *';

  if (activeCronJob) {
    activeCronJob.stop();
  }

  console.log(`Initializing cron scheduler with expression: "${scheduleExpr}"`);
  
  try {
    if (!cron.validate(scheduleExpr)) {
      console.error(`Invalid cron expression: "${scheduleExpr}". Falling back to daily at midnight "0 0 * * *".`);
      currentSchedule = '0 0 * * *';
    } else {
      currentSchedule = scheduleExpr;
    }

    activeCronJob = cron.schedule(currentSchedule, async () => {
      console.log(`Cron trigger activated: Fetching Netdata metrics automatically...`);
      try {
        await runExportJob(false);
      } catch (err) {
        console.error('Failed to run scheduled metrics export:', err);
      }
    });

    console.log(`Scheduler successfully started! Status: ACTIVE.`);
  } catch (error) {
    console.error('Error starting cron scheduler:', error);
  }
}

export function getSchedulerStatus() {
  return {
    active: !!activeCronJob,
    schedule: currentSchedule
  };
}

export function restartScheduler() {
  console.log('Restarting scheduler service...');
  startScheduler();
}
