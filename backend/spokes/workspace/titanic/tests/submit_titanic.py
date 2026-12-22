"""Create the Kaggle Titanic submission file (418 rows + header).

Run from the `backend` folder:
    python -m titanic.submit_titanic
"""
from pathlib import Path

from backend.spokes.workspace.titanic.use_cases.interactor.titanic_interactor import TitanicInteractor
from backend.spokes.workspace.titanic.domain.strategies.svm_strategy import SVMStrategy

OUTPUT_PATH = Path(__file__).resolve().parent / "submission.csv"


def main() -> None:
    service = TitanicInteractor()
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
