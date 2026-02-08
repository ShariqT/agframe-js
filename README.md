# agframe-js

A TypeScript pipeline orchestration framework for structuring application logic as sequential, rollback-capable steps. Built with [Bun](https://bun.sh).

## Overview

agframe-js organizes application logic into **pipelines**. Each pipeline is a `Container` that executes a sequence of `Action` steps in order, passing accumulated results between them. If any step fails, all previously executed steps are rolled back automatically.

The framework has five core components:

| Component | Role |
|-----------|------|
| **Container** | Orchestrates a pipeline of Actions |
| **Action** | A single step in the pipeline |
| **Command** | Carries input data into the pipeline |
| **Task** | Performs actual work (API calls, file I/O, etc.) |
| **AgframeError** | Structured error wrapper |

## Installation

```bash
bun install
```

## Quick Start

```typescript
import { Action, Command, Container, Task } from "agframe-js";
import type { Context, RequestData, ActionResult } from "agframe-js";

// 1. Define a Task that does the actual work
class MathTask extends Task {
  execute(event: string, data: Record<string, unknown>): Record<string, unknown> {
    if (event === "add") {
      return { answer: (data.left as number) + (data.right as number) };
    }
    throw new Error(`Unknown event: ${event}`);
  }
}

// 2. Define an Action that uses the Task
class AddNumbers extends Action {
  private task = new MathTask();

  do(context: Context, request: RequestData): ActionResult {
    const result = this.task.execute("add", {
      left: request.left,
      right: request.right,
    });
    return { sum: result.answer };
  }
}

// 3. Build and execute the pipeline
const container = new Container([new AddNumbers("add")], "math-pipeline");
const command = new Command("calculate");
command.make_request({ left: 3, right: 7 });

const result = container.input(command);
// result: { sum: 10 }
```

## Core Components

### Container

The main pipeline orchestrator. Takes an array of `Action` steps and executes them in sequence.

```typescript
const container = new Container(steps: Action[], name: string);
const result = container.input(command: Command); // returns Context | ErrorData
```

- Each step receives the accumulated results from all previous steps (`context`) and the original request data.
- Return values from each step are merged into a shared context object.
- If multiple steps return the same key, values are automatically merged into an array.
- On failure, all executed steps (up to and including the failed step) are rolled back.

### Action

Abstract base class for pipeline steps. Subclass it to define your step logic.

```typescript
class MyAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    // Perform work, return key-value results
    return { result: "value" };
  }

  rollback(): void {
    // Optional: undo side effects on failure
  }
}
```

- `do(context, request)` -- executes the step's logic. `context` contains accumulated results from prior steps; `request` is the original input data.
- `rollback()` -- called if a later step fails. Override to undo side effects. Default is a no-op.

### Command

Wraps input data for the pipeline.

```typescript
const command = new Command("name");
command.make_request({ key: "value" });
```

### Task

Abstract base class for units of work used by Actions. Dispatches on an event string.

```typescript
class MyTask extends Task {
  execute(event: string, data: Record<string, unknown>): Record<string, unknown> {
    if (event === "fetch") {
      // perform work
      return { data: "response" };
    }
    throw new Error(`Unknown event: ${event}`);
  }
}
```

### AgframeError

Structured error wrapper returned when a pipeline step fails.

```typescript
const error = new AgframeError("Step 0 failed", "connection timeout");
error.toDict();
// { failure: "Step 0 failed", failure_reason: "connection timeout" }
```

If rollback itself fails, the error includes `failed_rollback`:

```typescript
{ failure: "Step 0 failed", failure_reason: "connection timeout", failed_rollback: "cleanup failed" }
```

## Error Handling and Rollback

When any step throws an exception, the Container:

1. Captures which step failed and the error message.
2. Calls `rollback()` on every step from index 0 through the failed step (inclusive).
3. Returns an `ErrorData` object with `failure`, `failure_reason`, and optionally `failed_rollback` if rollback itself threw.

## Result Accumulation

Each step's return value is merged into a shared context dictionary:

- **New key**: stored directly.
- **Existing key**: the value is converted to an array containing both the old and new values.
- **Already an array**: the new value is appended.

```typescript
// Step 1 returns { number: 1 }
// Step 2 returns { number: 2 }
// Step 3 returns { number: 3 }
// Final result: { number: [1, 2, 3] }
```

## Project Structure

```
agframe-js/
├── index.ts                        # Barrel exports
├── src/
│   ├── types.ts                    # Shared type definitions
│   ├── actions/
│   │   └── action.ts               # Abstract Action base class
│   ├── commands/
│   │   └── command.ts              # Command class
│   ├── tasks/
│   │   └── task.ts                 # Abstract Task base class
│   ├── errors/
│   │   └── error.ts                # AgframeError class
│   └── usecases/
│       └── container.ts            # Container orchestrator
└── tests/
    ├── actions/
    │   └── action.test.ts
    ├── commands/
    │   └── command.test.ts
    ├── tasks/
    │   └── task.test.ts
    ├── errors/
    │   └── error.test.ts
    └── usecases/
        └── container.test.ts
```

## Types

| Type | Definition |
|------|------------|
| `RequestData` | `Record<string, unknown>` |
| `Context` | `Record<string, unknown \| unknown[]>` |
| `ActionResult` | `Record<string, unknown>` |
| `ErrorData` | `{ failure: string; failure_reason: string; failed_rollback?: string }` |

## Testing

Tests use Bun's built-in test runner:

```bash
bun test
```
