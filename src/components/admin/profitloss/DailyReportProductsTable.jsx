import React from 'react';
import ProductValuationTable from '../reports/ProductValuationTable';

export default function DailyReportProductsTable({ report }) {
  const { dateLabel, productItems = [], hasEstimatedCost = false } = report;

  return (
    <ProductValuationTable
      title={`Products Sold on ${dateLabel}`}
      subtitle="Compares Discount / Selling Price vs Cost Price × Unit Quantity (shipping excluded)."
      emptyText={`No product sales recorded on ${dateLabel}.`}
      rows={productItems}
      footerNote={
        hasEstimatedCost
          ? '* Items without a saved cost price in Inventory fall back to 52% of the product selling rate. Shipping charges are excluded.'
          : ''
      }
    />
  );
}
