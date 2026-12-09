// TEMPORARY: replace with the functions from src/business-rules/br-14-yield-wastage
// when an admin adds them, then delete this file.

export function tempYieldPercent(inputM3: number, outputM3: number): number {
  if (inputM3 <= 0) return 0;
  return (outputM3 / inputM3) * 100;
}

export function tempWastagePercent(inputM3: number, outputM3: number): number {
  if (inputM3 <= 0) return 0;
  return ((inputM3 - outputM3) / inputM3) * 100;
}