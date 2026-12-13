const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

/**
 * Processes an uploaded product photo into a 1:1 studio e-commerce image:
 * 1. Removes original background via PhotoRoom API (real segmentation AI that preserves 100% of product pixels without hallucinating/distorting logos or shapes).
 * 2. Composites the intact cutout onto a pure white (#FFFFFF) 1024x1024 1:1 studio canvas.
 * 3. Generates a realistic soft studio contact/drop shadow beneath the product using Sharp.
 */
async function processStudioImage(inputFilePath, originalFilename) {
  const apiKey = process.env.PHOTOROOM_API_KEY;
  if (!apiKey || apiKey === 'your_photoroom_api_key_here') {
    throw new Error('PHOTOROOM_API_KEY is missing or not configured in .env file. Please add your PhotoRoom API key to use AI Product Image Studio.');
  }

  const imageBuffer = fs.readFileSync(inputFilePath);
  const formData = new FormData();
  const blob = new Blob([imageBuffer], { type: 'image/png' });
  formData.append('image_file', blob, originalFilename || 'product.png');
  formData.append('format', 'png');
  formData.append('channels', 'rgba');
  formData.append('size', 'full');

  const response = await fetch('https://sdk.photoroom.com/v1/segment', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey
    },
    body: formData
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`PhotoRoom API Error (${response.status}): ${errText}`);
  }

  const cutoutArrayBuffer = await response.arrayBuffer();
  const cutoutBuffer = Buffer.from(cutoutArrayBuffer);

  // Create 1024x1024 (1:1 square) pure white studio canvas with soft studio shadow
  const CANVAS_SIZE = 1024;
  const MAX_PRODUCT_SIZE = 780; // Leaves clean e-commerce padding around the product

  // Trim transparent edges around the cutout so product is centered accurately
  const trimmedCutout = await sharp(cutoutBuffer)
    .trim()
    .resize({
      width: MAX_PRODUCT_SIZE,
      height: MAX_PRODUCT_SIZE,
      fit: 'inside',
      withoutEnlargement: false
    })
    .toBuffer();

  const meta = await sharp(trimmedCutout).metadata();
  const prodW = meta.width;
  const prodH = meta.height;

  const left = Math.round((CANVAS_SIZE - prodW) / 2);
  const top = Math.round((CANVAS_SIZE - prodH) / 2) - 18; // Slight upward offset for realistic ground shadow

  // Generate soft realistic ambient/drop shadow from product alpha channel
  const shadowLayer = await sharp(trimmedCutout)
    .ensureAlpha()
    .extractChannel('alpha')
    .toColourspace('b-w')
    .linear(0.22, 0) // Subtle 22% opacity shadow
    .blur(26)
    .toBuffer();

  const shadowRgba = await sharp({
    create: {
      width: prodW,
      height: prodH,
      channels: 3,
      background: { r: 15, g: 20, b: 35 }
    }
  })
    .joinChannel(shadowLayer)
    .png()
    .toBuffer();

  // Soft studio ground elliptical shadow directly under product base
  const ellipseWidth = Math.round(prodW * 0.72);
  const ellipseHeight = Math.max(28, Math.round(prodH * 0.08));
  const groundShadowSvg = Buffer.from(
    `<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}">
      <defs>
        <radialGradient id="gshadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="rgba(15,23,42,0.22)"/>
          <stop offset="65%" stop-color="rgba(15,23,42,0.08)"/>
          <stop offset="100%" stop-color="rgba(15,23,42,0)"/>
        </radialGradient>
      </defs>
      <ellipse cx="${CANVAS_SIZE / 2}" cy="${top + prodH - 6}" rx="${ellipseWidth / 2}" ry="${ellipseHeight / 2}" fill="url(#gshadow)"/>
    </svg>`
  );

  // Subtle studio radial lighting gradient on pure white background (#FFFFFF center to #F9FAFC edges)
  const studioBgSvg = Buffer.from(
    `<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}">
      <defs>
        <radialGradient id="studiolight" cx="50%" cy="42%" r="65%">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="80%" stop-color="#FFFFFF"/>
          <stop offset="100%" stop-color="#F8FAFC"/>
        </radialGradient>
      </defs>
      <rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="url(#studiolight)"/>
    </svg>`
  );

  const outputFilename = `studio_${Date.now()}.png`;
  const outputPath = path.join(__dirname, '..', 'uploads', outputFilename);

  await sharp(studioBgSvg)
    .composite([
      { input: groundShadowSvg, top: 0, left: 0 },
      { input: shadowRgba, top: Math.max(0, top + 14), left: Math.max(0, left) },
      { input: trimmedCutout, top: Math.max(0, top), left: Math.max(0, left) }
    ])
    .png({ quality: 95 })
    .toFile(outputPath);

  return {
    outputFilename,
    outputUrl: `/uploads/${outputFilename}`,
    dimensions: `${CANVAS_SIZE}x${CANVAS_SIZE} (1:1 Square)`
  };
}

module.exports = { processStudioImage };
