// PM2 process for the production server (docs/specs/11-deployment.md). Started by deploy/deploy.sh.
// Next.js listens on localhost only; Nginx in front handles HTTPS and the public port.
module.exports = {
  apps: [
    {
      name: "krishna-arts",
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      cwd: __dirname,
      env: { NODE_ENV: "production" },
      // Restart instead of slowing down if memory ever grows past this.
      max_memory_restart: "1G",
      time: true,
    },
  ],
};
