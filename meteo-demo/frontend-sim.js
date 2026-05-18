const http = require('http');

const backendDataUrl = 'http://localhost:3002/dados';
const backendStatusUrl = 'http://localhost:3002/status-estacoes';

console.log("[Frontend-Sim] Simulação de painel do usuário iniciada!");
console.log("[Frontend-Sim] Fazendo requisições ao Backend a cada 5 segundos...");

setInterval(() => {
    // 1. Busca dados meteorológicos
    http.get(backendDataUrl, (res) => {
        let body = '';
        res.on('data', chunk => { body += chunk.toString(); });
        res.on('end', () => {
            if (res.statusCode === 200) {
                const data = JSON.parse(body);
                const last = data[data.length - 1];
                if (last) {
                    console.log(`[Frontend-Sim] [Painel Usuário] Média de Temp Atual: ${last.averageTemp}°C (Registros processados no lote: ${last.recordCount})`);
                } else {
                    console.log(`[Frontend-Sim] [Painel Usuário] Sem dados processados disponíveis ainda.`);
                }
            } else {
                console.error(`[Frontend-Sim] [ERRO] Falha ao renderizar dados. Código: ${res.statusCode}`);
            }
        });
    }).on('error', (err) => {
        console.error(`[Frontend-Sim] [CRÍTICO] Backend indisponível para o cliente: ${err.message}`);
    });

    // 2. Busca status de saúde das estações em campo (Cenário 3)
    http.get(backendStatusUrl, (res) => {
        let body = '';
        res.on('data', chunk => { body += chunk.toString(); });
        res.on('end', () => {
            if (res.statusCode === 200) {
                const status = JSON.parse(body);
                console.log(`[Frontend-Sim] [Status Estações]`);
                Object.keys(status).forEach(id => {
                    const s = status[id];
                    let indicator = "🟢";
                    if (s.status.includes("ATRASADA")) indicator = "🟡";
                    if (s.status.includes("MORTA")) indicator = "🔴";
                    
                    console.log(`   - ${indicator} ${id}: ${s.status} (Sem sinal há: ${s.segundosSemReportar || 0}s)`);
                });
            }
        });
    }).on('error', () => {
        // Ignora para não poluir os logs se o backend cair
    });

}, 5000);
