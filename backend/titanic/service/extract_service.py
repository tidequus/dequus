import csv
import logging
import statistics
from pathlib import Path

logger = logging.getLogger(__name__)

KEEP_OPTION = {"value": "keep", "label": "유지"}

# train.csv 원본 컬럼 메타데이터.
# key는 Passenger 모델의 snake_case 속성명과 일치시킨다. scale은 측정 척도(NOIR).
# recommended: '추천 선택' 시 체크되는 컬럼. outlier_check: IQR 이상치 후보를 계산할 컬럼.
FEATURE_METADATA = [
    {"key": "passenger_id", "column_name": "PassengerId", "korean_name": "승객 번호", "scale": "nominal", "recommended": False},
    {"key": "survived", "column_name": "Survived", "korean_name": "생존 여부", "scale": "nominal", "is_target": True},
    {"key": "pclass", "column_name": "Pclass", "korean_name": "객실 등급", "scale": "ordinal"},
    {"key": "name", "column_name": "Name", "korean_name": "이름", "scale": "nominal", "recommended": False},
    {"key": "gender", "column_name": "Sex", "korean_name": "성별", "scale": "nominal"},
    {
        "key": "age", "column_name": "Age", "korean_name": "나이", "scale": "ratio", "outlier_check": True,
        "method_options": [
            KEEP_OPTION,
            {"value": "fill_median", "label": "중앙값 대체"},
            {"value": "fill_mean", "label": "평균값 대체"},
            {"value": "drop_rows", "label": "결측 행 삭제"},
        ],
    },
    {"key": "sib_sp", "column_name": "SibSp", "korean_name": "형제자매·배우자 수", "scale": "ratio"},
    {"key": "parch", "column_name": "Parch", "korean_name": "부모·자녀 수", "scale": "ratio"},
    {"key": "ticket", "column_name": "Ticket", "korean_name": "승차권 번호", "scale": "nominal", "recommended": False},
    {"key": "fare", "column_name": "Fare", "korean_name": "운임", "scale": "ratio", "outlier_check": True},
    {"key": "cabin", "column_name": "Cabin", "korean_name": "객실 번호", "scale": "nominal", "recommended": False},
    {"key": "embarked", "column_name": "Embarked", "korean_name": "승선항", "scale": "nominal"},
]

# 파생 피처: 연습용 선택지이며 전처리 결과에는 반영하지 않는다.
DERIVED_FEATURE_METADATA = [
    {
        "key": "title", "column_name": "Title", "korean_name": "호칭", "data_type": "string", "scale": "nominal",
        "method_options": [
            {"value": "group_rare", "label": "희귀 호칭 묶기"},
            {"value": "one_hot", "label": "원-핫 인코딩"},
            {"value": "label_encoding", "label": "라벨 인코딩"},
        ],
    },
    {
        "key": "age_band", "column_name": "AgeBand", "korean_name": "나이대", "data_type": "string", "scale": "ordinal",
        "method_options": [
            {"value": "equal_width", "label": "동일 간격 구간"},
            {"value": "quantile", "label": "분위수 구간"},
            {"value": "life_stage", "label": "생애 단계 구간"},
        ],
    },
    {
        "key": "fare_band", "column_name": "FareBand", "korean_name": "운임 밴드", "data_type": "string", "scale": "ordinal",
        "method_options": [
            {"value": "quantile", "label": "분위수 구간"},
            {"value": "equal_width", "label": "동일 간격 구간"},
        ],
    },
    {
        "key": "family_size", "column_name": "FamilySize", "korean_name": "가족 수", "data_type": "integer", "scale": "ratio",
        "method_options": [{"value": "sum_family", "label": "가족 수 합산"}],
    },
    {
        "key": "is_alone", "column_name": "IsAlone", "korean_name": "단독 탑승 여부", "data_type": "integer", "scale": "nominal",
        "method_options": [{"value": "flag_alone", "label": "단독 탑승 구분"}],
    },
    {
        "key": "deck", "column_name": "Deck", "korean_name": "갑판", "data_type": "string", "scale": "nominal",
        "method_options": [{"value": "extract_deck", "label": "객실 첫 문자 추출"}],
    },
    {
        "key": "ticket_group_size", "column_name": "TicketGroupSize", "korean_name": "동일 승차권 인원수",
        "data_type": "integer", "scale": "ratio",
        "method_options": [{"value": "count_ticket", "label": "승차권별 집계"}],
    },
    {
        "key": "fare_per_person", "column_name": "FarePerPerson", "korean_name": "1인당 추정 운임",
        "data_type": "float", "scale": "ratio",
        "method_options": [{"value": "split_fare", "label": "인원별 운임 배분"}],
    },
]

PCLASS_VALUES = ["1", "2", "3"]
TRAIN_COLUMNS = [meta["column_name"] for meta in FEATURE_METADATA]
TEST_COLUMNS = ["PassengerId"]


