import { getProjectEvaluatorResultAnnotations } from "../useProjectEvaluatorResultAnnotations";

const urgentConfig = { name: "urgent", annotationType: "CONTINUOUS" } as const;
const teamConfig = { name: "team", annotationType: "CATEGORICAL" } as const;

function listAnnotationNames(
  ...args: Parameters<typeof getProjectEvaluatorResultAnnotations>
): string[] {
  return getProjectEvaluatorResultAnnotations(...args).map(
    (annotation) => annotation.name
  );
}

describe("getProjectEvaluatorResultAnnotations", () => {
  it("names a one-question decision evaluator's annotation after the binding and the question", () => {
    expect(
      listAnnotationNames({
        name: "triage",
        evaluatorKind: "DECISION",
        outputConfigs: [urgentConfig],
      })
    ).toEqual(["triage.urgent"]);
  });

  it("names a single-output LLM evaluator's annotation after the binding alone", () => {
    expect(
      listAnnotationNames({
        name: "triage",
        evaluatorKind: "LLM",
        outputConfigs: [urgentConfig],
      })
    ).toEqual(["triage"]);
  });

  it("names each output of a multi-output evaluator after the binding and the output", () => {
    expect(
      listAnnotationNames({
        name: "triage",
        evaluatorKind: "CODE",
        outputConfigs: [urgentConfig, teamConfig],
      })
    ).toEqual(["triage.urgent", "triage.team"]);
  });
});
