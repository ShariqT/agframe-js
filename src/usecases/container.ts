import type { Action } from "../actions/action.ts";
import type { Command } from "../commands/command.ts";
import type { Context, ErrorData } from "../types.ts";
import { AgframeError } from "../errors/error.ts";

export class Container {
  public readonly steps: Action[];
  public readonly name: string;

  constructor(steps: Action[], name: string) {
    this.steps = steps;
    this.name = name;
  }

  input(command: Command): Context | ErrorData {
    const returned_value: Context = {};

    for (let i = 0; i < this.steps.length; i++) {
      const step = this.steps[i];
      let result;
      try {
        result = step.do(returned_value, command.request);
      } catch (e) {
        const failure_reason = e instanceof Error ? e.message : String(e);
        let failed_rollback: string | undefined;

        try {
          for (let j = 0; j <= i; j++) {
            this.steps[j].rollback();
          }
        } catch (rollbackError) {
          failed_rollback =
            rollbackError instanceof Error
              ? rollbackError.message
              : String(rollbackError);
        }

        const error = new AgframeError(
          `Step ${i} failed`,
          failure_reason,
          failed_rollback,
        );
        return error.toDict();
      }

      for (const [key, value] of Object.entries(result)) {
        if (key in returned_value) {
          const existing = returned_value[key];
          if (Array.isArray(existing)) {
            existing.push(value);
          } else {
            returned_value[key] = [existing, value];
          }
        } else {
          returned_value[key] = value;
        }
      }
    }

    return returned_value;
  }
}
