export default {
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
    }
  ]
};
