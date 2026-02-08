import { describe, expect, test } from "bun:test";
import { Command } from "../../src/commands/command.ts";

describe("Command", () => {
  test("stores name from constructor", () => {
    const command = new Command("process");
    expect(command.name).toBe("process");
  });

  test("request is empty object by default", () => {
    const command = new Command("test");
    expect(command.request).toEqual({});
  });

  test("make_request sets the request data", () => {
    const command = new Command("test");
    command.make_request({ left: 1, right: 2 });
    expect(command.request).toEqual({ left: 1, right: 2 });
  });

  test("make_request overwrites previous request", () => {
    const command = new Command("test");
    command.make_request({ a: 1 });
    command.make_request({ b: 2 });
    expect(command.request).toEqual({ b: 2 });
  });
});
