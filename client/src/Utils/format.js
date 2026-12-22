// One shared formatter instead of creating a new Intl formatter on every render
const inrFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** 24999 -> "₹24,999" */
export const formatINR = (value) => `₹${inrFormatter.format(Number(value) || 0)}`;
