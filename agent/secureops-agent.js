const si = require('systeminformation');

async function collectMetrics() {
  const [load, memory, disks] = await Promise.all([
    si.currentLoad(),
    si.mem(),
    si.fsSize(),
  ]);
  const diskDetails = disks.map((disk) => ({
    mount: disk.mount,
    usagePercent: Number(disk.use),
  }));
  return {
    cpuPercent: Number(load.currentLoad.toFixed(2)),
    memoryPercent: Number(((memory.used / memory.total) * 100).toFixed(2)),
    disks: diskDetails,
    availabilityStatus: 'UP',
    collectedAt: new Date().toISOString(),
  };
}

async function sendMetrics() {
  const apiUrl = process.env.AGENT_API_URL;
  const hostId = process.env.AGENT_HOST_ID;
  const token = process.env.HOST_AGENT_TOKEN;
  if (!apiUrl || !hostId || !token) {
    throw new Error('AGENT_API_URL, AGENT_HOST_ID and HOST_AGENT_TOKEN are required');
  }
  if (!/^[1-9]\d*$/.test(hostId)) {
    throw new Error('AGENT_HOST_ID must be a positive integer');
  }
  const baseUrl = new URL(apiUrl);
  if (process.env.NODE_ENV === 'production' && baseUrl.protocol !== 'https:') {
    throw new Error('The metrics agent requires HTTPS in production');
  }

  const metrics = await collectMetrics();
  const response = await fetch(
    `${baseUrl.href.replace(/\/$/, '')}/api/v1/hosts/${hostId}/metrics`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(metrics),
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!response.ok) {
    throw new Error(`Metrics endpoint returned HTTP ${response.status}`);
  }
}

async function run() {
  const intervalSeconds = Number(process.env.AGENT_INTERVAL_SECONDS || 60);
  if (!Number.isInteger(intervalSeconds) || intervalSeconds < 60) {
    throw new Error('AGENT_INTERVAL_SECONDS must be an integer of at least 60');
  }
  for (;;) {
    try {
      await sendMetrics();
    } catch (error) {
      console.error('[Agent] Metrics upload failed:', error.message);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalSeconds * 1000));
  }
}

if (require.main === module) {
  run().catch((error) => {
    console.error('[Agent] Startup failed:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { collectMetrics, sendMetrics };
