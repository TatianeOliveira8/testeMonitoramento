module.exports = {
  apps: [
    {
      name: "mongodb-sim",
      script: "./mongodb-sim.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "150M",
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      env: { NODE_ENV: "development" }
    },
    {
      name: "receptor",
      script: "./receptor.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "150M",
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      env: { NODE_ENV: "development" }
    },
    {
      name: "processador",
      script: "./processador.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "150M",
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      env: { NODE_ENV: "development" }
    },
    {
      name: "backend",
      script: "./backend.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "150M",
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      env: { NODE_ENV: "development" }
    },
    {
      name: "frontend-sim",
      script: "./frontend-sim.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "100M",
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      env: { NODE_ENV: "development" }
    },
    {
      name: "monitor-alerta",
      script: "./monitor-alerta.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "100M",
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      env: { NODE_ENV: "development" }
    }
  ]
};
