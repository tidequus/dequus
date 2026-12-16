"""Create the Kaggle Titanic submission file (418 rows + header).

Run from the `backend` folder:
    python -m syntax.titanic.submit_titanic
"""
from pathlib import Path

from syntax.titanic.service.titanic_service import TitanicService
from syntax.titanic.strategy.svm_strategy import SVMStrategy

OUTPUT_PATH = Path(__file__).resolve().parent / "submission.csv"


def main() -> None:
    service = TitanicService()
    service.preprocess()
    service.modeling(SVMStrategy())

    scores = service.learning()
    for name, score in scores.items():
        print(f"{name} CV accuracy: {score:.4f}")

    service.postprocessing()
    rows = service.submit(OUTPUT_PATH)

    survived = sum(row["Survived"] for row in rows)
    print(f"Saved {len(rows)} rows to {OUTPUT_PATH}")
    print(f"Survived: {survived}, Died: {len(rows) - survived}")


if __name__ == "__main__":
    main()
