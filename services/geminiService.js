const { GoogleGenAI } = require('@google/genai');
const fs = require('fs');

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new Error('GEMINI_API_KEY is missing or not configured in .env file.');
  }
  return new GoogleGenAI({ apiKey });
}

function cleanJsonResponse(text) {
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json/, '').replace(/```$/, '').trim();
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```/, '').replace(/```$/, '').trim();
  }
  return JSON.parse(cleaned);
}

async function analyzePricingWithAI(data) {
  const ai = getClient();
  const prompt = `
You are an expert Indian E-Commerce Pricing Strategist. Analyze the following product cost breakdown and market inputs, and return ONLY a valid JSON object (no markdown formatting, no extra text).

Product Inputs:
- Product Name / Category: ${data.productName || 'General E-Commerce Product'}
- Marketplace Platform: ${data.platform || 'Custom / Direct'}
- Raw Cost per Unit: ₹${data.raw}
- Packaging Cost: ₹${data.packaging}
- Shipping Cost: ₹${data.shipping}
- Return Rate: ${data.returns}%
- GST Rate: ${data.gst}%
- Commission Rate: ${data.commission}%
- Seller Target Profit Margin: ${data.profitMargin}%
- Calculated Base Selling Price: ₹${data.calculatedSellingPrice}
- Calculated Total Cost per Unit: ₹${data.totalCost}
- Calculated Net Profit per Order: ₹${data.netProfit}
- Competitor Price (User Provided): ${data.competitorPrice ? '₹' + data.competitorPrice : 'Not provided (estimate typical Indian marketplace range)'}

Return JSON with this exact schema:
{
  "recommendedPrice": number,
  "psychologicalPrice": number,
  "estimatedProfitPerUnit": number,
  "estimatedMarginPercent": number,
  "competitorComparison": "string explaining how recommended price compares with competitor price or typical Indian market rates",
  "reasoning": "string clearly explaining why this price is recommended based on GST, commissions, return rate, and margin",
  "actionableSuggestions": [
    "string suggestion 1",
    "string suggestion 2",
    "string suggestion 3"
  ],
  "riskLevel": "Low | Medium | High"
}
`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
  });

  return cleanJsonResponse(response.text);
}

async function generateProductCopyWithAI(data) {
  const ai = getClient();
  const prompt = `
You are an expert E-Commerce Copywriter & SEO Specialist for Indian marketplaces (Amazon India, Flipkart, Meesho, Myntra).
Generate high-converting product listing content based on the details below. Return ONLY valid JSON (no markdown code blocks).

Product Details:
- Product Name: ${data.productName}
- Category: ${data.category || 'General'}
- Key Features / Materials: ${data.features}
- Target Audience: ${data.targetAudience || 'Indian online shoppers'}
- Tone: ${data.tone || 'Professional & Persuasive'}

Return JSON with this exact schema:
{
  "titles": [
    "SEO Optimized Marketplace Title 1 (Amazon/Flipkart style)",
    "Catchy Brand-Focused Title 2",
    "Short Mobile-Friendly Title 3"
  ],
  "shortDescription": "A crisp 2-3 sentence summary highlighting core value and key benefit.",
  "detailedDescription": "A well-structured, persuasive multi-paragraph product description with bullet points (using •) covering features, benefits, usage, and quality assurance.",
  "seoKeywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5", "keyword6", "keyword7", "keyword8"],
  "marketingHook": "An attractive social media / ad caption with a strong call-to-action."
}
`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
  });

  return cleanJsonResponse(response.text);
}

async function analyzeProductIntelligence(data, imagePath = null, mimeType = null) {
  const ai = getClient();
  const contents = [];

  if (imagePath && fs.existsSync(imagePath)) {
    const imgBuffer = fs.readFileSync(imagePath);
    contents.push({
      inlineData: {
        data: imgBuffer.toString('base64'),
        mimeType: mimeType || 'image/jpeg'
      }
    });
  }

  const prompt = `
You are an AI E-Commerce Merchandising & Product Intelligence Analyst.
Analyze the provided product image (if attached) and/or text details.
IMPORTANT: Clearly separate verified facts visible/stated from AI-generated market estimates.
Return ONLY a valid JSON object (no markdown formatting).

Provided Text Details:
- Product Name: ${data.productName || 'Not specified'}
- Notes / Specs: ${data.notes || 'None'}

Return JSON with this exact schema:
{
  "verifiedCharacteristics": [
    "Verified visual or stated attribute 1",
    "Verified visual or stated attribute 2",
    "Verified visual or stated attribute 3"
  ],
  "aiEstimates": {
    "suggestedCategory": "Primary Category > Sub-Category",
    "estimatedPriceRangeINR": "₹XXX - ₹YYY (AI Market Estimate)",
    "targetCustomers": ["Segment 1", "Segment 2", "Segment 3"],
    "seasonalDemand": "Evergreen | Festive | Summer | Winter"
  },
  "recommendedTags": ["tag1", "tag2", "tag3", "tag4", "tag5", "tag6"],
  "listingSuggestions": [
    "Actionable improvement tip 1 for marketplace listing",
    "Actionable improvement tip 2 for photography/title",
    "Actionable improvement tip 3 for conversion optimization"
  ]
}
`;

  contents.push(prompt);

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: contents,
  });

  return cleanJsonResponse(response.text);
}

module.exports = {
  analyzePricingWithAI,
  generateProductCopyWithAI,
  analyzeProductIntelligence
};