const { exec } = require('child_process');
const http = require('http');

// Códigos de cores ANSI para deixar o terminal lindo e premium
const colors = {
    reset: "\x1b[0m",
    bright: "\x1b[1m",
    green: "\x1b[32m",
    red: "\x1b[31m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    cyan: "\x1b[36m",
    white: "\x1b[37m",
    bgRed: "\x1b[41m",
    bgGreen: "\x1b[42m",
    bgYellow: "\x1b[43m"
};

// Configurações de monitoramento
const DB_URL = 'http://localhost:3001/raw';
const BACKEND_URL = 'http://localhost:3002/dados';
const STATUS_URL = 'http://localhost:3002/status-estacoes';

async function checkHealth(url) {
    return new Promise((resolve) => {
        const req = http.get(url, (res) => {
            if (res.statusCode === 200) {
                resolve({ online: true, statusCode: res.statusCode });
            } else {
                resolve({ online: true, statusCode: res.statusCode }); // respondeu mas deu erro
            }
        });
        req.on('error', () => {
            resolve({ online: false, statusCode: 500 });
        });
        req.setTimeout(1500, () => {
            req.destroy();
            resolve({ online: false, statusCode: 408 });
        });
    });
}

async function getStationsStatus() {
    return new Promise((resolve) => {
        http.get(STATUS_URL, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(body));
                } catch {
                    resolve(null);
                }
            });
        }).on('error', () => resolve(null));
    });
}

async function getQueueSize() {
    return new Promise((resolve) => {
        http.get('http://localhost:3001/queue-size', (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(body).size);
                } catch {
                    resolve(0);
                }
            });
        }).on('error', () => resolve(0));
    });
}

function getPM2List() {
    return new Promise((resolve) => {
        exec('npx pm2 jlist', (err, stdout) => {
            if (err) {
                resolve([]);
                return;
            }
            try {
                const list = JSON.parse(stdout);
                // Filtra apenas os processos do meteo-demo
                const meteoProcesses = ["mongodb-sim", "receptor", "processador", "backend", "frontend-sim", "monitor-alerta"];
                resolve(list.filter(p => meteoProcesses.includes(p.name)));
            } catch {
                resolve([]);
            }
        });
    });
}

