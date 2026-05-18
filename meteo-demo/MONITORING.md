# 📡 Especificação Técnica de Monitoramento Meteorológico (Pós-Deploy)

Este documento descreve detalhadamente a arquitetura de microserviços, as políticas de monitoramento e os mecanismos de resiliência implementados no simulador de monitoramento meteorológico gerenciado por **PM2** e centralizado por nosso **Painel de Controle Customizado**.

---

## 1. Fluxo e Arquitetura da Informação

O sistema simula um ambiente de produção real com **6 processos independentes**. O fluxo de dados opera de forma assíncrona:

```mermaid
graph TD
    subgraph Campo Físico (Estações Meteorológicas)
        A[Estação A] -->|Dados 10s| Ingest
        B[Estação B] -->|Dados 10s| Ingest
        C[Estação C] -->|Cai após 30s| Ingest
    end

    subgraph Infraestrutura Backend (Serviço de Nuvem)
        Ingest[Receptor - Port 3000] -->|POST /raw| DB[(MongoDB-Sim - Port 3001)]
        Worker[Processador Worker] -->|GET /raw| DB
        Worker -->|Calcula Médias| Worker
        Worker -->|POST /processed| DB
        API[API Backend - Port 3002] -->|GET /processed & /stations| DB
    end

    subgraph Monitoramento e Consumo
        Client[Frontend-Sim] -->|Consome a cada 5s| API
        Vigia[Monitor Alerta] -->|Checagem 3s| DB
        Vigia -->|Checagem 3s| API
        Vigia -->|Falha Crítica| Linux[Real Linux Desktop Alerts]
        Painel[Dashboard Centralizado] -->|Visualização em Tempo Real| Dev[Engenheiro DevOps]
    end
```

---

## 2. Correspondência com as VMs Reais do Projeto

Para fins de simulação de produção, cada processo gerenciado pelo PM2 corresponde a um nó de infraestrutura real em nuvem:

| Nome do Processo (PM2) | Equivalente na Infraestrutura Real | Função Arquitetural |
|:---|:---|:---|
| **`mongodb-sim`** | **VM-DB-01 (Banco de Dados)** | Armazena dados brutos e consolidados. Representa a persistência central do sistema. |
| **`receptor`** | **VM-INGEST-01 (Gateway)** | Porta de entrada virada para a internet. Recebe a telemetria HTTP de campo. |
| **`processador`** | **VM-WORKER-01 (Processamento)** | Executa a agregação matemática de fundo. **Gargalo crítico de CPU (CPU-Bound)**. |
| **`backend`** | **VM-API-01 (API Pública)** | Expõe endpoints HTTP de consulta de dados para painéis e clientes integrados. |
| **`frontend-sim`** | **Painel do Operador (Navegador)** | Simula o cliente final/terminal físico da sala de controle exibindo gráficos. |
| **`monitor-alerta`** | **VM-MONITOR-01 (DevOps/Alerts)** | Servidor de monitoramento isolado (Grafana/Prometheus Alertmanager) vigiando a infraestrutura. |

---

## 3. Comportamento Operacional: Classificação de Estados

Abaixo está a matriz de classificação que define o que é esperado vs. problemático para cada frente do projeto:

### A. Monitoramento de Campo (Estações Meteorológicas)
*   **Ideal (Verde):** As estações A, B e C transmitem a telemetria com sucesso a cada 10s. Status: `SAUDÁVEL`.
*   **Sinal de Alerta (Amarelo):** Alguma estação passa de **15 segundos** sem enviar dados (1 ciclo de atraso). Pode indicar oscilação pontual de sinal GPRS/satélite. Status: `ATRASADA`.
*   **Crítico (Vermelho):** Alguma estação passa de **45 segundos** sem enviar dados (3+ ciclos perdidos). Indica perda de sinal física, falha de bateria ou vandalismo. Status: `MORTA`.

### B. Processamento e Fluxo de Dados (Fila de Ingestão)
*   **Ideal (Verde):** Tamanho da fila no MongoDB entre `0` e `2` itens. O Processador consome a fila a cada 12 segundos sem gargalos.
*   **Sinal de Alerta (Amarelo):** Fila entre `3` e `5` itens. Indica lentidão transitória no processamento matemático.
*   **Crítico (Vermelho):** Fila com **`6` ou mais itens** (Congestionamento Silencioso). Indica que o Processador Worker travou, morreu ou está sobrecarregado, acumulando backlog perigosamente.

