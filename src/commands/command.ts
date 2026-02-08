import type { RequestData } from "../types.ts";

export class Command {
  public readonly name: string;
  public request: RequestData = {};

  constructor(name: string) {
    this.name = name;
  }

  make_request(data: RequestData): void {
    this.request = data;
  }
}
