console.log("[Worker] Processador de tarefas iniciado!");

let counter = 0;

setInterval(() => {
    counter++;
    console.log(`[Worker] Processando lote de dados número ${counter}...`);

    // Simula um travamento aleatório (aprox. 5% de chance de quebrar o worker a cada loop)
    if (Math.random() < 0.05) {
        console.error(`[Worker] ERRO FATAL no lote ${counter}! Memória estourou ou ocorreu falha crítica.`);
        process.exit(1);
    }
}, 3000);
