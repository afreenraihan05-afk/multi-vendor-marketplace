// Platform fee ka hisaab (sab integer minor units me, float kabhi nahi)
export function calcFee(subtotalMinor: number, percent: number) {
  return Math.round((subtotalMinor * percent) / 100);
}

// Har vendor ke subtotal par fee lagao, buyer ko subtotal + fee dena hai
export function calcOrderTotals(vendorSubtotals: number[], percent: number) {
  let totalMinor = 0;
  let feeMinor = 0;
  for (const subtotal of vendorSubtotals) {
    const fee = calcFee(subtotal, percent);
    totalMinor += subtotal + fee;
    feeMinor += fee;
  }
  return { totalMinor, feeMinor };
}