### C. Saúde dos Serviços de Nuvem (Processos PM2)
*   **Ideal (Verde):** Todos os 6 processos em status `online`, com uso de CPU < 20%, memória dentro do esperado e contadores de restarts estáveis.
*   **Sinal de Alerta (Amarelo):** Processador com uso de CPU em 100% por 5 segundos devido a cálculos complexos. Indica risco de degradação se compartilhado.
*   **Crítico (Vermelho):** Qualquer serviço (`mongodb-sim`, `backend`, `receptor`) parado (`stopped`), com erro (`errored`), ou com número de restarts crescendo rapidamente.

---

## 4. Cenários Avançados de Falha e Gargalo

### Cenário A: Saturação de CPU por Coabitação (Noisy Neighbor)
*   **O Problema Real:** Se a **VM-WORKER-01** (Processador) e a **VM-API-01** (Backend) coabitam o mesmo servidor físico com apenas **1 núcleo de CPU virtual (Single-Core)**, a sobrecarga de um afeta diretamente o outro.
*   **A Simulação:** A cada 60 segundos, o `processador` executa uma interpolação espacial de matrizes que bloqueia síncronamente o loop por 5 segundos (`100% CPU` visível na tabela do PM2).
*   **O Sintoma Degradado:** Como a CPU física fica 100% saturada pelo Processador, o processo do `backend` (API) fica sem "fatias de tempo" da CPU. Durante esses 5 segundos, qualquer requisição feita pelo cliente ao backend vai **travar**, sofrendo um atraso absurdo ou gerando timeout de conexão (Latência Degradada).
*   **Tratamento no Dashboard:** A tabela do PM2 exibe instantaneamente o `processador` com `100%` de CPU, alertando a equipe para redimensionar a infraestrutura.

### Cenário B: Congestionamento Silencioso (Fila Acumulando)
*   **O Problema Real:** Muitas vezes o banco de dados não cai, mas o sistema de processamento falha em silêncio. O banco diz `online`, mas os dados brutos acumulam sem serem limpos, gerando lag nos dados exibidos.
*   **A Simulação:** Adicionamos a rota `/queue-size` no `mongodb-sim` para verificar a fila de ingestão bruta em tempo real sem limpá-la.
*   **O Sintoma Degradado:** Se o `processador` for desligado (`pm2 stop processador`), o banco continua funcionando perfeito. Porém, a telemetria enviada pelo `receptor` a cada 10s começa a acumular na fila (`rawQueue`).
*   **Tratamento de Alerta:** O `monitor-alerta` vigia o `/queue-size` ativamente. Se o acumulado chegar a **`6` itens**, ele emite o log de alerta no terminal e dispara um balão de notificação no seu desktop: `"⚠️ FILA ACUMULANDO"`, revelando a lentidão silenciosa do Worker.

---

## 5. Limites Operacionais do `ecosystem.config.js`

O arquivo `ecosystem.config.js` define as cercas de contenção automáticas aplicadas pelo PM2 na produção. Veja os limites configurados e o papel humano em cada um:

```javascript
module.exports = {
  apps: [
    {
      name: "mongodb-sim",
      script: "./mongodb-sim.js",
      instances: 1,                 // Roda exatamente em 1 processo fork isolado
      exec_mode: "fork",
      watch: false,                 // False em produção para evitar reload por arquivos temporários
      max_memory_restart: "150M",   // Limite estrito de memória RAM
      env: { NODE_ENV: "development" }
    }
  ]
};
```

### O que o PM2 faz SOZINHO (Intervenção Automática):
*   **Queda Física (Crash/Unhandled Exception):** Se o processo sofrer um erro grave (como a rota `/crash`), o PM2 o reinicia em milissegundos.
*   **Vazamento de Memória (Memory Leak):** Se a fila acumular tanto que o processo passe de **150MB de RAM** (`max_memory_restart`), o PM2 realiza um restart automático ("auto-cura") para liberar a memória física do servidor.

### O que exige INTERVENÇÃO HUMANA (Papel do DevOps):
*   **Saturação de CPU:** O PM2 **não** reinicia processos por uso alto de CPU (porque realizar cálculos pesados é um trabalho válido). Se o processador travar em 100% de CPU gerando lentidão de coabitação, o Engenheiro DevOps precisa escalar o servidor (adicionar mais núcleos de CPU ou separar os processos em VMs diferentes).
*   **Congestionamento Silencioso:** Se a fila acumular, o banco não quebra e a memória pode demorar a estourar. O DevOps precisa intervir (ao ver o alerta visual no dashboard) para debugar por que o worker de processamento ficou lento.
