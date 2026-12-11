"""Run catalogue and enrolled-course checks via psql with the configured editorial connection."""
import csv
import io
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
TESTS = ROOT / "database/tests"


def run(file, paid_fixture=False):
    sql = file.read_text()
    if paid_fixture:
        sql = "set test.norway_paid='1';\n" + sql
    result = subprocess.run(["psql", "-X", "--quiet", "--csv", "--set", "ON_ERROR_STOP=on"],
                            input=sql, text=True, capture_output=True, check=False)
    if result.returncode:
        raise SystemExit(f"{file.name} failed. {result.stderr.strip()}")
    return list(csv.DictReader(io.StringIO(result.stdout)))


def main():
    curricula = run(TESTS / "20261211-course-curriculum-inventory.sql")
    galleries = run(TESTS / "20261211-course-media-inventory.sql")
    failures = []
    if not curricula or {c["slug"] for c in curricula} != {c["slug"] for c in galleries}:
        failures.append("Programme inventories disagree.")
    for course in curricula:
        if course["dedicated_accounting"] == "t":
            continue
        if (course["contiguous"] != "t" or course["incomplete_lessons"] != "0"
                or course["invalid_questions"] != "0" or int(course["questions"] or 0) < 10):
            failures.append(f'{course["slug"]}: incomplete lessons or exam bank')
    for course in galleries:
        if course["missing_illustrations"] not in ("", "0") or course["gallery_errors"] not in ("", "{}"):
            failures.append(f'{course["slug"]}: missing or mismatched media')
    accounting, = run(TESTS / "20261116_accounting_core_v3_coverage_readonly.sql")
    if (accounting["topics"] != "100" or accounting["materials"] != "100"
            or accounting["exercise_count"] != "800" or accounting["homework_instruction_gap_topics"] != "{}"
            or accounting["homework_self_check_gap_topics"] != "{}" or accounting["invalid_exercises"] != "0"
            or accounting["invalid_answer_key_shapes"] != "0" or accounting["duplicate_exercise_ids"] != "0"):
        failures.append("Accounting curriculum, exercises or homework incomplete.")
    print("Final exam bank", run(TESTS / "20261211-norway-final-exams.sql"))
    print("Scaffold learning depth", run(TESTS / "20261211-stillas-learning-depth.sql"))
    exams, = run(TESTS / "20261211-norway-stage-exams.sql")
    if exams["stage_versions"] != "192" or exams["errors"] != "0" or int(exams["smallest_exam"] or 0) < 3:
        failures.append("Norwegian stage exam coverage, grading or feedback is incomplete.")
    if failures:
        raise SystemExit("\n".join(failures))
    print(f'{len(curricula)} Polish offers checked, including the dedicated accounting programme.')
    for path in ["20261211-course-enrolled-media.sql", "20261211-norway-course-media.sql"]:
        print(path, run(TESTS / path))
    for path in ["check-norway-curricula.sql", "test-norway-study-pilot.sql", "test-norway-sja-course.sql", "test-norway-fall-practice.sql"]:
        print(path, run(ROOT / "scripts" / path, paid_fixture=path.startswith("test-")))


if __name__ == "__main__":
    main()
