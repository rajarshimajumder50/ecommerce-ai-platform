const { analyzePricingWithAI } = require('../services/geminiService');

exports.getSmartPricing = async (req, res, next) => {
  try {
    const {
      productName,
      platform,
      raw,
      packaging,
      shipping,
      returns,
      gst,
      profitMargin,
      commission,
      competitorPrice,
      calculatedSellingPrice,
      totalCost,
      netProfit
    } = req.body;

    if (raw === undefined || isNaN(Number(raw))) {
      return res.status(400).json({ success: false, error: 'Valid raw cost per unit is required.' });
    }

    const aiAnalysis = await analyzePricingWithAI({
      productName,
      platform,
      raw: Number(raw) || 0,
      packaging: Number(packaging) || 0,
      shipping: Number(shipping) || 0,
      returns: Number(returns) || 0,
      gst: Number(gst) || 0,
      profitMargin: Number(profitMargin) || 0,
      commission: Number(commission) || 0,
      competitorPrice: competitorPrice ? Number(competitorPrice) : null,
      calculatedSellingPrice: Number(calculatedSellingPrice) || 0,
      totalCost: Number(totalCost) || 0,
      netProfit: Number(netProfit) || 0
    });

    res.json({
      success: true,
      data: aiAnalysis
    });
  } catch (error) {
    next(error);
  }
};
