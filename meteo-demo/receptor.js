const http = require('http');

const port = 3000;
const dbUrl = 'http://localhost:3001/raw';

// Servidor Receptor (Equivale à VM Receptor)
const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
        if (req.url === '/ingest' && req.method === 'POST') {
            try {
                const telemetry = JSON.parse(body);
                console.log(`[Receptor] Recebido dados da Estação [${telemetry.stationId}]`);

                // Encaminha os dados brutos para o Banco de Dados (mongodb-sim)
                const dbReq = http.request(dbUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                }, (dbRes) => {
                    if (dbRes.statusCode === 200) {
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: true, status: "Dados encaminhados ao Banco." }));
                    } else {
                        res.writeHead(500);
                        res.end(JSON.stringify({ error: "Banco respondeu com erro." }));
                    }
                });

                dbReq.on('error', (err) => {
                    // Cenario 1: Banco caido gera erro critico de conexao aqui
                    console.error(`[Receptor] [ALERTA CRÍTICO] Falha ao gravar no Banco: ${err.message}`);
                    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ error: "Falha de Conexão com o Banco de Dados Meteorológico." }));
                });

                dbReq.write(JSON.stringify(telemetry));
                dbReq.end();

            } catch (e) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: "JSON Inválido" }));
            }
        } else {
            res.writeHead(404);
            res.end();
        }
    });
});

server.listen(port, () => {
    console.log(`[Receptor] Ouvindo na porta ${port} (Equivale à VM Receptor de Estações)`);
});

// ==========================================
// SIMULADOR DE ESTAÇÕES INTEGRADO
// ==========================================
// Simula 3 estações meteorológicas em campo enviando dados ao receptor.
// O ciclo real seria a cada 2 minutos. Para testes, simulamos a cada 10 segundos.

let stationCycle = 0;

function sendStationTelemetry(stationId, sensorData) {
    const data = {
        stationId,
        timestamp: Date.now(),
        metrics: sensorData
    };

    const req = http.request('http://localhost:3000/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
    }, (res) => {
        // Ignora resposta apenas para manter a simulacao limpa
    });

    req.on('error', () => {
        console.warn(`[Estação ${stationId}] Falha de transmissão. Sem sinal do Receptor.`);
    });

    req.write(JSON.stringify(data));
    req.end();
}

// Loop das Estações
const stationInterval = setInterval(() => {
    stationCycle++;

    // Estação A: Sempre ativa, envia temperatura e umidade
    sendStationTelemetry('ESTACAO-A', { temp: (20 + Math.random()*5).toFixed(1), umid: (60 + Math.random()*10).toFixed(0) });

    // Estação B: Sempre ativa, envia vento e pressão
    sendStationTelemetry('ESTACAO-B', { vento: (5 + Math.random()*12).toFixed(1), pressao: (1012 + Math.random()*4).toFixed(0) });

    // Cenário 3: Estação C - Simula uma falha física de campo
    // Envia dados nos primeiros 3 ciclos (30s) e depois fica SILENCIOSA para sempre!
    if (stationCycle <= 3) {
        sendStationTelemetry('ESTACAO-C', { temp: (22 + Math.random()*2).toFixed(1), pressao: (1014).toFixed(0) });
    } else {
        console.log(`[Simulador Estações] Estação C está em silêncio de transmissão (simulando falha de campo)...`);
    }

}, 10000); // 10s equivale ao ciclo de "2 minutos" acelerado para teste
