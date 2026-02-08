export abstract class Task {
  abstract execute(event: string, data: Record<string, unknown>): Record<string, unknown>;
}
