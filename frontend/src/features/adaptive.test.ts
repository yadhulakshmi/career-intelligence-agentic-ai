import { expect, it } from "vitest";
import { adapt, topicEvidence, prerequisitePath } from "./adaptive";
import type { Entry } from "./records";

it("prioritizes low recent question scores, orders prerequisites and respects time", () => {
  const rows = [
    {
      kind: "lesson",
      modified: 4,
      data: { finished: true, questions: [{ topic: "React", score: 100 }] },
    },
    {
      kind: "exam",
      modified: 3,
      data: {
        finished: true,
        questions: [
          { topic: "React", score: 0 },
          { topic: "CSS", score: 100 },
        ],
      },
    },
    {
      kind: "exam",
      modified: 2,
      data: { finished: true, questions: [{ topic: "React", score: 100 }] },
    },
  ] as Entry[];
  const graph = [
    { a: "React", b: "JavaScript", rel: "builds on" },
    { a: "JavaScript", b: "React", rel: "builds on" },
  ];
  expect(prerequisitePath("React", graph)).toEqual(["JavaScript", "React"]);
  expect(topicEvidence(rows).topics.get("React")).toMatchObject({
    latest: 0,
    attempts: 2,
    misses: 1,
    points: 100,
  });
  const plan = adapt(rows, "React", ["TypeScript"], graph, 1, "Projects");
  expect(plan.slice(0, 3)).toEqual([
    { task: "Review prerequisite · JavaScript", week: 1, day: 1 },
    { task: "Revise missed questions · React", week: 1, day: 4 },
    { task: "Retake beginner assessment · React", week: 2, day: 1 },
  ]);
});
