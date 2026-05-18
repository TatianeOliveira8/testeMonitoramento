const http = require('http');

const port = 3002;
const dbProcessedUrl = 'http://localhost:3001/processed';
const dbStationsUrl = 'http://localhost:3001/stations';

// Servidor Backend API (Equivale à VM do Backend)
const server = http.createServer((req, res) => {
    // Rota 1: Entrega dados processados das estações
    if (req.url === '/dados' && req.method === 'GET') {
        http.get(dbProcessedUrl, (dbRes) => {
            let body = '';
            dbRes.on('data', chunk => { body += chunk.toString(); });
            dbRes.on('end', () => {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(body);
            });
        }).on('error', (err) => {
            console.error("[Backend] [ERRO CRÍTICO] Falha ao conectar ao Banco de dados:", err.message);
            res.writeHead(500);
            res.end(JSON.stringify({ error: "Banco de dados Meteorológico offline." }));
        });
    }

    // Rota 2: Monitoramento das Estações (Cenário 3: Estação Silenciosa)
    else if (req.url === '/status-estacoes' && req.method === 'GET') {
        http.get(dbStationsUrl, (dbRes) => {
            let body = '';
            dbRes.on('data', chunk => { body += chunk.toString(); });
            dbRes.on('end', () => {
                try {
                    const stations = JSON.parse(body);
                    const now = Date.now();
                    const statusReport = {};

                    // Lista fixa das 3 estações que deveriam reportar
                    const expectedStations = ['ESTACAO-A', 'ESTACAO-B', 'ESTACAO-C'];

                    expectedStations.forEach(id => {
                        const lastSeen = stations[id];

                        if (!lastSeen) {
                            statusReport[id] = { status: "SEM_SINAL", lastSeen: "Nunca" };
                        } else {
                            const elapsedSeconds = Math.floor((now - lastSeen) / 1000);
                            
                            // Regras de Alerta (Baseado nos ciclos de 10 segundos)
                            let health = "SAUDÁVEL";
                            if (elapsedSeconds > 45) { // 3+ ciclos atrasados
                                health = "MORTA (Crítico - Falha física detectada)";
                            } else if (elapsedSeconds > 15) { // 1+ ciclo atrasado
                                health = "ATRASADA (Alerta - Possível oscilação de sinal)";
                            }

                            statusReport[id] = {
                                status: health,
                                segundosSemReportar: elapsedSeconds,
                                ultimoContato: new Date(lastSeen).toLocaleTimeString()
                            };
                        }
                    });

                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify(statusReport, null, 2));

                } catch (e) {
                    res.writeHead(500);
                    res.end(JSON.stringify({ error: "Erro ao parsear status das estações." }));
                }
            });
        }).on('error', (err) => {
            console.error("[Backend] [ERRO CRÍTICO] Falha ao conectar ao Banco de dados:", err.message);
            res.writeHead(500);
            res.end(JSON.stringify({ error: "Banco offline." }));
        });
    } 
    
    // Rota 3: Testar queda intencional da API Backend
    else if (req.url === '/crash' && req.method === 'GET') {
        console.error("[Backend] [ERRO CRÍTICO] Vazamento fatal de memória detectado! Derrubando API.");
        process.exit(1);
    }
    
    else {
        res.writeHead(404);
        res.end();
    }
});

server.listen(port, () => {
    console.log(`[Backend] API rodando na porta ${port} (Equivale à VM da API de Dados)`);
});

// Captura sinal de parada do PM2/Administrador
process.on('SIGINT', () => {
    console.log("[Backend] SERVIÇO INTERROMPIDO: API Backend parada pelo administrador!");
    process.exit(0);
});
process.on('SIGTERM', () => {
    console.log("[Backend] SERVIÇO INTERROMPIDO: API Backend parada pelo administrador!");
    process.exit(0);
});
