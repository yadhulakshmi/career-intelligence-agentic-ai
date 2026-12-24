import type { Entry } from "./records";

export function topicEvidence(items: Entry[]) {
  const exams = items
    .filter((r) => r.kind === "exam" && r.data.finished)
    .sort((a, b) => b.modified - a.modified);
  const topics = new Map<
    string,
    {
      attempts: number;
      latest: number;
      misses: number;
      questions: number;
      points: number;
    }
  >();
  for (const exam of exams.slice(0, 20)) {
    const scores = new Map<string, number[]>();
    for (const q of exam.data.questions) {
      if (q.score === undefined) continue;
      scores.set(q.topic, [...(scores.get(q.topic) || []), q.score]);
    }
    for (const [name, list] of scores) {
      const points = list.reduce((a, b) => a + b, 0);
      const result = topics.get(name) || {
        attempts: 0,
        latest: Math.round(points / list.length),
        misses: 0,
        questions: 0,
        points: 0,
      };
      result.attempts++;
      result.misses += list.filter((x) => x < 70).length;
      result.questions += list.length;
      result.points += points;
      topics.set(name, result);
    }
  }
  return { exams, topics };
}
type Edge = { a: string; b: string; rel: string };
export function prerequisitePath(topic: string, edges: Edge[]) {
  const result = [topic];
  while (result.length < 5) {
    const prerequisite = edges.find(
      (e) => e.a === result[0] && e.rel === "builds on",
    )?.b;
    if (!prerequisite || result.includes(prerequisite)) break;
    result.unshift(prerequisite);
  }
  return result;
}
export function adapt(
  items: Entry[],
  target: string,
  gaps: string[],
  edges: Edge[],
  hours: number,
  format: string,
) {
  const { topics } = topicEvidence(items);
  const weak = [...topics.entries()]
    .filter(([, t]) => t.latest < 70)
    .sort((a, b) => b[1].misses - a[1].misses)
    .map(([name]) => name);
  const interviews = items
    .filter((r) => r.kind === "interview44")
    .map(
      (r) =>
        r.data as unknown as { topic: string; turns: { missing: string[] }[] },
    )
    .filter((r) => r.turns.some((t) => t.missing.length > 0))
    .slice(0, 2);
  const focus = [
    ...new Set([
      ...weak.slice(0, 3),
      ...interviews.map((r) => r.topic),
      ...gaps.slice(0, 3),
      target,
    ]),
  ].filter(Boolean);
  const queue: string[] = [];
  for (const topic of focus) {
    const evidence = topics.get(topic);
    if (interviews.some((r) => r.topic === topic))
      queue.push("Review interview feedback · " + topic);
    for (const pre of prerequisitePath(topic, edges).slice(0, -1)) {
      if ((topics.get(pre)?.latest ?? 0) < 80)
        queue.push("Review prerequisite · " + pre);
    }
    queue.push(
      (evidence && evidence.latest < 70
        ? "Revise missed questions"
        : "Practice " + (format || "with a short exercise")) +
        " · " +
        topic,
    );
    queue.push(
      "Retake " +
        (evidence && evidence.latest >= 80 && evidence.attempts >= 2
          ? "advanced"
          : evidence && evidence.latest >= 50
            ? "intermediate"
            : "beginner") +
        " assessment · " +
        topic,
    );
  }
  const slots = Math.max(1, Math.min(14, Math.floor(hours * 2)));
  return [...new Set(queue)].slice(0, 28).map((task, i) => ({
    task,
    week: Math.floor(i / slots) + 1,
    day: Math.floor(((i % slots) * 7) / slots) + 1,
  }));
}