async function renderDashboard() {
    console.clear();
    
    const pm2List = await getPM2List();
    const dbHealth = await checkHealth(DB_URL);
    const backendHealth = await checkHealth(BACKEND_URL);
    const stations = await getStationsStatus();
    const queueSize = await getQueueSize();

    // Formata o status da fila de ingestão
    let queueStatus = `${colors.green}${queueSize} itens (Normal)${colors.reset}`;
    if (queueSize >= 6) {
        queueStatus = `${colors.red}${queueSize} itens (🚨 CONGESTIONADA - WORKER LENTO)${colors.reset}`;
    } else if (queueSize >= 3) {
        queueStatus = `${colors.yellow}${queueSize} itens (⚠️ Acumulando)${colors.reset}`;
    }

    // Cabeçalho Premium
    console.log(`${colors.cyan}========================================================================================${colors.reset}`);
    console.log(`${colors.bright}${colors.cyan}   📡 PAINEL CENTRALIZADO DE MONITORAMENTO METEOROLÓGICO (PÓS-DEPLOY) 📡${colors.reset}`);
    console.log(`${colors.cyan}========================================================================================${colors.reset}`);
    console.log(` Atualizado em: ${new Date().toLocaleTimeString()} | Sistema Operacional: Linux`);
    console.log(` Status Geral: ${dbHealth.online && backendHealth.online ? colors.green + "🟢 SAUDÁVEL" : colors.red + "🚨 EM ALERTA"}${colors.reset} | Fila MongoDB: ${queueStatus}\n`);

    // Tabela de Processos PM2
    console.log(`${colors.bright}${colors.white}┌─────┬─────────────────────┬──────────────┬─────────┬──────────┬──────────┬─────────────┐${colors.reset}`);
    console.log(`${colors.bright}${colors.white}│ ID  │ Nome do Serviço     │ Status       │ CPU     │ Memória  │ Restarts │ PID         │${colors.reset}`);
    console.log(`${colors.bright}${colors.white}├─────┼─────────────────────┼──────────────┼─────────┼──────────┼──────────┼─────────────┤${colors.reset}`);

    pm2List.sort((a, b) => a.pm2_env.pm_id - b.pm2_env.pm_id).forEach(p => {
        const id = String(p.pm2_env.pm_id).padEnd(3);
        const name = p.name.padEnd(19);
        
        let status = p.pm2_env.status;
        let statusStr = "";
        if (status === "online") {
            statusStr = `${colors.green}online      ${colors.reset}`;
        } else if (status === "stopped") {
            statusStr = `${colors.red}stopped     ${colors.reset}`;
        } else {
            statusStr = `${colors.yellow}${status.padEnd(12)}${colors.reset}`;
        }

        const cpu = String(p.monit.cpu + "%").padEnd(7);
        
        const memMB = (p.monit.memory / 1024 / 1024).toFixed(1);
        const mem = String(memMB + " MB").padEnd(8);
        
        const restarts = String(p.pm2_env.restart_time).padEnd(8);
        const pid = String(p.pid || "0").padEnd(11);

        console.log(`│ ${id} │ ${name} │ ${statusStr} │ ${cpu} │ ${mem} │ ${restarts} │ ${pid} │`);
    });

    console.log(`${colors.bright}${colors.white}└─────┴─────────────────────┴──────────────┴─────────┴──────────┴──────────┴─────────────┘${colors.reset}\n`);

    // Painel Centralizado de Alertas Ativos
    console.log(`${colors.bright}${colors.white}┌──────────────────────────────────────────────────────────────────────────────────────┐${colors.reset}`);
    console.log(`${colors.bright}${colors.white}│                        🚨 CENTRAL DE ALERTAS ATIVOS NO SISTEMA                       │${colors.reset}`);
    console.log(`${colors.bright}${colors.white}├──────────────────────────────────────────────────────────────────────────────────────┤${colors.reset}`);

    let activeAlertsCount = 0;

    // Alerta Banco de Dados
    if (!dbHealth.online) {
        console.log(`│ ${colors.bgRed}${colors.white} 🚨 ALERTA CRÍTICO ${colors.reset} ${colors.red}O Banco de Dados (mongodb-sim) está OFFLINE! Ingestão paralisada.     ${colors.reset} │`);
        activeAlertsCount++;
    }

    // Alerta API Backend
    if (!backendHealth.online) {
        console.log(`│ ${colors.bgRed}${colors.white} 🚨 ALERTA CRÍTICO ${colors.reset} ${colors.red}A API Backend (backend) está OFFLINE! Usuários sem acesso aos dados.  ${colors.reset} │`);
        activeAlertsCount++;
    }

    // Alertas de Estações Físicas
    if (stations && !stations.error) {
        Object.keys(stations).forEach(id => {
            const stat = stations[id];
            if (stat && stat.status) {
                if (stat.status.includes("MORTA")) {
                    console.log(`│ ${colors.bgYellow}${colors.white} ⚠️ ALERTA CAMPO   ${colors.reset} ${colors.yellow}Estação [${id}] está MORTA! Sem sinal físico há ${stat.segundosSemReportar}s.       ${colors.reset} │`);
                    activeAlertsCount++;
                } else if (stat.status.includes("ATRASADA")) {
                    console.log(`│ ${colors.yellow} ⚠️ AVISO CAMPO    ${colors.reset} ${colors.yellow}Estação [${id}] está com sinal instável (Atrasada há ${stat.segundosSemReportar}s).  ${colors.reset} │`);
                    activeAlertsCount++;
                }
            }
        });
    // Alerta de Congestionamento de Fila (Congestionamento Silencioso)
    if (queueSize >= 6) {
        console.log(`│ ${colors.bgYellow}${colors.white} ⚠️ FILA MONGO     ${colors.reset} ${colors.yellow}Fila acumulando [${String(queueSize).padEnd(2)} itens]! Processador muito lento ou com CPU saturada.  ${colors.reset} │`);
        activeAlertsCount++;
    }

    // Se tudo estiver OK
    if (activeAlertsCount === 0) {
        console.log(`│                                                                                      │`);
        console.log(`│            ${colors.green}🟢 TODOS OS SISTEMAS E SERVIÇOS OPERANDO EM ESTADO SAUDÁVEL E VERDE ${colors.reset}           │`);
        console.log(`│                                                                                      │`);
    }

    console.log(`${colors.bright}${colors.white}└──────────────────────────────────────────────────────────────────────────────────────┘${colors.reset}`);
    console.log(` Pressione ${colors.bright}Ctrl+C${colors.reset} para fechar o Painel Centralizado.`);
}

// Roda a renderização a cada 1.5 segundos
setInterval(renderDashboard, 1500);
renderDashboard();
