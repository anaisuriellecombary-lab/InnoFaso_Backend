const service = require('./dashboard.service');

// GET /api/v1/dashboard
const getKPIsPrincipaux = async (req, res, next) => {
    try {
        const data = await service.getKPIsPrincipaux();
        res.json(data);
    } catch (err) {
        next(err);
    }
};

// GET /api/v1/dashboard/maintenance
const getKPIsMaintenance = async (req, res, next) => {
    try {
        const data = await service.getKPIsMaintenance(req.query);
        res.json(data);
    } catch (err) {
        next(err);
    }
};

// GET /api/v1/dashboard/production
const getKPIsProduction = async (req, res, next) => {
    try {
        const data = await service.getKPIsProduction(req.query);
        res.json(data);
    } catch (err) {
        next(err);
    }
};

// GET /api/v1/dashboard/adoption
const getTauxAdoption = async (req, res, next) => {
    try {
        const data = await service.getTauxAdoption();
        res.json(data);
    } catch (err) {
        next(err);
    }
};

// GET /api/v1/dashboard/operateurs
const getActiviteOperateurs = async (req, res, next) => {
    try {
        const data = await service.getActiviteOperateurs(req.query);
        res.json(data);
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getKPIsPrincipaux,
    getKPIsMaintenance,
    getKPIsProduction,
    getTauxAdoption,
    getActiviteOperateurs,
};