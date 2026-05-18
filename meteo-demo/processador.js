const http = require('http');

const dbRawUrl = 'http://localhost:3001/raw';
const dbProcessedUrl = 'http://localhost:3001/processed';

// Worker Processador (Equivale à VM do Processador de Background)
console.log("[Processador] Inicializado e aguardando lotes...");

// Loop de Processamento Regular (Consome do banco ficticio)
setInterval(() => {
    // Busca dados brutos no banco simulado
    http.get(dbRawUrl, (res) => {
        let body = '';
        res.on('data', chunk => { body += chunk.toString(); });
        res.on('end', () => {
            try {
                if (res.statusCode !== 200) return;
                const rawItems = JSON.parse(body);
                if (rawItems.length === 0) return;

                console.log(`[Processador] Consumindo lote de ${rawItems.length} registros brutos...`);

                // Calcula médias fictícias do lote
                let sumTemp = 0, countTemp = 0;
                rawItems.forEach(item => {
                    if (item.metrics && item.metrics.temp) {
                        sumTemp += parseFloat(item.metrics.temp);
                        countTemp++;
                    }
                });

                const processed = {
                    processedAt: Date.now(),
                    recordCount: rawItems.length,
                    averageTemp: countTemp > 0 ? (sumTemp / countTemp).toFixed(2) : "N/A"
                };

                // Salva o resultado no banco simulado
                const postReq = http.request(dbProcessedUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                });
                postReq.on('error', () => {});
                postReq.write(JSON.stringify(processed));
                postReq.end();

                console.log(`[Processador] Lote processado com sucesso. Temperatura média: ${processed.averageTemp}°C`);

            } catch (e) {
                console.error("[Processador] Erro ao decodificar lote:", e.message);
            }
        });
    }).on('error', (err) => {
        // Cenario 1: Banco caido gera aviso de falha do processador aqui
        console.warn(`[Processador] [ALERTA] Banco de dados offline. Aguardando restabelecimento... (${err.message})`);
    });
}, 12000); // Roda a cada 12 segundos


// ==========================================
// CENÁRIO 2: SIMULAÇÃO DE ESTOURO DE CPU
// ==========================================
// A cada 60 segundos, o processador executa uma tarefa pesada de filtragem
// espacial/matemática que bloqueia o Event Loop por 5 segundos intencionalmente.
setInterval(() => {
    console.log(`[Processador] [CPU SPIKE] Iniciando cálculo meteorológico complexo (Matrizes Geoespaciais)...`);
    console.log(`[Processador] [Cenário 2] Travando CPU por 5 segundos. Observe que o PM2 indicará 100% de uso desse processo!`);

    const start = Date.now();
    // Bloqueia a CPU ativamente em loop síncrono
    while (Date.now() - start < 5000) {
        Math.random() * Math.random(); // Operação inútil para ocupar o processador
    }

    console.log(`[Processador] [CPU SPIKE] Cálculo finalizado! Processador voltou a ficar ocioso.`);
}, 60000);
