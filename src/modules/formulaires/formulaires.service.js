const { query } = require('../../config/db');

const getAll = async ({ module: mod, frequence, actif = true }) => {
    let where = 'WHERE actif = $1';
    const params = [actif === 'false' ? false : Boolean(actif)];

    if (mod) { params.push(mod.toUpperCase()); where += ` AND module = $${params.length}`; }
    if (frequence) { params.push(frequence.toUpperCase()); where += ` AND frequence = $${params.length}`; }

    const { rows } = await query(
        `SELECT * FROM formulaires_types ${where} ORDER BY module, frequence, titre`,
        params
    );
    return rows;
};

const getById = async (id) => {
    const { rows } = await query('SELECT * FROM formulaires_types WHERE id = $1', [id]);
    if (rows.length === 0) {
        const err = new Error('Formulaire non trouvé.'); err.statusCode = 404; throw err;
    }
    return rows[0];
};

const getChamps = async (formulaireId) => {
    await getById(formulaireId);
    const { rows } = await query(
        `SELECT cd.*, cs.nom_champ AS champ_source_nom
         FROM champs_definitions cd
         LEFT JOIN champs_definitions cs ON cs.id = cd.champ_source_id
         WHERE cd.formulaire_type_id = $1
         ORDER BY cd.section, cd.ordre`,
        [formulaireId]
    );
    return rows;
};

const getChampsBySection = async (formulaireId) => {
    const champs = await getChamps(formulaireId);
    const sections = {};
    for (const champ of champs) {
        const s = champ.section || 'Général';
        if (!sections[s]) sections[s] = [];
        sections[s].push(champ);
    }
    return sections;
};

const addChamp = async (formulaireId, data) => {
    await getById(formulaireId);
    const { rows } = await query(
        `INSERT INTO champs_definitions
         (formulaire_type_id, nom_champ, type_champ, section, obligatoire,
          ordre, unite, options_liste, formule, champ_source_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING *`,
        [
            formulaireId, data.nom_champ, data.type_champ,
            data.section || null, data.obligatoire || false,
            data.ordre || 0, data.unite || null,
            data.options_liste ? data.options_liste : null,  // JSONB: pas besoin de stringify
            data.formule || null, data.champ_source_id || null,
        ]
    );
    return rows[0];
};

const updateChamp = async (champId, data) => {
    const updates = [];
    const params = [];
    const fields = ['nom_champ', 'type_champ', 'section', 'obligatoire', 'ordre', 'unite', 'options_liste', 'formule'];

    for (const field of fields) {
        if (data[field] !== undefined) {
            // JSONB : pg driver sérialise automatiquement les objets/tableaux
            params.push(data[field]);
            updates.push(`${field} = $${params.length}`);
        }
    }
    if (updates.length === 0) {
        const err = new Error('Aucun champ à mettre à jour.'); err.statusCode = 400; throw err;
    }

    params.push(champId);
    const { rows } = await query(
        `UPDATE champs_definitions SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
    );
    if (rows.length === 0) {
        const err = new Error('Champ non trouvé.'); err.statusCode = 404; throw err;
    }
    return rows[0];
};

const deleteChamp = async (champId) => {
    const { rowCount } = await query('DELETE FROM champs_definitions WHERE id = $1', [champId]);
    if (rowCount === 0) {
        const err = new Error('Champ non trouvé.'); err.statusCode = 404; throw err;
    }
};

module.exports = { getAll, getById, getChamps, getChampsBySection, addChamp, updateChamp, deleteChamp };
