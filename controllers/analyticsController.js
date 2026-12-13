exports.getDemoAnalytics = (req, res) => {
  // Clearly labeled sample/demo dataset for initial dashboard visualization
  res.json({
    success: true,
    isDemoData: true,
    label: 'Sample Demo Dataset (Add your calculated products to see live metrics)',
    products: [
      { id: 1, name: 'Wireless Earbuds Pro', category: 'Electronics', sellingPrice: 1499, totalCost: 980, unitsSold: 145 },
      { id: 2, name: 'Cotton Oversized T-Shirt', category: 'Fashion', sellingPrice: 699, totalCost: 410, unitsSold: 230 },
      { id: 3, name: 'Stainless Steel Flask 1L', category: 'Home & Kitchen', sellingPrice: 549, totalCost: 340, unitsSold: 190 },
      { id: 4, name: 'Organic Vitamin C Serum', category: 'Beauty', sellingPrice: 499, totalCost: 245, unitsSold: 175 },
      { id: 5, name: 'Ergonomic Laptop Stand', category: 'Accessories', sellingPrice: 899, totalCost: 560, unitsSold: 110 }
    ]
  });
};
