import { useMemo } from "react";
import { graphql, useFragment } from "react-relay";

import {
  type AnnotationOptimizationConfig,
  toAnnotationOptimizationConfig,
} from "@phoenix/components/annotation/optimizationUtils";

import type {
  useProjectEvaluatorResultAnnotationsFragment$data,
  useProjectEvaluatorResultAnnotationsFragment$key,
} from "./__generated__/useProjectEvaluatorResultAnnotationsFragment.graphql";

export type ProjectEvaluatorResultAnnotation = {
  /** The name the persisted annotations carry. */
  name: string;
  /**
   * The output config behind the annotation, narrowed to its optimization
   * metadata; undefined when the config carries none.
   */
  config: AnnotationOptimizationConfig | undefined;
};

/**
 * The output config fields {@link getProjectEvaluatorResultAnnotations} reads:
 * the config's name plus whatever optimization metadata the selection carried.
 */
type ResultAnnotationOutputConfig = {
  readonly name?: string | null;
} & Parameters<typeof toAnnotationOptimizationConfig>[0];

/**
 * Pure form of {@link useProjectEvaluatorResultAnnotations} for callers that
 * hold plain selected data rather than a fragment ref (e.g. rows read with
 * `readInlineData`). Keep the two in sync with the server's naming contract
 * described on the hook.
 */
export function getProjectEvaluatorResultAnnotations({
  name,
  evaluatorKind,
  outputConfigs,
}: {
  /** The project evaluator's name. */
  name: string;
  evaluatorKind: useProjectEvaluatorResultAnnotationsFragment$data["evaluator"]["kind"];
  outputConfigs: ReadonlyArray<ResultAnnotationOutputConfig>;
}): ProjectEvaluatorResultAnnotation[] {
  // Each output config of a decision evaluator is one of its questions. A
  // decision with one question still writes "{name}.{questionName}", so that
  // name does not change when a later version adds more questions.
  if (
    outputConfigs.length > 1 ||
    (evaluatorKind === "DECISION" && outputConfigs.length === 1)
  ) {
    // One annotation per config, dotted with the config name.
    return outputConfigs.flatMap((outputConfig) =>
      outputConfig.name == null
        ? []
        : [
            {
              name: `${name}.${outputConfig.name}`,
              config: toAnnotationOptimizationConfig(outputConfig),
            },
          ]
    );
  }
  // Otherwise a lone output (or none declared) writes under the evaluator's
  // own name, whatever the config itself is called.
  const outputConfig = outputConfigs[0];
  return [
    {
      name,
      config: outputConfig
        ? toAnnotationOptimizationConfig(outputConfig)
        : undefined,
    },
  ];
}

/**
 * The annotations this evaluator writes, named the way its runs persist them.
 *
 * Mirrors the server's naming contract (`result_annotation_names` in
 * `src/phoenix/server/evaluators/runtime/base.py`): multiple output configs
 * write one annotation per config, named
 * `"{projectEvaluatorName}.{configName}"`. A lone output config writes one
 * annotation named after the project evaluator, except for a decision
 * evaluator, whose lone question keeps the dotted name.
 *
 * Project evaluators have no entry in the evaluated project's
 * `annotationConfigs`; their labels, scores, and optimization direction live on
 * the evaluator itself. Charts of evaluator results read that metadata here
 * rather than from the project, the way charts of human annotations do.
 */
export function useProjectEvaluatorResultAnnotations(
  projectEvaluator: useProjectEvaluatorResultAnnotationsFragment$key
): ReadonlyArray<ProjectEvaluatorResultAnnotation> {
  const data = useFragment(
    graphql`
      fragment useProjectEvaluatorResultAnnotationsFragment on ProjectEvaluator {
        name
        evaluator {
          kind
          outputConfigs {
            ... on AnnotationConfigBase {
              name
              annotationType
            }
            ... on CategoricalAnnotationConfig {
              optimizationDirection
              values {
                label
                score
              }
            }
            ... on ContinuousAnnotationConfig {
              optimizationDirection
              lowerBound
              upperBound
            }
            ... on FreeformAnnotationConfig {
              optimizationDirection
              threshold
              lowerBound
              upperBound
            }
          }
        }
      }
    `,
    projectEvaluator
  );
  const { name, evaluator } = data;
  // Memoized because callers pass this into memoized subtrees, where a new
  // array each render would defeat the memo and refetch their charts. Relay
  // data is stable while the store is, so these deps track the evaluator.
  return useMemo(
    () =>
      getProjectEvaluatorResultAnnotations({
        name,
        evaluatorKind: evaluator.kind,
        outputConfigs: evaluator.outputConfigs,
      }),
    [evaluator, name]
  );
}
