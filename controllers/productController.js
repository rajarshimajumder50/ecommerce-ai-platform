const { generateProductCopyWithAI, analyzeProductIntelligence } = require('../services/geminiService');
const fs = require('fs');

exports.generateDescription = async (req, res, next) => {
  try {
    const { productName, category, features, targetAudience, tone } = req.body;

    if (!productName || !productName.trim()) {
      return res.status(400).json({ success: false, error: 'Product name is required.' });
    }

    const result = await generateProductCopyWithAI({
      productName: productName.trim(),
      category: category || 'General E-Commerce',
      features: features || 'High quality, durable, value for money',
      targetAudience: targetAudience || 'Online shoppers in India',
      tone: tone || 'Professional & Persuasive'
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

exports.getProductIntelligence = async (req, res, next) => {
  try {
    const { productName, notes } = req.body;
    const file = req.file;

    if (!file && (!productName || !productName.trim())) {
      return res.status(400).json({
        success: false,
        error: 'Please upload a product image or enter a product name/description.'
      });
    }

    const result = await analyzeProductIntelligence(
      { productName, notes },
      file ? file.path : null,
      file ? file.mimetype : null
    );

    // Clean up temporary uploaded analysis file
    if (file && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(error);
  }
};
