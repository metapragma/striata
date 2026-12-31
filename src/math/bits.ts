/**
 * A set as one number, for a parameter that a person sets with clicks: each thing counts another power
 * of 2, its bit. True: the thing with this bit is in the set.
 */
export const hasBit = (set: number, bit: number): boolean => Math.floor(set / bit) % 2 === 1;
