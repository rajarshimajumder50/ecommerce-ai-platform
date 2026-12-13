const { processStudioImage } = require('../services/imageStudioService');

exports.createStudioImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'Please upload a valid product image (JPG, PNG, or WEBP).' });
    }

    const studioResult = await processStudioImage(req.file.path, req.file.originalname);

    res.json({
      success: true,
      data: {
        originalUrl: studioResult.originalUrl,
        processedUrl: studioResult.outputUrl,
        filename: studioResult.outputFilename,
        dimensions: studioResult.dimensions
      }
    });
  } catch (error) {
    next(error);
  }
};