module.exports = {
  apps: [
    {
      name: "receptor-http",
      script: "./server.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    },
    {
      name: "processador-worker",
      script: "./worker.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
    }
  ]
};
