const http = require('http');

const port = 3000;

const server = http.createServer((req, res) => {
    if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Servidor HTTP Receptor ativo e rodando!\n');
    } else if (req.url === '/crash') {
        // Provoca uma queda intencional do processo
        console.error("[Servidor HTTP] Recebida requisição na rota /crash. O processo vai morrer agora!");
        process.exit(1); 
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Rota não encontrada\n');
    }
});

server.listen(port, () => {
    console.log(`[Servidor HTTP] Iniciado na porta ${port}`);
    
    // Simula a chegada de tráfego escrevendo no log de vez em quando
    setInterval(() => {
        console.log(`[Servidor HTTP] Recebendo ping de tráfego rotineiro...`);
    }, 5000);
});
