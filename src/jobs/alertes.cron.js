const cron = require('node-cron');
const logger = require('../utils/logger');

// Wrapper pour logger les erreurs du cron sans crash
const safeRun = (label, fn) => async () => {
    logger.info(`Cron [${label}] démarré`);
    try {
        await fn();
        logger.info(`Cron [${label}] terminé`);
    } catch (err) {
        logger.error(`Cron [${label}] erreur : ${err.message}`, { stack: err.stack });
    }
};

// Import lazy pour éviter les problèmes de chargement circulaire
const getAlertesService = () => require('../modules/alertes/alertes.service');
const getPlanningService = () => require('../modules/planning/planning.service');

logger.info('⏰ Cron des alertes démarré.');

// Chaque jour à 06h00 : vérifier formulaires en retard
cron.schedule('0 6 * * *', safeRun('06h00 — formulaires en retard', () =>
    getAlertesService().verifierFormulairesEnRetard()
));

// Chaque lundi à 07h00 : vérification hebdomadaire
cron.schedule('0 7 * * 1', safeRun('Lundi 07h00 — vérification hebdo', () =>
    getAlertesService().verifierFormulairesEnRetard()
));

// Chaque jour à 07h30 : plannings EN_RETARD
cron.schedule('30 7 * * *', safeRun('07h30 — plannings en retard', () =>
    getPlanningService().marquerEnRetard()
));

// Chaque jour à 18h00 : stocks bas
cron.schedule('0 18 * * *', safeRun('18h00 — stocks bas', () =>
    getAlertesService().verifierStocksBas()
));

// Chaque jour à 23h00 : rappel maintenances du lendemain
cron.schedule('0 23 * * *', safeRun('23h00 — rappels maintenances', async () => {
    const { query } = require('../config/db');
    const alertesService = getAlertesService();

    const demain = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const { rows: plannings } = await query(
        `SELECT p.id, ft.titre, e.nom AS equipement, u.id AS technicien_id
         FROM plannings_maintenance p
         JOIN formulaires_types ft ON ft.id = p.formulaire_type_id
         JOIN equipements e        ON e.id  = p.equipement_id
         JOIN utilisateurs u       ON u.id  = p.technicien_id
         WHERE p.date_prevue = $1 AND p.statut = 'PLANIFIE'`,
        [demain]
    );

    for (const plan of plannings) {
        await alertesService.creer({
            utilisateur_id: plan.technicien_id,
            type_alerte: 'MAINTENANCE_PREVENTIVE',
            message: `📅 Maintenance prévue demain : "${plan.titre}" sur ${plan.equipement}`,
        });
    }
    logger.info(`Rappels maintenances envoyés : ${plannings.length}`);
}));
