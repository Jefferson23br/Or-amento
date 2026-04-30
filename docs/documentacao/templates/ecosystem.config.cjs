module.exports = {
  apps: [
    {
      name: "orcamento-backend",
      script: "dist/main.js",
      cwd: "/srv/orcamento/backend",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 3001,
      },
      out_file: "/srv/orcamento/logs/backend-out.log",
      error_file: "/srv/orcamento/logs/backend-error.log",
      time: true,
    },
  ],
};
