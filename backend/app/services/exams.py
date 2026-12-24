import random
import re

from fastapi import HTTPException

from .knowledge import NOTES

rng = random.SystemRandom()


def exam(cfg, now, previous):
    if cfg.topic not in NOTES:
        raise HTTPException(422)
    level = cfg.difficulty
    if level == "Adaptive":
        level = (
            "Advanced"
            if previous >= 80
            else "Intermediate"
            if previous >= 50
            else "Beginner"
        )
    choices = list(NOTES)
    pool = [cfg.topic]
    if cfg.scope == "Syllabus":
        pool += rng.sample([n for n in choices if n != cfg.topic], len(choices) - 1)
    if cfg.scope == "Module":
        pool += [
            n
            for n in choices
            if n != cfg.topic
            and (
                NOTES[n][0] in (cfg.topic, NOTES[cfg.topic][0])
                or n == NOTES[cfg.topic][0]
            )
        ]
    questions = []
    for i in range(cfg.count):
        topic = pool[i % len(pool)]
        pre, body, _ = NOTES[topic]
        mode = cfg.mode
        context = [
            "a personal prototype",
            "a team release",
            "a high-volume service under failure",
        ][["Beginner", "Intermediate", "Advanced"].index(level)]
        prompts = {
            "Descriptive": f"Explain {topic} in {context}. Give a concrete example.",
            "Coding": f"Write pseudocode illustrating {topic} in {context}. Include a test and discuss edge cases.",
            "Scenario": f"Your team has inconsistent results with {topic} in {context}. Propose a fix and validation plan.",
            "Interview": f"Explain how you would apply {topic} in {context}. Discuss one tradeoff.",
            "Behavioral": f"Describe teamwork while using {topic}. Use situation, task, action and result.",
        }
        prompt = prompts.get(mode, "")
        options = []
        correct = body
        if mode == "MCQ":
            variant = (i + ["Beginner", "Intermediate", "Advanced"].index(level)) % 3
            if variant == 0:
                prompt = (
                    f"Which foundation does the study guide recommend before {topic}?"
                )
                correct = pre
                alternatives = list(set(n[0] for n in NOTES.values()) - {pre})
            elif variant == 1:
                prompt = f"Which practice most directly applies to {topic}?"
                alternatives = [NOTES[n][1] for n in choices if n != topic]
            else:
                prompt = "Identify the topic behind this exercise. " + body
                correct = topic
                alternatives = [n for n in choices if n != topic]
            options = rng.sample(alternatives, 3) + [correct]
            rng.shuffle(options)
        elif i:
            prompt += [
                " Explain a failure mode.",
                " Compare an alternative.",
                " How would you measure success?",
                " What would you automate?",
            ][i % 4]
        if mode in ("Interview", "Behavioral"):
            prompt = f"For a {cfg.role or 'candidate'} role, " + prompt
        questions.append(
            dict(
                topic=topic,
                prompt=prompt,
                options=options,
                correct=correct,
                explanation=body,
            )
        )
    return dict(
        **cfg.model_dump(),
        level=level,
        deadline=now + 60 * cfg.minutes,
        questions=questions,
        responses=[""] * cfg.count,
        flags=[False] * cfg.count,
        finished=False,
    )


def grade(d):
    scores = []
    for q, a in zip(d["questions"], d["responses"]):
        if q["options"]:
            score = int(a == q["correct"]) * 100
        else:
            words = set(re.findall(r"[a-z]{4,}", a.lower()))
            terms = words & set(
                re.findall(r"[a-z]{4,}", (q["topic"] + " " + q["explanation"]).lower())
            )
            criteria = {
                "specific detail": len(words) >= 8,
                "topic vocabulary": bool(terms),
                "example or action": bool(
                    words
                    & {
                        "example",
                        "action",
                        "implemented",
                        "test",
                        "built",
                        "return",
                        "using",
                    }
                ),
                "outcome or reasoning": bool(
                    words
                    & {
                        "because",
                        "result",
                        "therefore",
                        "impact",
                        "tradeoff",
                        "expected",
                    }
                ),
            }
            if q.get("criteria"):
                criteria = {}
                for criterion in q["criteria"]:
                    keywords = set(re.findall(r"[a-z]{4,}", criterion.lower()))
                    keywords -= {
                        "describe",
                        "explain",
                        "include",
                        "demonstrate",
                        "discuss",
                        "show",
                        "should",
                        "must",
                        "with",
                        "using",
                        "correct",
                    }
                    criteria[criterion] = len(words & keywords) >= min(
                        2, max(1, len(keywords))
                    )
            q["rubric"] = criteria
            score = round(100 * sum(criteria.values()) / len(criteria))
        q["score"] = score
        scores.append(score)
    d.update(finished=True, score=round(sum(scores) / len(scores)))
