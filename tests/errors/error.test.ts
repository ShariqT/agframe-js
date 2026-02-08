import { describe, expect, test } from "bun:test";
import { AgframeError } from "../../src/errors/error.ts";

describe("AgframeError", () => {
  test("toDict returns failure and failure_reason", () => {
    const error = new AgframeError("step failed", "something broke");
    expect(error.toDict()).toEqual({
      failure: "step failed",
      failure_reason: "something broke",
    });
  });

  test("toDict includes failed_rollback when provided", () => {
    const error = new AgframeError("step failed", "something broke", "rollback broke too");
    expect(error.toDict()).toEqual({
      failure: "step failed",
      failure_reason: "something broke",
      failed_rollback: "rollback broke too",
    });
  });

  test("toDict omits failed_rollback when not provided", () => {
    const error = new AgframeError("step failed", "reason");
    const dict = error.toDict();
    expect("failed_rollback" in dict).toBe(false);
  });

  test("stores properties as readonly fields", () => {
    const error = new AgframeError("f", "r", "rb");
    expect(error.failure).toBe("f");
    expect(error.failure_reason).toBe("r");
    expect(error.failed_rollback).toBe("rb");
  });
});
