# Fast Assessment - Docker Setup

Este projeto está configurado para rodar em containers Docker com um ambiente completo de desenvolvimento e produção.

## Pré-requisitos

- Docker (versão 20.10+)
- Docker Compose (versão 1.29+)

## Estrutura de Serviços

O `docker-compose.yml` orquestra 3 serviços:

1. **PostgreSQL Database** (porta 5432)
   - Banco de dados para a aplicação
   - Volume persistente: `postgres_data`

2. **Backend API** (porta 3001)
   - Express.js + TypeScript
   - Node.js 22-alpine
   - Conexão com banco de dados

3. **Frontend Web** (porta 8080)
   - React + Vite + TypeScript
   - Nginx para servir arquivos estáticos
   - SPA routing configurado

## Configuração Inicial

### 1. Copiar variáveis de ambiente

```bash
cp .env.example .env
```

Edite o arquivo `.env` e configure as variáveis necessárias:
- `DB_USER` - Usuário do PostgreSQL
- `DB_PASSWORD` - Senha do PostgreSQL
- `DB_NAME` - Nome do banco de dados
- `JWT_SECRET` - Chave secreta para JWT
- `AI_API_KEY` - Chave da API de IA (se aplicável)

### 2. Construir as imagens

```bash
docker-compose build
```

Ou para reconstruir sem cache:

```bash
docker-compose build --no-cache
```

### 3. Iniciar os serviços

```bash
docker-compose up -d
```

A flag `-d` executa em modo detached (background).

## Acessar os Serviços

- **Frontend**: http://localhost:8080
- **Backend API**: http://localhost:3001
- **PostgreSQL**: localhost:5432

## Comandos Úteis

### Visualizar logs

```bash
# Todos os serviços
docker-compose logs -f

# Serviço específico
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f db
```

### Parar os serviços

```bash
docker-compose down
```

### Parar e remover volumes (cuidado: apaga dados!)

```bash
docker-compose down -v
```

### Acessar o terminal do serviço

```bash
# Backend
docker-compose exec backend sh

# Frontend
docker-compose exec frontend sh

# Database
docker-compose exec db psql -U user -d dev_joy_meter
```

### Reconstruir um serviço específico

```bash
docker-compose up -d --build backend
docker-compose up -d --build frontend
```

## Estrutura do Projeto

```
fast-assessment/
├── backend/
│   ├── Dockerfile           # Build multi-stage otimizado
│   ├── src/                 # Código TypeScript
│   ├── migrations/          # Scripts SQL de migração
│   ├── package.json         # Dependências Node.js
│   └── tsconfig.json        # Configuração TypeScript
│
├── frontend/
│   ├── Dockerfile           # Build com Nginx
│   ├── src/                 # Código React + Vite
│   ├── package.json         # Dependências Node.js
│   └── vite.config.ts       # Configuração Vite
│
├── docker-compose.yml       # Orquestração de serviços
├── .env.example             # Variáveis de exemplo
├── .dockerignore             # Arquivos ignorados no build
└── README-DOCKER.md         # Este arquivo
```

## Dockerfiles Explicados

### Backend (Node.js + Express)

- **Build Multi-Stage**: Reduz o tamanho da imagem final
- **Imagem Base**: `node:22-alpine` (12MB vs 400MB+ de linux)
- **Health Check**: Verifica se a API está respondendo
- **Production Ready**: Usa apenas dependências de produção

### Frontend (React + Vite)

- **Build Multi-Stage**: Compila o React/Vite e serve com Nginx
- **Nginx**: Servidor HTTP otimizado para assets estáticos
- **SPA Routing**: Configurado para Single Page Application
- **Compression**: Gzip habilitado para assets
- **Cache**: Caching otimizado para arquivos estáticos

## Notas de Produção

Para ambiente de produção:

1. **Variáveis Seguras**:
   - Usar `.env` seguro (não commitar no git)
   - Implementar Secret Management (AWS Secrets, Vault, etc)

2. **Volumes**:
   - Implementar backup automático do PostgreSQL
   - Usar volumes persistentes em cloud (EBS, etc)

3. **Networking**:
   - Implementar Reverse Proxy (Traefik, Nginx)
   - SSL/TLS com Let's Encrypt
   - Configurar CORS adequadamente

4. **Performance**:
   - Usar CDN para assets estáticos
   - Redis para cache/session
   - Database read replicas se necessário

5. **Monitoring**:
   - Prometheus + Grafana
   - ELK Stack para logs
   - Alertas e notificações

6. **Deployment**:
   - Usar Kubernetes ou Docker Swarm
   - CI/CD com GitHub Actions, GitLab CI, etc
   - Health checks e auto-restart

## Troubleshooting

### A aplicação não inicia

```bash
# Verifique os logs
docker-compose logs

# Verifique se as portas estão em uso
netstat -an | grep 3001
netstat -an | grep 8080
netstat -an | grep 5432
```

### Banco de dados não conecta

```bash
# Verifique a conectividade
docker-compose exec backend ping db

# Verifique as credenciais
docker-compose exec db psql -U user -d dev_joy_meter
```

### Permissões do Docker

Se receber erro de permissão no Linux:

```bash
sudo usermod -aG docker $USER
# Faça logout e login novamente
```

## Desenvolvimento Local

Para desenvolvimento local sem Docker:

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend (em outro terminal)
cd frontend
npm install
npm run dev
```

Acessar Frontend: http://localhost:5173

## Suporte

Para problemas ou dúvidas:
1. Verifique os logs: `docker-compose logs -f`
2. Verifique a saúde dos serviços: `docker-compose ps`
3. Consulte a documentação oficial: 
   - Docker: https://docs.docker.com/
   - Docker Compose: https://docs.docker.com/compose/
