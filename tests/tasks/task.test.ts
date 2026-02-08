import { describe, expect, test } from "bun:test";
import { Task } from "../../src/tasks/task.ts";

class MathTask extends Task {
  execute(event: string, data: Record<string, unknown>): Record<string, unknown> {
    if (event === "add") {
      return { answer: (data.left as number) + (data.right as number) };
    }
    if (event === "subtract") {
      return { answer: (data.left as number) - (data.right as number) };
    }
    throw new Error(`Unknown event: ${event}`);
  }
}

describe("Task", () => {
  test("subclass executes add event correctly", () => {
    const task = new MathTask();
    const result = task.execute("add", { left: 2, right: 3 });
    expect(result).toEqual({ answer: 5 });
  });

  test("subclass executes subtract event correctly", () => {
    const task = new MathTask();
    const result = task.execute("subtract", { left: 10, right: 4 });
    expect(result).toEqual({ answer: 6 });
  });

  test("subclass throws on unknown event", () => {
    const task = new MathTask();
    expect(() => task.execute("multiply", { left: 2, right: 3 })).toThrow("Unknown event: multiply");
  });
});
