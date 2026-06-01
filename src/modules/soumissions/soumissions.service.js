const { query, transaction } = require('../../config/db');
const { logAudit } = require('../../middleware/auditLogger');
const alertesService = require('../alertes/alertes.service');
const paginate = require('../../utils/pagination');

const getAll = async ({ page = 1, limit = 20, formulaire_type_id, equipement_id,
    utilisateur_id, statut, date_debut, date_fin, module: mod }) => {
    const params = [];
    const clauses = [];

    const add = (val, sql) => { params.push(val); clauses.push(`${sql}$${params.length}`); };

    if (formulaire_type_id) add(formulaire_type_id, 's.formulaire_type_id = ');
    if (equipement_id) add(equipement_id, 's.equipement_id = ');
    if (utilisateur_id) add(utilisateur_id, 's.utilisateur_id = ');
    if (statut) add(statut.toUpperCase(), 's.statut = ');
    if (date_debut) add(date_debut, 's.date_soumission::DATE >= ');
    if (date_fin) add(date_fin, 's.date_soumission::DATE <= ');
    if (mod) add(mod.toUpperCase(), 'ft.module = ');

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const countRes = await query(
        `SELECT COUNT(*) FROM soumissions s
         JOIN formulaires_types ft ON ft.id = s.formulaire_type_id ${where}`,
        params
    );
    const total = parseInt(countRes.rows[0].count);
    const { offset, meta } = paginate(page, limit, total);

    params.push(limit, offset);
    const { rows } = await query(
        `SELECT s.id, s.statut, s.date_soumission, s.source,
             ft.code AS formulaire_code, ft.titre AS formulaire_titre, ft.module, ft.frequence,
             u.nom AS operateur_nom, u.prenom AS operateur_prenom, u.email AS operateur_email,
             e.nom AS equipement_nom, e.code_ref AS equipement_code
         FROM soumissions s
         JOIN formulaires_types ft ON ft.id = s.formulaire_type_id
         JOIN utilisateurs u       ON u.id  = s.utilisateur_id
         LEFT JOIN equipements e   ON e.id  = s.equipement_id
         ${where}
         ORDER BY s.date_soumission DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params
    );

    return { data: rows, meta };
};

const getById = async (id) => {
    const { rows: soum } = await query(
        `SELECT s.*, ft.code, ft.titre, ft.module, ft.frequence,
             u.nom AS operateur_nom, u.prenom AS operateur_prenom, u.id AS operateur_id,
             e.nom AS equipement_nom
         FROM soumissions s
         JOIN formulaires_types ft ON ft.id = s.formulaire_type_id
         JOIN utilisateurs u       ON u.id  = s.utilisateur_id
         LEFT JOIN equipements e   ON e.id  = s.equipement_id
         WHERE s.id = $1`,
        [id]
    );
    if (soum.length === 0) {
        const err = new Error('Soumission non trouvée.'); err.statusCode = 404; throw err;
    }

    const [{ rows: entete }, { rows: valeurs }, { rows: pieces }] = await Promise.all([
        query('SELECT * FROM entetes WHERE soumission_id = $1', [id]),
        query(
            `SELECT vs.*, cd.nom_champ, cd.type_champ, cd.section, cd.unite
             FROM valeurs_saisies vs
             JOIN champs_definitions cd ON cd.id = vs.champ_def_id
             WHERE vs.soumission_id = $1
             ORDER BY cd.section, cd.ordre`,
            [id]
        ),
        query('SELECT * FROM pieces_jointes WHERE soumission_id = $1', [id]),
    ]);

    return {
        ...soum[0],
        entete: entete[0] || null,
        valeurs,
        pieces_jointes: pieces,
    };
};

const create = async (data, utilisateurId, ip, appareil) => {
    return transaction(async (client) => {
        // Éviter les doublons hors-ligne
        if (data.id_local) {
            const { rows: existing } = await client.query(
                'SELECT id FROM soumissions WHERE id_local = $1', [data.id_local]
            );
            if (existing.length > 0) return { id: existing[0].id, alreadyExists: true };
        }

        // Vérifier les champs obligatoires si SOUMIS
        if (data.statut === 'SOUMIS') {
            const { rows: champsOblig } = await client.query(
                `SELECT id, nom_champ FROM champs_definitions
                 WHERE formulaire_type_id = $1 AND obligatoire = TRUE`,
                [data.formulaire_type_id]
            );

            for (const champ of champsOblig) {
                const val = (data.valeurs || []).find(v => v.champ_def_id === champ.id);
                const rempli = val && (
                    val.valeur_texte != null ||
                    val.valeur_nombre != null ||
                    val.valeur_date != null ||
                    val.valeur_booleen != null ||
                    val.valeur_json != null
                );
                if (!rempli) {
                    const err = new Error(`Champ obligatoire manquant : "${champ.nom_champ}"`);
                    err.statusCode = 400; throw err;
                }
            }
        }

        const { rows: soumRows } = await client.query(
            `INSERT INTO soumissions
     (formulaire_type_id, utilisateur_id, equipement_id, statut, source,
      id_local, cree_localement_le, synchronise_le)
     VALUES ($1, $2, $3, $4, $5::source_soumission, $6, $7, 
             CASE WHEN $5 = 'HORS_LIGNE' THEN NOW() ELSE NULL END)
     RETURNING id`,
            [
                data.formulaire_type_id,
                utilisateurId,
                data.equipement_id || null,
                data.statut || 'BROUILLON',
                data.source || 'EN_LIGNE',
                data.id_local || null,
                data.cree_localement_le || null,

            ]
        );
        const soumissionId = soumRows[0].id;

        if (data.entete) {
            const e = data.entete;
            await client.query(
                `INSERT INTO entetes
                 (soumission_id, emetteur_nom, emetteur_fonction, emetteur_date, emetteur_signature,
                  verificateur_nom, verificateur_fonction, verificateur_date, verificateur_signature,
                  approbateur_nom, approbateur_fonction, approbateur_date, approbateur_signature)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
                [
                    soumissionId,
                    e.emetteur_nom || null, e.emetteur_fonction || null, e.emetteur_date || null, e.emetteur_signature || null,
                    e.verificateur_nom || null, e.verificateur_fonction || null, e.verificateur_date || null, e.verificateur_signature || null,
                    e.approbateur_nom || null, e.approbateur_fonction || null, e.approbateur_date || null, e.approbateur_signature || null,
                ]
            );
        }

        for (const val of (data.valeurs || [])) {
            await client.query(
                `INSERT INTO valeurs_saisies
                 (soumission_id, champ_def_id, valeur_texte, valeur_nombre,
                  valeur_date, valeur_booleen, valeur_json, est_conforme)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
                [
                    soumissionId,
                    val.champ_def_id,
                    val.valeur_texte ?? null,
                    val.valeur_nombre ?? null,
                    val.valeur_date ?? null,
                    val.valeur_booleen ?? null,
                    val.valeur_json != null ? JSON.stringify(val.valeur_json) : null,
                    val.est_conforme ?? null,
                ]
            );
        }

        await logAudit({
            utilisateur_id: utilisateurId, table_cible: 'soumissions',
            enregistrement_id: soumissionId, action: 'INSERT',
            nouvelle_valeur: { formulaire_type_id: data.formulaire_type_id, statut: data.statut },
            adresse_ip: ip, appareil,
        });

        if (data.statut === 'SOUMIS' && data.equipement_id) {
            const { rows: ft } = await client.query(
                'SELECT code FROM formulaires_types WHERE id = $1', [data.formulaire_type_id]
            );
            if (ft[0]?.code === 'PS-ME-EN-MCP-A') {
                await alertesService.creerAlertePanneCritique(soumissionId, data.equipement_id, utilisateurId);
            }
        }

        return { id: soumissionId };
    });
};

const updateStatut = async (id, statut, utilisateurId, userRole, ip, appareil) => {
    const soum = await getById(id);

    // Vérification d'autorisation correcte : compare utilisateur_id (UUID)
    const isOwner = soum.utilisateur_id === utilisateurId;
    const isResponsable = ['ADMIN', 'RESP_MAINT', 'RESP_PROD'].includes(userRole);

    if (!isOwner && !isResponsable) {
        const err = new Error('Non autorisé à modifier cette soumission.'); err.statusCode = 403; throw err;
    }

    if (soum.statut === 'SOUMIS') {
        const err = new Error('Une soumission validée ne peut plus être modifiée.'); err.statusCode = 400; throw err;
    }

    await query(
        `UPDATE soumissions SET statut = $1, date_modification = NOW() WHERE id = $2`,
        [statut, id]
    );

    await logAudit({
        utilisateur_id: utilisateurId, table_cible: 'soumissions',
        enregistrement_id: id, action: 'UPDATE',
        ancienne_valeur: { statut: soum.statut }, nouvelle_valeur: { statut },
        adresse_ip: ip, appareil,
    });
};

const addPieceJointe = async (soumissionId, file) => {
    const { rows } = await query(
        `INSERT INTO pieces_jointes (soumission_id, nom_fichier, url_stockage, type_mime)
         VALUES ($1,$2,$3,$4) RETURNING *`,
        [soumissionId, file.originalname, `/uploads/${file.filename}`, file.mimetype]
    );
    return rows[0];
};

const deletePieceJointe = async (pjId) => {
    const { rows } = await query('SELECT url_stockage FROM pieces_jointes WHERE id = $1', [pjId]);
    if (rows.length === 0) {
        const err = new Error('Pièce jointe non trouvée.'); err.statusCode = 404; throw err;
    }

    const fs = require('fs');
    const path = require('path');
    const filePath = path.join(__dirname, '../../../', rows[0].url_stockage);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    await query('DELETE FROM pieces_jointes WHERE id = $1', [pjId]);
};

const sync = async (soumissions, utilisateurId, ip, appareil) => {
    const results = [];
    for (const soum of soumissions) {
        try {
            const res = await create(soum, utilisateurId, ip, appareil);
            results.push({ id_local: soum.id_local, status: res.alreadyExists ? 'duplicate' : 'ok', id: res.id });
        } catch (err) {
            results.push({ id_local: soum.id_local, status: 'error', message: err.message });
        }
    }
    return results;
};

module.exports = { getAll, getById, create, updateStatut, addPieceJointe, deletePieceJointe, sync };
