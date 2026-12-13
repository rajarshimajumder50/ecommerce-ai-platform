const fs = require('fs');
const sharp = require('sharp');

async function processStudioImage(inputFilePath, originalFilename) {
  const apiKey = process.env.PHOTOROOM_API_KEY;
  if (!apiKey || apiKey === 'your_photoroom_api_key_here') {
    throw new Error('PHOTOROOM_API_KEY is missing or not configured in Environment Variables.');
  }

  const imageBuffer = fs.readFileSync(inputFilePath);
  const originalBase64 = `data:image/png;base64,${imageBuffer.toString('base64')}`;

  const formData = new FormData();
  const blob = new Blob([imageBuffer], { type: 'image/png' });
  formData.append('image_file', blob, originalFilename || 'product.png');
  formData.append('format', 'png');
  formData.append('channels', 'rgba');
  formData.append('size', 'full');

  const response = await fetch('https://sdk.photoroom.com/v1/segment', {
    method: 'POST',
    headers: { 'x-api-key': apiKey },
    body: formData
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`PhotoRoom API Error (${response.status}): ${errText}`);
  }

  const cutoutArrayBuffer = await response.arrayBuffer();
  const cutoutBuffer = Buffer.from(cutoutArrayBuffer);

  const CANVAS_SIZE = 1024;
  const MAX_PRODUCT_SIZE = 780;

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
  const top = Math.round((CANVAS_SIZE - prodH) / 2) - 18;

  const shadowLayer = await sharp(trimmedCutout)
    .ensureAlpha()
    .extractChannel('alpha')
    .toColourspace('b-w')
    .linear(0.22, 0)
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

  const finalBuffer = await sharp(studioBgSvg)
    .composite([
      { input: groundShadowSvg, top: 0, left: 0 },
      { input: shadowRgba, top: Math.max(0, top + 14), left: Math.max(0, left) },
      { input: trimmedCutout, top: Math.max(0, top), left: Math.max(0, left) }
    ])
    .png({ quality: 92 })
    .toBuffer();

  // Clean up temporary file
  if (fs.existsSync(inputFilePath)) {
    fs.unlinkSync(inputFilePath);
  }

  const outputFilename = `studio_${Date.now()}.png`;
  const processedBase64 = `data:image/png;base64,${finalBuffer.toString('base64')}`;

  return {
    originalUrl: originalBase64,
    outputFilename,
    outputUrl: processedBase64,
    dimensions: `${CANVAS_SIZE}x${CANVAS_SIZE} (1:1 Square)`
  };
}

module.exports = { processStudioImage };