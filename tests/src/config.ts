export const Environments = ['test'] as const;
export type Environment = typeof Environments[number];