class TitanicDataError(Exception):
    """서버 데이터 파일(CSV) 문제. 사용자 입력 오류(ValueError)와 구분해 5xx로 응답한다."""


class TitanicService:

    def __init__(self):
        pass

    def _load_csv(self, filename: str, required_columns: list[str]) -> list[dict[str, str]]:
        csv_path = Path(__file__).resolve().parent.parent / "data" / filename
        try:
            with csv_path.open("r", encoding="utf-8", newline="") as file:
                reader = csv.DictReader(file)
                rows = list(reader)
                fieldnames = reader.fieldnames or []
        except (OSError, UnicodeDecodeError, csv.Error) as error:
            logger.exception("Failed to read %s", csv_path)
            raise TitanicDataError(f"{filename} 파일을 읽을 수 없습니다.") from error

        missing_columns = [column for column in required_columns if column not in fieldnames]
        if missing_columns:
            raise TitanicDataError(f"{filename} 파일에 필요한 컬럼이 없습니다: {', '.join(missing_columns)}")
        for line_number, row in enumerate(rows, start=2):
            if None in row.values():
                raise TitanicDataError(f"{filename} 파일 {line_number}번째 줄의 값 개수가 헤더와 다릅니다.")
        return rows

    def _to_numbers(self, values: list[str], column_name: str) -> list[float]:
        try:
            return [float(value) for value in values]
        except ValueError as error:
            raise TitanicDataError(f"{column_name} 컬럼에 숫자가 아닌 값이 있습니다.") from error

    def extract_train_data(self) -> dict[str, int | float]:
        train_data = self._load_csv("train.csv", TRAIN_COLUMNS)
        test_data = self._load_csv("test.csv", TEST_COLUMNS)

        count = len(train_data)
        test_count = len(test_data)
        survivor_count = sum(1 for row in train_data if row.get("Survived") == "1")

        # 키는 프론트 DATA_SUMMARY의 key와 일치해야 한다. (frontend/components/titanic-dashboard.tsx)
        summary = {
            "count": count,
            "test_count": test_count,
            "survivor_count": survivor_count,
            "survival_rate": round(survivor_count / count * 100, 2) if count else 0.0,
        }
        logger.info("Titanic data summary: %s", summary)
        return summary

    def _infer_data_type(self, values: list[str]) -> str:
        try:
            numbers = [float(value) for value in values]
        except ValueError:
            return "string"
        return "integer" if all(number.is_integer() for number in numbers) else "float"

    def _iqr_bounds(self, numbers: list[float]) -> tuple[float, float]:
        q1, _, q3 = statistics.quantiles(numbers, n=4, method="inclusive")
        iqr = q3 - q1
        return q1 - 1.5 * iqr, q3 + 1.5 * iqr

    def extract_feature_profile(self) -> dict[str, list[dict]]:
        train_data = self._load_csv("train.csv", TRAIN_COLUMNS)
        row_count = len(train_data)

        original_features = []
        for meta in FEATURE_METADATA:
            column_name = meta["column_name"]
            values = [row[column_name] for row in train_data if row.get(column_name, "") != ""]
            missing_count = row_count - len(values)

            outlier_count = outlier_lower = outlier_upper = None
            # IQR(사분위수)은 값이 2개 이상일 때만 계산할 수 있다.
            if meta.get("outlier_check") and len(values) >= 2:
                numbers = self._to_numbers(values, column_name)
                lower_bound, upper_bound = self._iqr_bounds(numbers)
                outlier_count = sum(1 for number in numbers if number < lower_bound or number > upper_bound)
                outlier_lower, outlier_upper = round(lower_bound, 4), round(upper_bound, 4)

            is_target = meta.get("is_target", False)
            method_options = [] if is_target else meta.get("method_options", [KEEP_OPTION])
            original_features.append({
                "key": meta["key"],
                "column_name": column_name,
                "korean_name": meta["korean_name"],
                "data_type": self._infer_data_type(values),
                "scale": meta["scale"],
                "is_target": is_target,
                "recommended": meta.get("recommended", not is_target),
                "missing_count": missing_count,
                "missing_rate": round(missing_count / row_count * 100, 2) if row_count else 0.0,
                "outlier_count": outlier_count,
                "outlier_lower": outlier_lower,
                "outlier_upper": outlier_upper,
                "default_method": None if is_target else KEEP_OPTION["value"],
                "method_options": method_options,
            })

        derived_features = []
        for meta in DERIVED_FEATURE_METADATA:
            options = meta["method_options"]
            derived_features.append({
                "key": meta["key"],
                "column_name": meta["column_name"],
                "korean_name": meta["korean_name"],
                "data_type": meta["data_type"],
                "scale": meta["scale"],
                "is_target": False,
                "recommended": False,
                "missing_count": None,
                "missing_rate": None,
                "outlier_count": None,
                "outlier_lower": None,
                "outlier_upper": None,
                # 선택지가 하나뿐이면 고정 처리 방법, 여러 개면 사람이 고른다.
                "default_method": options[0]["value"] if len(options) == 1 else None,
                "method_options": options,
            })

        return {"original_features": original_features, "derived_features": derived_features}

    def _convert_value(self, value: str, data_type: str) -> str | int | float | None:
        if value == "":
            return None
        if data_type == "integer":
            return int(float(value))
        if data_type == "float":
            return float(value)
        return value

    def preprocess_train_data(self, columns: list[dict[str, str]], pclass_scale: str) -> dict:
        """선택한 컬럼과 처리 방법을 train.csv에 적용한다. 잘못된 입력은 ValueError로 알린다."""
        selectable = {meta["key"]: meta for meta in FEATURE_METADATA if not meta.get("is_target")}
        methods: dict[str, str] = {}
        for column in columns:
            key, method = column["key"], column["method"]
            if key not in selectable:
                raise ValueError(f"알 수 없는 컬럼입니다: {key}")
            if key in methods:
                raise ValueError(f"중복된 컬럼입니다: {key}")
            allowed_methods = [option["value"] for option in selectable[key].get("method_options", [KEEP_OPTION])]
            if method not in allowed_methods:
                raise ValueError(f"{key} 컬럼에 사용할 수 없는 처리 방법입니다: {method}")
            methods[key] = method

        train_data = self._load_csv("train.csv", TRAIN_COLUMNS)
        original_row_count = len(train_data)

        age_method = methods.get("age")
        if age_method == "drop_rows":
            train_data = [row for row in train_data if row["Age"] != ""]
        elif age_method in ("fill_mean", "fill_median"):
            ages = self._to_numbers([row["Age"] for row in train_data if row["Age"] != ""], "Age")
            if not ages:
                raise TitanicDataError("Age 컬럼에 값이 없어 결측치를 채울 수 없습니다.")
            fill_value = statistics.mean(ages) if age_method == "fill_mean" else statistics.median(ages)
            fill_text = str(round(fill_value, 2))
            train_data = [{**row, "Age": row["Age"] or fill_text} for row in train_data]

        # 결과 컬럼: 정답(Survived) + 선택한 컬럼(메타데이터 순서). 객실 등급이 명목 척도면 원-핫 인코딩한다.
        data_types = {
            meta["column_name"]: self._infer_data_type([row[meta["column_name"]] for row in train_data if row[meta["column_name"]] != ""])
            for meta in FEATURE_METADATA
        }
        output_columns: list[dict[str, str]] = []
        for meta in FEATURE_METADATA:
            if not (meta.get("is_target") or meta["key"] in methods):
                continue
            if meta["key"] == "pclass" and pclass_scale == "nominal":
                for pclass_value in PCLASS_VALUES:
                    output_columns.append({
                        "key": f"pclass_{pclass_value}",
                        "column_name": f"Pclass_{pclass_value}",
                        "korean_name": f"객실 등급 {pclass_value}등석",
                        "source": "Pclass",
                        "one_hot_value": pclass_value,
                    })
            else:
                output_columns.append({
                    "key": meta["key"],
                    "column_name": meta["column_name"],
                    "korean_name": meta["korean_name"],
                    "source": meta["column_name"],
                })

        processed_rows = []
        for row in train_data:
            processed_row: dict[str, str | int | float | None] = {}
            for column in output_columns:
                raw_value = row[column["source"]]
                if "one_hot_value" in column:
                    processed_row[column["column_name"]] = 1 if raw_value == column["one_hot_value"] else 0
                else:
                    processed_row[column["column_name"]] = self._convert_value(raw_value, data_types[column["source"]])
            processed_rows.append(processed_row)

        result_columns = [
            {
                "key": column["key"],
                "column_name": column["column_name"],
                "korean_name": column["korean_name"],
                "missing_count": sum(1 for row in processed_rows if row[column["column_name"]] is None),
            }
            for column in output_columns
        ]
        logger.info("Titanic preprocess: %d rows, %d columns", len(processed_rows), len(result_columns))
        return {
            "row_count": len(processed_rows),
            "dropped_row_count": original_row_count - len(processed_rows),
            "columns": result_columns,
            "preview_rows": processed_rows[:5],
        }


# 승객 정보 컬럼: Survived(정답)를 뺀 원본 컬럼. test.csv에는 Survived가 없다.
PASSENGER_COLUMNS = [column for column in TRAIN_COLUMNS if column != "Survived"]


def read_train() -> list[dict[str, str]]:
    """train.csv를 읽는다. 정답(Survived)을 포함한 원본 컬럼이 모두 있어야 한다."""
    return TitanicService()._load_csv("train.csv", TRAIN_COLUMNS)


def read_csv(filename: str) -> list[dict[str, str]]:
    """data 폴더의 CSV를 읽는다. 승객 정보 컬럼(PASSENGER_COLUMNS)이 모두 있어야 한다."""
    return TitanicService()._load_csv(filename, PASSENGER_COLUMNS)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    TitanicService().extract_train_data()
