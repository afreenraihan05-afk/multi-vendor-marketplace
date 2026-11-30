// Paisa (integer) ko Rs me dikhao
export const money = (minor: number) =>
  "Rs " + (minor / 100).toLocaleString("en-PK", { maximumFractionDigits: 2 });