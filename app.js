require('dotenv').config();
require('./src/config/env');  // Valide les variables obligatoires

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');

const logger = require('./src/utils/logger');
const errorHandler = require('./src/middleware/errorHandler');

// ── Routes ────────────────────────────────────────────────────────────
const authRoutes = require('./src/modules/auth/auth.routes');
const usersRoutes = require('./src/modules/users/users.routes');
const formulairesRoutes = require('./src/modules/formulaires/formulaires.routes');
const soumissionsRoutes = require('./src/modules/soumissions/soumissions.routes');
const equipementsRoutes = require('./src/modules/equipements/equipements.routes');
const alertesRoutes = require('./src/modules/alertes/alertes.routes');
const planningRoutes = require('./src/modules/planning/planning.routes');
const stockRoutes = require('./src/modules/stock/stock.routes');
const rapportsRoutes = require('./src/modules/rapports/rapports.routes');
const dashboardRoutes = require('./src/modules/dashboard/dashboard.routes');

const app = express();

// ── Sécurité ─────────────────────────────────────────────────────────
app.use(helmet());
app.set('trust proxy', 1);  // Pour avoir la vraie IP derrière un reverse proxy

app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Body parsing ──────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Logs HTTP (une seule instance morgan) ─────────────────────────────
app.use(morgan(
    process.env.NODE_ENV === 'production' ? 'combined' : 'dev',
    { stream: logger.httpStream }
));

// ── Uploads statiques ─────────────────────────────────────────────────
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

// ── Routes API ────────────────────────────────────────────────────────
const v1 = '/api/v1';
app.use(`${v1}/auth`, authRoutes);
app.use(`${v1}/users`, usersRoutes);
app.use(`${v1}/formulaires`, formulairesRoutes);
app.use(`${v1}/soumissions`, soumissionsRoutes);
app.use(`${v1}/equipements`, equipementsRoutes);
app.use(`${v1}/alertes`, alertesRoutes);
app.use(`${v1}/planning`, planningRoutes);
app.use(`${v1}/stock`, stockRoutes);
app.use(`${v1}/rapports`, rapportsRoutes);
app.use(`${v1}/dashboard`, dashboardRoutes);

// ── Health check ──────────────────────────────────────────────────────
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), env: process.env.NODE_ENV });
});

// ── 404 ───────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({ message: `Route ${req.originalUrl} non trouvée` });
});

// ── Erreurs globales ──────────────────────────────────────────────────
app.use(errorHandler);

// ── Démarrage ─────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
    logger.info(`🚀 Serveur démarré sur http://localhost:${PORT}`, {
        env: process.env.NODE_ENV,
        dir: __dirname,
    });

    // Démarrer le cron APRÈS que le serveur et la DB soient prêts
    require('./src/jobs/alertes.cron');
});

// ── Graceful shutdown ─────────────────────────────────────────────────
process.on('SIGTERM', () => {
    logger.info('SIGTERM reçu — arrêt propre du serveur');
    server.close(() => {
        const { pool } = require('./src/config/db');
        pool.end(() => {
            logger.info('Pool DB fermé');
            process.exit(0);
        });
    });
});

process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Promise Rejection', { reason: String(reason) });
});

module.exports = app;
