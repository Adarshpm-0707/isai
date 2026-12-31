import React from 'react';
import ProductValuationTable from '../reports/ProductValuationTable';

export default function TopPerformingSareesTable({ topSarees = [] }) {
  return (
    <ProductValuationTable
      title="Product Price, Discount & Profit Report"
      subtitle="Compares Discount / Selling Price vs Cost Price × Unit Quantity (shipping excluded)."
      emptyText="No individual saree sales recorded in this timeframe yet."
      rows={topSarees}
    />
  );
}
