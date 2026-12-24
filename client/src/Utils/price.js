const higherThan = (value, limit) => (Number(value) > limit ? Number(value) : 0);

/**
 * The prices a customer sees. `sell` is what they pay. The MRP and the online price (what other websites
 * charge) are 0 when unknown or not higher, so a comparison never makes our price look worse.
 * The saving is against the online price, or against the MRP when there is no online price.
 */
export function priceInfo(product) {
  const sell = Number(product?.price) || 0;
  const online = higherThan(product?.onlinePrice, sell);
  const mrp = higherThan(product?.originalPrice, online || sell);
  const compare = online || mrp;
  const saving = compare ? compare - sell : 0;
  return { sell, mrp, online, saving, discount: compare ? Math.round((saving / compare) * 100) : 0 };
}
