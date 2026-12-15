/**
 * A runner executes one workspace's method with the participant's expressions plugged into its editable
 * slots, for one test input. Runners are deterministic and pure, so the browser (Run tests) and the server
 * (grading) get identical results.
 */
export type Outcome = { ok: true; value: string; detail?: string } | { ok: false; error: string; kind: "syntax" | "runtime" };

export type Runner = {
  /** Runs the method with the participant's slot expressions for one input; `value` is the observable outcome. */
  run(slots: Record<string, string>, input: Record<string, unknown>): Outcome;
  /** The outcome the specification requires for an input (used to check participants' expected results). */
  reference(input: Record<string, unknown>): string;
  /** Describes an input in one line, for test tables. */
  describe(input: Record<string, unknown>): string;
};
