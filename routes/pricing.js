const express = require('express');
const router = express.Router();
const pricingController = require('../controllers/pricingController');

router.post('/analyze', pricingController.getSmartPricing);

module.exports = router;
