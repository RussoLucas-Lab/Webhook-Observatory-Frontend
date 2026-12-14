import { describe, expect, it } from "vitest";
import { activeEndpoint, revokedEndpoint } from "@/test/fixtures";
import {
  buildSetupSteps,
  destinationState,
  endpointState,
  isSetupComplete,
  linkCandidates,
  linkState,
  type StepState,
} from "./setup-steps";

const states = (
  project: StepState,
  endpoint: StepState,
  destination: StepState,
  link: StepState,
) => ({ project, endpoint, destination, link });

const current = (steps: ReturnType<typeof buildSetupSteps>) =>
  steps.find((step) => step.current)?.id;

describe("buildSetupSteps", () => {
  it("starts at the project", () => {
    expect(current(buildSetupSteps(states("todo", "todo", "todo", "todo")))).toBe("project");
  });

  it("moves to the endpoint in a new project", () => {
    expect(current(buildSetupSteps(states("done", "todo", "todo", "todo")))).toBe("endpoint");
  });

  it("has no current step after an unknown one", () => {
    expect(current(buildSetupSteps(states("done", "unknown", "todo", "todo")))).toBeUndefined();
  });

  it("knows when everything is done", () => {
    const steps = buildSetupSteps(states("done", "done", "done", "done"));
    expect(isSetupComplete(steps)).toBe(true);
    expect(current(steps)).toBeUndefined();
  });
});

describe("resource states", () => {
  it("ignores revoked endpoints", () => {
    expect(endpointState([revokedEndpoint], false)).toBe("todo");
    expect(endpointState([revokedEndpoint], true)).toBe("unknown");
    expect(endpointState([revokedEndpoint, activeEndpoint], false)).toBe("done");
    expect(endpointState(undefined, false)).toBe("unknown");
  });

  it("counts any destination", () => {
    expect(destinationState([{}], false)).toBe("done");
    expect(destinationState([], false)).toBe("todo");
    expect(destinationState(undefined, false)).toBe("unknown");
  });

  it("checks at most five endpoints that can receive", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...activeEndpoint, id: String(i) }));
    expect(linkCandidates([revokedEndpoint, ...many]).map((e) => e.id)).toEqual([
      "0",
      "1",
      "2",
      "3",
      "4",
    ]);
  });
});

describe("linkState", () => {
  const both = { endpoint: "done", destination: "done", unchecked: false } as const;

  it("needs one link", () => {
    expect(linkState({ ...both, linkedCounts: [0, 1] })).toBe("done");
    expect(linkState({ ...both, linkedCounts: [undefined, 1] })).toBe("done");
  });

  it("is to do without any link", () => {
    expect(linkState({ ...both, linkedCounts: [0, 0] })).toBe("todo");
  });

  it("is unknown when a check is missing or endpoints were left out", () => {
    expect(linkState({ ...both, linkedCounts: [0, undefined] })).toBe("unknown");
    expect(linkState({ ...both, linkedCounts: [0, 0, 0, 0, 0], unchecked: true })).toBe("unknown");
  });

  it("is to do while a resource is missing", () => {
    expect(linkState({ ...both, destination: "todo", linkedCounts: [] })).toBe("todo");
    expect(linkState({ ...both, endpoint: "unknown", linkedCounts: [] })).toBe("unknown");
  });
});
