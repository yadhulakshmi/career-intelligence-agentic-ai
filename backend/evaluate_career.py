"""Small authored checks, not occupational benchmark data."""

import numpy as np

from app.services.career import analyze, gaps, parse, recommend


def test_matching():
    examples = [
        (
            "Required JS, React. Nice-to-have Docker",
            (["JavaScript", "React"], ["Docker"]),
        ),
        ("SQL preferred Excel", (["SQL"], ["Excel"])),
        ("Required Python and AWS. Optional python", (["AWS", "Python"], [])),
        ("Communication. Bonus ML", (["Communication"], ["Machine Learning"])),
    ]
    for text, pair in examples:
        assert parse(text) == pair
    for _, (required, preferred) in examples:
        profile = [{"name": required[0], "level": "Unrated"}]
        result = gaps(profile, required, preferred)
        assert (
            result["missingRequired"] == required[1:]
            and result["missingPreferred"] == preferred
        )
        assert result["existing"] == {required[0]: "Unrated"}
    print("Required/preferred fixtures", len(examples))
    for skill, related, other in [
        ("SQL", "Postgres", "Photoshop"),
        ("JavaScript", "React", "Excel"),
        ("Docker", "Kubernetes", "Illustrator"),
    ]:
        result = analyze(
            related + " and " + other, [dict(name=skill)], ["Used " + skill]
        )
        scores = list(result["neighbors"].values())
        print(skill, scores)
        assert (
            result["neighbors"][next(iter(parse(related)[0]))][1]
            > result["neighbors"][other][1]
        )
        assert not result["matched"]


def test_effects():
    items = [dict(name=s) for s in ("Python", "SQL", "Excel")]
    result = recommend(items)
    assert len(result["inputs"]) == 3
    count = 0
    for item in items:
        without = recommend([i for i in items if i != item])
        for role in result["roles"]:
            other = next(r for r in without["roles"] if r["title"] == role["title"])
            assert np.isclose(
                role["signal"] - other["signal"], role["effects"][item["name"]]
            )
            count += 1
    print("Local deltas", count)


if __name__ == "__main__":
    test_effects()
    test_matching()
