# Usage

## Project Structure

Projects that consume agframe-js must have the following folders in the root of the project:

```
your-project/
├── usecases/       # Container pipelines
├── actions/        # Action subclasses
├── commands/       # Command subclasses
└── tasks/          # Task subclasses
```

- **Task** subclasses go in the `tasks/` folder.
- **Action** subclasses go in the `actions/` folder.
- **Command** subclasses go in the `commands/` folder.
- **Container** pipelines (use cases) go in the `usecases/` folder.

## Creating a Task

A Task performs the actual unit of work. Subclass `Task` and implement the `execute` method. Use the `event` string to dispatch between different operations.

```typescript
// tasks/math-task.ts
import { Task } from "agframe-js";

export class MathTask extends Task {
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
```

A single Task can handle multiple events:

```typescript
const task = new MathTask();
task.execute("add", { left: 2, right: 3 });      // { answer: 5 }
task.execute("subtract", { left: 10, right: 4 }); // { answer: 6 }
```

## Creating an Action

An Action is a single step in a pipeline. Subclass `Action` and implement the `do` method. Actions use Tasks to perform their work and return key-value results.

```typescript
// actions/add-action.ts
import { Action } from "agframe-js";
import type { Context, RequestData, ActionResult } from "agframe-js";
import { MathTask } from "../tasks/math-task.ts";

export class AddAction extends Action {
  private task = new MathTask();

  do(context: Context, request: RequestData): ActionResult {
    const left = request.left as number;
    const right = request.right as number;
    const result = this.task.execute("add", { left, right });
    return { number: result.answer };
  }
}
```

### Rollback

Override `rollback()` to undo side effects when a later step in the pipeline fails. The default implementation is a no-op.

```typescript
// actions/tracking-action.ts
import { Action } from "agframe-js";
import type { Context, RequestData, ActionResult } from "agframe-js";

export class TrackingAction extends Action {
  public executed = false;
  public rolledBack = false;

  do(context: Context, request: RequestData): ActionResult {
    this.executed = true;
    return { tracked: true };
  }

  rollback(): void {
    this.rolledBack = true;
  }
}
```

## Creating a Command

A Command carries input data into the pipeline. Create one, then call `make_request` to set the payload.

```typescript
// commands/calculate-command.ts
import { Command } from "agframe-js";

export class CalculateCommand extends Command {
  constructor() {
    super("calculate");
  }
}
```

Setting request data:

```typescript
const command = new CalculateCommand();
command.make_request({ left: 1, right: 2 });
// command.request is now { left: 1, right: 2 }
```

Calling `make_request` again overwrites the previous data:

```typescript
command.make_request({ left: 5, right: 10 });
// command.request is now { left: 5, right: 10 }
```

## Creating a Container (Use Case)

A Container defines a pipeline by combining Actions into an ordered sequence. Pass the Actions and a name to the constructor, then call `input` with a Command to execute the pipeline.

### Single step

```typescript
// usecases/add-numbers.ts
import { Container } from "agframe-js";
import { AddAction } from "../actions/add-action.ts";

export const addNumbers = new Container([new AddAction("add")], "add-numbers");
```

```typescript
import { Command } from "agframe-js";
import { addNumbers } from "./usecases/add-numbers.ts";

const command = new Command("calculate");
command.make_request({ left: 1, right: 2 });

const result = addNumbers.input(command);
// result: { number: 3 }
```

### Multiple steps

When a pipeline has multiple steps, each step's return value is merged into a shared context. Steps also receive this accumulated context so later steps can read results from earlier ones.

```typescript
// actions/multiply-action.ts
import { Action } from "agframe-js";
import type { Context, RequestData, ActionResult } from "agframe-js";

export class MultiplyAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    const left = request.left as number;
    const right = request.right as number;
    return { product: left * right };
  }
}
```

```typescript
import { Container, Command } from "agframe-js";
import { AddAction } from "./actions/add-action.ts";
import { MultiplyAction } from "./actions/multiply-action.ts";

const pipeline = new Container(
  [new AddAction("add"), new MultiplyAction("multiply")],
  "math-pipeline",
);

const command = new Command("calculate");
command.make_request({ left: 3, right: 4 });

const result = pipeline.input(command);
// result: { number: 7, product: 12 }
```

### Duplicate keys

When multiple steps return the same key, the values are automatically merged into an array:

```typescript
import { Action, Container, Command } from "agframe-js";
import type { Context, RequestData, ActionResult } from "agframe-js";

class ScoreAction extends Action {
  private value: number;

  constructor(name: string, value: number) {
    super(name);
    this.value = value;
  }

  do(context: Context, request: RequestData): ActionResult {
    return { number: this.value };
  }
}

const pipeline = new Container(
  [new ScoreAction("first", 10), new ScoreAction("second", 20)],
  "duplicate-keys",
);

const command = new Command("score");
command.make_request({});

const result = pipeline.input(command);
// result: { number: [10, 20] }
```

Three or more duplicate keys continue appending to the same array:

```typescript
const pipeline = new Container(
  [
    new ScoreAction("a", 1),
    new ScoreAction("b", 2),
    new ScoreAction("c", 3),
  ],
  "three-scores",
);

const command = new Command("score");
command.make_request({});

const result = pipeline.input(command);
// result: { number: [1, 2, 3] }
```

## Error Handling

When any step throws an exception, the Container automatically rolls back all previously executed steps (from the first through the failed step, inclusive) and returns an `ErrorData` object.

```typescript
import { Action, Container, Command } from "agframe-js";
import type { Context, RequestData, ActionResult, ErrorData } from "agframe-js";

class FailingAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    throw new Error("action failed");
  }
}

const step1 = new TrackingAction("step1");
const step2 = new TrackingAction("step2");
const failing = new FailingAction("failing");

const pipeline = new Container([step1, step2, failing], "rollback-test");

const command = new Command("test");
command.make_request({});

const result = pipeline.input(command);
// result: { failure: "Step 2 failed", failure_reason: "action failed" }
// step1.rolledBack === true
// step2.rolledBack === true
```

If rollback itself throws, the error includes `failed_rollback`:

```typescript
class FailingRollbackAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    throw new Error("action failed");
  }

  rollback(): void {
    throw new Error("rollback failed");
  }
}

const pipeline = new Container(
  [new FailingRollbackAction("fail-rb")],
  "rollback-fail",
);

const command = new Command("test");
command.make_request({});

const result = pipeline.input(command);
// result: {
//   failure: "Step 0 failed",
//   failure_reason: "action failed",
//   failed_rollback: "rollback failed"
// }
```

## Checking for Errors

The `input` method returns either a `Context` (success) or an `ErrorData` (failure). Check for the `failure` property to distinguish between the two:

```typescript
const result = pipeline.input(command);

if ("failure" in result) {
  // Handle error
  console.error(result.failure_reason);
} else {
  // Use results
  console.log(result);
}
```
