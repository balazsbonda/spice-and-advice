/**
 * Run dev server under PM2 so it keeps running after the terminal closes
 * and restarts automatically if Next.js crashes.
 *
 * Usage: npm run dev:keep
 * Logs:  npm run dev:keep:logs
 * Stop:  npm run dev:keep:stop
 */
module.exports = {
  apps: [
    {
      name: "spice-and-advice",
      cwd: __dirname,
      script: "npm",
      args: "run dev",
      interpreter: "none",
      autorestart: true,
      watch: false,
      max_restarts: 50,
      min_uptime: "5s",
      restart_delay: 2000,
    },
  ],
};
