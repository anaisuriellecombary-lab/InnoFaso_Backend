const { query } = require('../../config/db');

const getAll = async (utilisateurId, role, { statut, type_alerte, page = 1, limit = 20 }) => {
    const params = [];
    const clauses = [];

    // Les non-admin ne voient que leurs propres alertes
    if (!['ADMIN', 'RESP_MAINT', 'RESP_PROD'].includes(role)) {
        params.push(utilisateurId); clauses.push(`utilisateur_id = $${params.length}`);
    }
    if (statut) { params.push(statut.toUpperCase()); clauses.push(`statut = $${params.length}`); }
    if (type_alerte) { params.push(type_alerte.toUpperCase()); clauses.push(`type_alerte = $${params.length}`); }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const countRes = await query(`SELECT COUNT(*) FROM alertes ${where}`, params);
    const total = parseInt(countRes.rows[0].count);
    params.push(limit, (page - 1) * limit);

    const { rows } = await query(
        `SELECT a.*, e.nom AS equipement_nom, u.nom AS utilisateur_nom, u.prenom AS utilisateur_prenom
     FROM alertes a
     LEFT JOIN equipements e ON e.id = a.equipement_id
     JOIN utilisateurs u      ON u.id = a.utilisateur_id
     ${where}
     ORDER BY a.date_creation DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params
    );
    return { data: rows, total, page, limit };
};

const marquerLue = async (alerteId, utilisateurId) => {
    await query(
        `UPDATE alertes SET statut = 'LUE' WHERE id = $1 AND utilisateur_id = $2`,
        [alerteId, utilisateurId]
    );
};

const marquerTraitee = async (alerteId) => {
    await query(`UPDATE alertes SET statut = 'TRAITEE' WHERE id = $1`, [alerteId]);
};

// Créer une alerte — utilisé par le cron et les services
const creer = async ({ soumission_id = null, equipement_id = null, utilisateur_id,
    type_alerte, message }) => {
    const { rows } = await query(
        `INSERT INTO alertes (soumission_id, equipement_id, utilisateur_id, type_alerte, message, date_envoi)
     VALUES ($1,$2,$3,$4,$5,NOW()) RETURNING id`,
        [soumission_id, equipement_id, utilisateur_id, type_alerte, message]
    );
    return rows[0];
};

// Alerte panne critique — notifier tous les responsables et admins
const creerAlertePanneCritique = async (soumissionId, equipementId, declencheurId) => {
    const { rows: destinataires } = await query(
        `SELECT id FROM utilisateurs
     WHERE actif = TRUE AND role_id IN (
       SELECT id FROM roles WHERE nom IN ('ADMIN','RESP_MAINT')
     )`
    );

    const { rows: equip } = await query('SELECT nom FROM equipements WHERE id = $1', [equipementId]);
    const message = `🔴 Panne critique signalée sur : ${equip[0]?.nom || equipementId}`;

    for (const dest of destinataires) {
        await creer({
            soumission_id: soumissionId, equipement_id: equipementId,
            utilisateur_id: dest.id, type_alerte: 'PANNE_CRITIQUE', message,
        });
    }
};

// Vérifier les formulaires en retard et créer des alertes
const verifierFormulairesEnRetard = async () => {
    const today = new Date();

    // Requête : formulaires actifs dont aucune soumission n'existe pour la période courante
    const { rows: enRetard } = await query(`
    WITH periodes AS (
      SELECT ft.id AS formulaire_type_id, ft.frequence, ft.titre,
        CASE ft.frequence
          WHEN 'JOURNALIER'   THEN CURRENT_DATE
          WHEN 'HEBDOMADAIRE' THEN DATE_TRUNC('week', CURRENT_DATE)::DATE
          WHEN 'MENSUEL'      THEN DATE_TRUNC('month', CURRENT_DATE)::DATE
          ELSE NULL
        END AS debut_periode
      FROM formulaires_types ft WHERE ft.actif = TRUE
        AND ft.frequence IN ('JOURNALIER','HEBDOMADAIRE','MENSUEL')
    )
    SELECT p.formulaire_type_id, p.titre, p.debut_periode
    FROM periodes p
    WHERE p.debut_periode IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM soumissions s
        WHERE s.formulaire_type_id = p.formulaire_type_id
          AND s.statut = 'SOUMIS'
          AND s.date_soumission >= p.debut_periode
      )
  `);

    const { rows: responsables } = await query(
        `SELECT id FROM utilisateurs WHERE actif = TRUE
     AND role_id IN (SELECT id FROM roles WHERE nom IN ('ADMIN','RESP_MAINT','RESP_PROD'))`
    );

    for (const form of enRetard) {
        for (const resp of responsables) {
            // Éviter les doublons d'alertes aujourd'hui
            const { rows: existing } = await query(
                `SELECT id FROM alertes
         WHERE type_alerte = 'FORMULAIRE_EN_RETARD'
           AND utilisateur_id = $1
           AND message LIKE $2
           AND date_creation >= CURRENT_DATE`,
                [resp.id, `%${form.titre}%`]
            );
            if (existing.length === 0) {
                await creer({
                    utilisateur_id: resp.id,
                    type_alerte: 'FORMULAIRE_EN_RETARD',
                    message: `⏰ Formulaire non rempli : "${form.titre}" — prévu depuis ${form.debut_periode}`,
                });
            }
        }
    }
    console.log(`✅ Vérification formulaires en retard : ${enRetard.length} retard(s) détecté(s)`);
};

// Vérifier les stocks bas
const verifierStocksBas = async () => {
    const { rows: stocksBas } = await query(
        `SELECT pr.id, pr.designation, pr.quantite_stock, pr.seuil_alerte, e.nom AS equipement_nom
     FROM pieces_rechange pr
     JOIN equipements e ON e.id = pr.equipement_id
     WHERE pr.quantite_stock <= pr.seuil_alerte`
    );

    const { rows: responsables } = await query(
        `SELECT id FROM utilisateurs WHERE actif = TRUE
     AND role_id IN (SELECT id FROM roles WHERE nom IN ('ADMIN','RESP_MAINT'))`
    );

    for (const piece of stocksBas) {
        for (const resp of responsables) {
            const { rows: existing } = await query(
                `SELECT id FROM alertes WHERE type_alerte = 'STOCK_BAS'
         AND utilisateur_id = $1 AND message LIKE $2 AND date_creation >= CURRENT_DATE`,
                [resp.id, `%${piece.designation}%`]
            );
            if (existing.length === 0) {
                await creer({
                    utilisateur_id: resp.id, type_alerte: 'STOCK_BAS',
                    message: `📦 Stock bas : "${piece.designation}" (${piece.equipement_nom}) — ${piece.quantite_stock} unité(s) restante(s) / seuil : ${piece.seuil_alerte}`,
                });
            }
        }
    }
};

module.exports = { getAll, marquerLue, marquerTraitee, creer, creerAlertePanneCritique, verifierFormulairesEnRetard, verifierStocksBas };