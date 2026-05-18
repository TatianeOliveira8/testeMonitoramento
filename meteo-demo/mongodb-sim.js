const http = require('http');

const port = 3001;

// Banco de dados em memória
let rawQueue = [];
let processedData = [];
let stationsLastSeen = {};

const server = http.createServer((req, res) => {
    // Parser simples de corpo JSON para POST
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
        try {
            const url = req.url;
            const method = req.method;

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });

            // Rota de Ingestão de Dados Brutos (Receptor insere aqui)
            if (url === '/raw' && method === 'POST') {
                const data = JSON.parse(body);
                rawQueue.push(data);
                
                // Atualiza último envio da estação
                stationsLastSeen[data.stationId] = Date.now();
                
                return res.end(JSON.stringify({ success: true, message: "Dados salvos no MongoDB simulado." }));
            }

            // Rota para o Processador buscar dados brutos (e limpar a fila)
            if (url === '/raw' && method === 'GET') {
                const data = [...rawQueue];
                rawQueue = []; // Limpa fila após leitura (simula consumo)
                return res.end(JSON.stringify(data));
            }

            // Rota para o Processador salvar dados processados
            if (url === '/processed' && method === 'POST') {
                const data = JSON.parse(body);
                processedData.push(data);
                return res.end(JSON.stringify({ success: true }));
            }

            // Rota para o Backend ler dados processados
            if (url === '/processed' && method === 'GET') {
                return res.end(JSON.stringify(processedData));
            }

            // Rota para o Backend ler status das estações
            if (url === '/stations' && method === 'GET') {
                return res.end(JSON.stringify(stationsLastSeen));
            }

            // Rota para ler o tamanho da fila de ingestão sem consumi-la
            if (url === '/queue-size' && method === 'GET') {
                return res.end(JSON.stringify({ size: rawQueue.length }));
            }

            // Rota para testar queda intencional do Banco
            if (url === '/crash' && method === 'GET') {
                console.error("[MongoDB-Sim] ERRO CRÍTICO: Falha de disco rígido detectada. Desligando!");
                process.exit(1);
            }

            res.writeHead(404);
            res.end(JSON.stringify({ error: "Não encontrado" }));

        } catch (e) {
            res.writeHead(400);
            res.end(JSON.stringify({ error: "Erro no JSON ou requisição" }));
        }
    });
});

server.listen(port, () => {
    console.log(`[MongoDB-Sim] Rodando na porta ${port} (Equivale à VM do Banco)`);
});

// Captura sinal de parada do PM2/Administrador
process.on('SIGINT', () => {
    console.log("[MongoDB-Sim] SERVIÇO INTERROMPIDO: O Banco de Dados simulado parou de rodar!");
    process.exit(0);
});
process.on('SIGTERM', () => {
    console.log("[MongoDB-Sim] SERVIÇO INTERROMPIDO: O Banco de Dados simulado parou de rodar!");
    process.exit(0);
});
