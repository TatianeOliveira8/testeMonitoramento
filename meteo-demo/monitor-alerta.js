const http = require('http');
const { exec } = require('child_process');

// Estado dos alertas do sistema (evita disparar notificações em loop)
let alertsState = {
    database: { active: false, name: "Banco de Dados (mongodb-sim)" },
    backend: { active: false, name: "API Backend (backend)" },
    estacaoC: { active: false, name: "Estação Meteorológica C" },
    queueCongestion: { active: false, name: "Fila do Banco de Dados Acumulando" }
};

// Função para disparar a notificação real no Desktop Linux do usuário
function triggerDesktopNotification(title, message, urgency = "normal") {
    // notify-send é a ferramenta nativa de notificação visual do Linux (Ubuntu, Mint, Debian, etc.)
    const cmd = `notify-send -u ${urgency} "${title}" "${message}"`;
    exec(cmd, (err) => {
        if (err) {
            // Se o sistema não tiver notify-send instalado, pelo menos avisamos no log
            console.log(`[Notificação Falhou] ${title} - ${message}`);
        }
    });
}

function checkSystem() {
    // 1. Monitoramento do Banco de Dados
    http.get('http://localhost:3001/raw', (res) => {
        // Se o banco estava offline e voltou
        if (alertsState.database.active) {
            alertsState.database.active = false;
            console.log("\n🟢 ==================================================");
            console.log("🟢 [ALERTA RESOLVIDO] Banco de Dados restabelecido e operando normalmente!");
            console.log("🟢 ==================================================\n");
            
            triggerDesktopNotification("✅ BANCO RESTABELECIDO", "O Banco de Dados (mongodb-sim) voltou a operar normalmente.");
        }
    }).on('error', (err) => {
        // Se o banco acabou de cair
        if (!alertsState.database.active) {
            alertsState.database.active = true;
            console.error("\n🚨 ==================================================");
            console.error("🚨 [ALERTA CRÍTICO] BANCO DE DADOS OFFLINE! Verifique o processo mongodb-sim!");
            console.error("🚨 ==================================================\n");
            
            triggerDesktopNotification("🚨 ALERTA CRÍTICO: BANCO CAIU", "O Banco de Dados (mongodb-sim) parou de rodar! A ingestão de dados meteorológicos foi paralisada.", "critical");
        }
    });

    // 2. Monitoramento do Backend
    http.get('http://localhost:3002/dados', (res) => {
        // Se o backend estava offline e voltou
        if (alertsState.backend.active) {
            alertsState.backend.active = false;
            console.log("\n🟢 ==================================================");
            console.log("🟢 [ALERTA RESOLVIDO] API Backend restabelecida e respondendo!");
            console.log("🟢 ==================================================\n");
            
            triggerDesktopNotification("✅ API BACKEND RESTABELECIDA", "A API Backend (backend) voltou a responder.");
        }
    }).on('error', (err) => {
        // Se o backend acabou de cair
        if (!alertsState.backend.active) {
            alertsState.backend.active = true;
            console.error("\n🚨 ==================================================");
            console.error("🚨 [ALERTA CRÍTICO] API BACKEND OFFLINE! Verifique o processo backend!");
            console.error("🚨 ==================================================\n");
            
            triggerDesktopNotification("🚨 ALERTA CRÍTICO: BACKEND CAIU", "A API Backend (backend) parou de responder! Os usuários não conseguem consultar o painel.", "critical");
        }
    });

    // 3. Monitoramento das Estações Físicas (Cenário 3 - Estação Silenciosa)
    if (!alertsState.backend.active) {
        http.get('http://localhost:3002/status-estacoes', (res) => {
            let body = '';
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => {
                try {
                    const status = JSON.parse(body);
                    const isMorta = status['ESTACAO-C'] && status['ESTACAO-C'].status.includes("MORTA");
                    
                    if (isMorta && !alertsState.estacaoC.active) {
                        alertsState.estacaoC.active = true;
                        console.error("\n⚠️ ==================================================");
                        console.error("⚠️ [ALERTA DE CAMPO] ESTAÇÃO C ESTÁ SILENCIOSA HÁ MAIS DE 45 SEGUNDOS!");
                        console.error("⚠️ ==================================================\n");
                        
                        triggerDesktopNotification("⚠️ ALERTA DE CAMPO: ESTAÇÃO C SILENCIOSA", "A Estação C parou de transmitir dados por mais de 3 ciclos. Necessita manutenção.", "normal");
                    } else if (!isMorta && alertsState.estacaoC.active) {
                        alertsState.estacaoC.active = false;
                        console.log("\n🟢 ==================================================");
                        console.log("🟢 [ALERTA RESOLVIDO] Estação C voltou a transmitir normalmente!");
                        console.log("🟢 ==================================================\n");
                        
                        triggerDesktopNotification("✅ ESTAÇÃO C RESTABELECIDA", "A Estação C voltou a enviar transmissões regularmente.");
                    }
                } catch (e) {
                    // Erro ao decodificar JSON
                }
            });
        }).on('error', () => {});
    }

    // 4. Monitoramento do tamanho da fila (Congestionamento Silencioso)
    if (!alertsState.database.active) {
        http.get('http://localhost:3001/queue-size', (res) => {
            let body = '';
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => {
                try {
                    const data = JSON.parse(body);
                    const size = data.size;
                    
                    if (size >= 6 && !alertsState.queueCongestion.active) {
                        alertsState.queueCongestion.active = true;
                        console.error("\n⚠️ ==================================================");
                        console.error(`⚠️ [ALERTA DE FILA] FILA DE INGESTÃO DO MONGO ACUMULANDO! Tamanho atual: ${size}`);
                        console.error("⚠️ ==================================================\n");
                        
                        triggerDesktopNotification("⚠️ FILA ACUMULANDO", `A fila do MongoDB acumulou ${size} itens brutos! O Processador Worker pode estar lento ou com CPU saturada.`, "normal");
                    } else if (size < 2 && alertsState.queueCongestion.active) {
                        alertsState.queueCongestion.active = false;
                        console.log("\n🟢 ==================================================");
                        console.log("🟢 [ALERTA RESOLVIDO] Fila do MongoDB esvaziada e normalizada!");
                        console.log("🟢 ==================================================\n");
                        
                        triggerDesktopNotification("✅ FILA NORMALIZADA", "A fila de ingestão foi totalmente processada pelo Worker.");
                    }
                } catch (e) {}
            });
        }).on('error', () => {});
    }
}

// Executa o motor de checagem a cada 3 segundos
setInterval(checkSystem, 3000);

console.log("🔔 [Motor de Alertas] Inicializado! Monitorando falhas críticas e gerando notificações no desktop...");
