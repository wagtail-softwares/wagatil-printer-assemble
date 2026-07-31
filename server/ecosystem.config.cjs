module.exports = {
  apps: [
    {
      name: 'wagatil-server',
      script: 'server.js',
      cwd: '.',
      watch: false,
      autorestart: true,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 5500
      }
    },
    {
      name: 'wagatil-ui',
      script: 'npm',
      args: 'run dev',
      cwd: '..',
      watch: false,
      autorestart: true
    }
  ]
};
