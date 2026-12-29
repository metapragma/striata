import { fc } from "@fast-check/vitest";

// How many random cases each property gets:
//   pnpm test                    100 cases
//   CI=true pnpm test            1000 cases
//   FC_NUM_RUNS=5000 pnpm test   as many as you say (a test stops after 60 seconds)
// To repeat a failure, use the seed from the report:
//   FC_SEED=123456 pnpm test
const { CI, FC_NUM_RUNS, FC_SEED } = process.env;

fc.configureGlobal({
  numRuns: FC_NUM_RUNS ? Number(FC_NUM_RUNS) : CI ? 1000 : 100,
  ...(FC_SEED ? { seed: Number(FC_SEED) } : {}),
});
