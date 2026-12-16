# 머신러닝 프로젝트 규칙 (Titanic)

## 1. 적용 범위와 상위 규칙

- 대상: `backend/syntax/titanic/`의 머신러닝 파이프라인 (생존 여부 이진 분류).
- 공통 원칙(누수 방지, 재현성, 예외 처리, 테스트 일반 원칙, 의존성, 보안, 작업 절차·보고)은
  `ml_general_rules.md`를 따른다. 이 문서는 Titanic 고유 내용만 정의한다.
- 표기: **[현재]** = 코드·데이터에서 확인한 사실, **[규칙]** = 수정·확장 시 지킬 기준,
  **[미해결]** = 확인된 문제이나 아직 고치지 않은 항목.

## 2. 프로젝트 개요

- 목적: Kaggle "Titanic - Machine Learning from Disaster" 제출 파일 생성과 알고리즘 비교 학습.
- Kaggle 평가 지표: **Accuracy**. 제출 파일은 헤더 + 418행 CSV.
- **[현재]** ML 파이프라인은 스크립트·테스트와 다음 API에서 실행된다. 요청마다 새 `TitanicService`로 학습한다(캐시 없음).

| 엔드포인트 | 서비스 메서드 | 응답 모델 (`model/processing_model.py`) |
|---|---|---|
| `GET /titanic/model-scores` | `score_strategies()` — 데이터 크기·label 분포, 등록 전략 전체 CV 지표(정확도 평균·표준편차, F1, ROC-AUC, 정확도 높은 순), 기준선 2종, SVM·DecisionTree test 예측 수 (11장 표와 같은 항목) | `ModelScoresResponse` |
| `GET /titanic/predictions` | `predict_test()` — SVM으로 test.csv 예측 요약 + 앞 10명 | `PredictionResponse` |

### 2.1 같은 이름의 두 클래스 (혼동 주의)

| 클래스 | 위치 | 역할 |
|---|---|---|
| `TitanicService` | `service/titanic_service.py` | **ML 파이프라인 Context** (이 문서의 대상) |
| `TitanicService` | `service/extract_service.py` | API용 데이터 요약·피처 프로파일·전처리 미리보기 (`controller/titanic_controller.py`가 사용) |

- **[규칙]** import 시 반드시 모듈 경로로 구분한다. ML 작업에서 `extract_service.TitanicService`를 확장하지 않는다.
- **[미해결]** 미사용 스텁: `model/processing_model.py`의 빈 `TitanicModel` 클래스, `model/survival_strategy.py`의 `Survivalstrategy`.
  ML 코드는 이들을 참조하지 않는다. 새 코드에서도 사용하지 않는다.

## 3. 데이터

### 3.1 파일 (`data/`, 원본 수정 금지)

| 파일 | 크기 | 비고 |
|---|---|---|
| `train.csv` | 891행 × 12컬럼 | `Survived` 포함 |
| `test.csv` | 418행 × 11컬럼 | `Survived` 없음 |
| `gender_submission.csv` | 418행 × 2컬럼 | 제출 형식 예시. `PassengerId` 순서가 `test.csv`와 동일 |

### 3.2 품질 (확인값)

| 항목 | train | test |
|---|---|---|
| 결측 | Age 177, Cabin 687, Embarked 2 | Age 86, Cabin 327, Fare 1 |
| 중복 행 / 중복 ID | 0 / 0 | 0 / 0 |
| train·test ID 겹침 | 0 | |
| 타깃 분포 | 0: 549, 1: 342 (양성 38.4%) | — |

- 범주 값: `Sex` ∈ {male, female}, `Embarked` ∈ {S, C, Q} (train만 결측 2건).
- 호칭: test에만 있는 `Dona`가 1건 있다 (매핑에 포함되어 있음).

### 3.3 로딩

- **[현재]** `extract_service.read_train()` → `train.csv`, `read_csv(filename)` → 승객 컬럼(`PASSENGER_COLUMNS`) 필수.
  파일 읽기 실패·필수 컬럼 누락·값 개수 불일치는 `TitanicDataError`로 구분한다.

## 4. 입력 피처와 타깃

- 타깃: `Survived` (0/1) → `TitanicService.label`
- ID: `PassengerId` → `TitanicService.test_ids` (피처로 사용 금지)
- 피처: `TitanicService.FEATURE_COLUMNS` = `Pclass`, `Gender`, `Title`, `AgeGroup`, `FareBand`, `Embarked`
- **[현재]** 인코딩은 `model/titanic_model.py`의 `TitanicModel.from_row(row).to_features()`가 **행 단위로** 수행한다.

| 피처 | 원본 | 인코딩 (`TitanicModel`) | 척도 | 결측 처리 |
|---|---|---|---|---|
| `Pclass` | Pclass | 1/2/3 그대로 | 순서형 | 없음 |
| `Gender` | Sex | male 1, female 2 | 명목형 | 없음 |
| `Title` | Name | 호칭 → 1~7 그룹 (Mr, Miss류, Mrs류, Master, Rev, 군·의사, 귀족), 미상 0 | 명목형 | 미상 0 |
| `AgeGroup` | Age | <13:1, <19:2, <40:3, <60:4, 이상:5 | 순서형 | **0** |
| `FareBand` | Fare | >26.0:1(고), >8.6625:2, 이하:3(저) | 순서형(역순) | 3 (test 1건) |
| `Embarked` | Embarked | S 1, C 2, Q 3 | 명목형 | S(1) (train 2건) |

- `FareBand` 경계 8.6625 / 26.0은 **train `Fare`의 3분위수**와 일치한다(확인). test 정보는 쓰이지 않았다.
- 사용하지 않는 원본 컬럼: `SibSp`, `Parch`, `Ticket`, `Cabin`, `Age`·`Fare` 연속값, `Name` 나머지.

## 5. 전처리와 피처 엔지니어링

### 5.1 처리 위치 구분 (핵심 규칙)

| 위치 | 허용되는 처리 | 금지 |
|---|---|---|
| `TitanicModel.to_features()` | 한 행만 보고 결정되는 **고정 규칙** (매핑, 고정 경계 구간화, 고정값 대체) | 데이터셋 통계에 의존하는 처리 |
| `LearningStrategy.create_pipeline()` | 학습 데이터로 `fit`하는 변환 (스케일링, 인코딩, 통계 기반 대체·구간화, 타깃 인코딩) | — |

- **[규칙]** 평균·중앙값·분위수·빈도·타깃 통계를 쓰는 피처는 `to_features()`에 넣지 않고 파이프라인 변환기로 구현해
  교차검증 Fold 안에서 학습되게 한다.
- **[규칙]** 고정 경계를 새로 정할 때는 train 데이터만 사용하고, 경계값의 출처를 코드 주석에 남긴다.
  (현재 `FareBand` 경계는 train 전체 기준이라 CV Fold 관점에서 경미한 정보 공유가 있으나, test 정보는 없다.)

### 5.2 공통 파이프라인 (`learning_strategy.py`)

- **[현재]** 모든 전략이 같은 `ColumnTransformer`를 쓴다.
  - 명목형 `Gender`, `Title`, `Embarked` → `OneHotEncoder(handle_unknown="ignore")`
  - 순서형 `Pclass`, `AgeGroup`, `FareBand` → `StandardScaler`
  - `sparse_threshold=0.0` → 출력을 dense로 강제 (GaussianNB 요구)
- **[검증]** 트리 계열에 스케일링이 필요한지 같은 CV 조건에서 비교한 결과, 정수 원본을 그대로 넣어도 차이가
  표준편차 이내였다 (DecisionTree 0.8059→0.8047, RandomForest 0.8148→0.8171, XGBoost 0.8159→0.8137).
  데이터가 891행이라 dense 강제의 비용도 무시할 수준이다.
- **[규칙]** 공통 파이프라인을 유지한다. 특정 알고리즘에 다른 전처리가 필요하면 그 전략 클래스에서
  `create_pipeline()`을 오버라이드한다. 별도 Factory·Registry·전처리 계층을 만들지 않는다.
- **[규칙]** 전략별 전처리를 바꾸는 근거는 5.4의 CV 비교 결과로 제시한다.

### 5.3 알려진 전처리 문제

- **[미해결]** `AgeGroup`의 결측 코드 0이 순서형으로 스케일링되어 "13세 미만보다 어린 값"으로 해석된다
  (train 19.9%가 결측). 결측 여부를 별도 피처로 분리하는 등의 수정은 5.4 절차로 검증한 뒤 적용한다.
- **[미해결]** GaussianNB는 정수·원-핫 피처에 가우시안 분포를 가정해 성능이 낮고 Fold 편차가 크다
  (0.6328 ± 0.0818). 분석 결과 `CategoricalNB`는 0.7957이었으나 코드에는 반영하지 않았다.

### 5.4 새 피처 추가 절차

1. 생성 규칙을 5.1에 따라 `to_features()` 또는 파이프라인 중 어디에 둘지 정한다.
2. 피처를 `TitanicModel.to_features()`(또는 파이프라인)와 `TitanicService.FEATURE_COLUMNS`,
   `create_pipeline()`의 명목형/순서형 목록에 **함께** 추가한다. 세 곳이 어긋나면 안 된다.
3. 명목형은 One-Hot, 순서 의미가 있는 정수는 순서형 목록에 넣는다.
4. 7.1의 평가 조건으로 추가 전후를 비교하고, 평균 차이가 Fold 표준편차보다 작으면 "개선"으로 기록하지 않는다.
5. 테스트(10장)와 기준 성능(11장)을 갱신한다.

### 5.5 test 데이터 정보 사용 기준

| 유형 | 예 | 허용 여부 |
|---|---|---|
| train 정보만 사용 | 고정 매핑, train 기준 분위수 경계 | 허용 |
| train 타깃 통계 사용 | 가족·티켓 그룹 생존율, 타깃 인코딩 | Fold 내부에서 계산하는 파이프라인으로만 허용 |
| train+test **피처** 결합 통계 | train+test 합산 티켓 그룹 인원수, 합산 분위수 | **기본 금지.** 사용자 승인 시에만, 문서에 명시 |
| test 정답 사용 | (정답 없음) | 금지 |

### 5.6 검토했으나 채택하지 않은 피처

train 정보만으로 만든 후보를 SVM·RandomForest·XGBoost에 추가해 비교했다. 모두 차이가 Fold 표준편차 이내라 채택하지 않았다.

| 후보 | SVM | RandomForest | XGBoost |
|---|---|---|---|
| 현재 6개 피처 | 0.8260 | 0.8148 | 0.8159 |
| + FamilySize (SibSp+Parch+1, 8 상한) | 0.8271 | 0.8092 | 0.8171 |
| + IsAlone | 0.8227 | 0.8103 | 0.8103 |
| + HasCabin | 0.8260 | 0.8114 | 0.8114 |

`Ticket` 그룹 인원수, `Cabin` 갑판, 1인당 운임은 검증하지 않았다. 추가하려면 5.4와 5.5를 따른다.

## 6. 알고리즘과 Strategy

### 6.1 구조

- **[현재]** `strategy/learning_strategy.py`의 `LearningStrategy`(ABC): 클래스 속성 `name`, 추상 메서드 `create_model()`,
  공통 `create_pipeline()`, 공통 분할 `create_cv()`, 교차검증 `execute(train, label) -> float`(정확도 평균)과
  `evaluate(train, label) -> dict`(정확도 평균·표준편차, F1, ROC-AUC). 두 메서드는 같은 Fold를 쓴다.
- 여러 알고리즘을 같은 조건에서 비교하는 것이 프로젝트 목적이므로 Strategy 구조를 유지한다.

| 전략 클래스 | `name` | 모델 | `TitanicService.strategies` 등록 |
|---|---|---|---|
| `DecisionTreeStrategy` | DecisionTree | `DecisionTreeClassifier(random_state=42)` | O |
| `RandomForestStrategy` | RandomForest | `RandomForestClassifier(n_estimators=100, random_state=42)` | O |
| `LogisticRegressionStrategy` | LogisticRegression | `LogisticRegression(max_iter=1000, random_state=42)` | O |
| `NaiveBayesStrategy` | NaiveBayes | `GaussianNB()` | O |
| `SVMStrategy` | SVM | `SVC(kernel="rbf")` (`probability=False`라 결정론적) | O |
| `XGBoostStrategy` | XGBoost | `XGBClassifier(n_estimators=100, random_state=42)` | O |
| `KNNStrategy` | KNN | `KNeighborsClassifier(n_neighbors=5)` | **X** |

- **[미해결]** `KNNStrategy`는 다른 전략과 같은 커밋에서 추가되었으나(커밋 메시지는 "7종") 등록 목록은 6개다.
  미등록이 의도인지 확인되지 않았다. 실제 CV는 0.8171 ± 0.0258로 정상 동작한다.
  **[규칙]** 사용자 결정 없이 등록하거나 삭제하지 않는다. 등록하면 `learning()` 전체 평가 결과와 테스트 기대값이 바뀐다.

### 6.2 새 알고리즘 추가 절차

1. `strategy/<알고리즘>_strategy.py`를 만들고 `LearningStrategy`를 상속해 `name`과 `create_model()`만 구현한다.
2. import는 상대 경로(`from .learning_strategy import LearningStrategy`)로 쓴다.
3. 무작위성이 있으면 `random_state=42`를 지정한다.
4. 전체 평가에 포함하려면 `TitanicService.__init__`의 `strategies` 목록과 `titanic_service.py` 상단 import에 추가한다.
5. 새 의존성은 `backend/requirements.txt`에 추가한다.
6. 11장 기준 성능 표에 결과를 추가한다.

## 7. 학습·평가

### 7.1 평가 조건 (고정)

- **[현재]** `LearningStrategy.execute()`: `StratifiedKFold(n_splits=5, shuffle=True, random_state=42)`,
  `cross_val_score(scoring="accuracy", error_score="raise")`, **Fold 평균만 반환**.
- 층화 분할은 양성 38.4%의 불균형을 유지하므로 적절하다.
- **[규칙]** 점수를 비교하려면 이 조건(분할, seed, 피처, 지표)을 바꾸지 않는다. 조건을 바꾸면 기존 기준 성능과
  직접 비교할 수 없으므로 11장을 새 조건으로 다시 측정한다.

### 7.2 지표

- 주 지표: Accuracy (Kaggle 지표와 동일).
- 보조 지표: Fold 표준편차, F1, ROC-AUC. **[현재]** `LearningStrategy.evaluate()`가 계산하고 `/titanic/model-scores`로 화면(04 모델 학습)에 표시된다.
- 비교 기준선: 다수 클래스 예측 0.6162, "여성=생존" 규칙 0.7868. 이 값보다 낮은 모델은 원인을 확인한다.

### 7.3 최종 모델 선정 기준

1. Accuracy 평균이 높은 모델을 우선 검토한다.
2. 평균 차이가 Fold 표준편차보다 작으면 동등으로 보고, 편차가 작고 단순한 모델을 우선한다.
3. 하이퍼파라미터 탐색은 현재 하지 않는다. 도입할 때는 CV 내부(중첩 CV 등)에서 하고, Kaggle 리더보드 점수로 반복 튜닝하지 않는다.

- **[현재]** `submit_titanic.py`는 SVM을 사용한다. 근거: Accuracy 최고(0.8260)이고 Fold 편차가 가장 작은 편(±0.0102).
  단, SVM·KNN·XGBoost·RandomForest·LogisticRegression(0.8137~0.8260)의 차이는 표준편차 이내라 통계적으로 우열이 확정되지 않는다.

## 8. 파이프라인과 상태

```text
preprocess() → modeling(strategy) → learning() → postprocessing() → submit()
```

| 단계 | 입력 | 출력·상태 변화 | 선행 조건 |
|---|---|---|---|
| `preprocess()` | CSV | `train`, `test`, `label`, `test_ids` 설정, `estimator`·`predictions` 초기화 | — |
| `modeling(strategy)` | 전략 | `strategy` 설정, `estimator`·`predictions` 초기화 | — |
| `learning(strategy=None)` | (선택) 전략 | `{name: accuracy}` 반환, **상태 저장 안 함** | preprocess (`_require_preprocessed`) |
| `postprocessing(strategy=None)` | (선택) 전략 | train 전체로 `fit` → test `predict`, 0/1 `list[int]` 반환, `strategy`·`estimator`·`predictions` 저장 | preprocess, 전략 선택 |
| `submit(output_path=None)` | (선택) 경로 | `[{"PassengerId", "Survived"}]` 반환, 경로가 있으면 CSV 저장 | `predictions` 존재 |

- `learning()`의 평가 대상: 인자로 받은 전략 → 없으면 `self.strategy` → 없으면 `strategies` 전체.
  **즉 `modeling()` 이후에는 `learning()`이 선택한 전략 하나만 평가한다.**
- 선행 조건 위반은 `RuntimeError`.
- 상태는 계산이 끝난 뒤 한 번에 대입되므로 단계가 예외로 실패하면 이전 상태가 그대로 남는다.
- **[현재]** `modeling(None)`은 타입 힌트와 달리 허용되며 전략 선택을 해제한다 (테스트가 이 동작을 사용).
- **[규칙]** 단계 이름과 순서를 유지한다. 새 단계나 상태를 추가하면 이 표와 테스트를 함께 갱신한다.

## 9. 예측과 Kaggle 제출

- **[현재]** 제출 스크립트: `submit_titanic.py` → `backend/syntax/titanic/submission.csv` 저장.
- 형식: 헤더 `PassengerId,Survived`, 418행, `Survived` ∈ {0, 1} 정수, 행 순서는 `test.csv`의 `PassengerId` 순서.
- `submit()`은 반환과 저장을 한 메서드에서 처리하며(`output_path` 유무로 구분) 별도 검증을 하지 않는다.
- **[규칙]** 제출 전 다음을 확인한다: 행 수 418, ID 집합·순서가 `test.csv`와 일치, 값이 0/1 정수, 헤더 일치.
- **[규칙]** `submission.csv`는 생성물이다. 원본 데이터 폴더(`data/`)에 저장하지 않는다.

## 10. 테스트

### 10.1 실행

```bash
cd backend
python -m pytest syntax/titanic/test_titanic.py
```

- import가 `syntax.`로 시작하므로 `backend` 폴더에서 실행해야 한다 (확인: 9 passed).

### 10.2 현재 테스트 (`test_titanic.py`)

| 테스트 | 검증 내용 |
|---|---|
| `test_titsnic` | 자리표시 (`assert True`) |
| `test_preprocess` | 피처 컬럼, train/label 길이, label ∈ {0,1}, test_ids 길이 |
| `test_learning_before_preprocess_raises` | preprocess 전 `learning()` → `RuntimeError` |
| `test_learning_selected_strategy` | 단일 전략 평가 키·점수 범위 |
| `test_learning_all_strategies` | 전체 평가 키 = 등록 전략, 점수 ∈ [0,1] |
| `test_postprocessing_without_strategy_raises` | 전략 없이 `postprocessing()` → `RuntimeError` |
| `test_postprocessing` | 예측 수, 0/1, `estimator`·`predictions` 저장 |
| `test_score_strategies` | `score_strategies()`: 전략 이름, 정확도 내림차순, 지표 범위, 데이터 크기, 기준선·예측 항목 |
| `test_predict_test` | `predict_test()`: SVM, 418행, 생존+사망 = 418, 미리보기 10행 |

### 10.3 Fixture 규칙

- **[현재]** `service`(module 범위)는 전처리 결과만 공유하는 읽기 전용 fixture다. `modeling()`·`postprocessing()`처럼
  상태를 바꾸는 테스트는 테스트마다 새로 만드는 `fresh_service`를 쓴다. 실행 순서를 바꿔도 통과함을 확인했다.
- **[규칙]** 새 테스트가 상태를 바꾸면 `fresh_service`를 쓰거나 새 `TitanicService`를 만든다. 공유 `service`의 상태를 바꾸지 않는다.

### 10.4 보강할 테스트 (현재 없음)

- `submit()`: 행 수 418, 키·ID 순서, 0/1 값, `output_path` CSV 헤더·행 수 (임시 경로 사용)
- `submit()` 선행 조건(`postprocessing` 전) → `RuntimeError`
- `modeling()` / `preprocess()` 재실행 시 `estimator`·`predictions` 초기화
- `TitanicModel.to_features()`: 결측 Age → 0, 결측 Embarked → 1, 결측 Fare → 3, 미상 호칭 → 0, 경계값(13, 26.0 등)
- `read_csv()` 필수 컬럼 누락 시 `TitanicDataError`
- 기준 성능 회귀 (11장 값과 허용 오차 비교) — 실행 시간이 길면 별도 마커로 분리

## 11. 기준 성능

측정 조건: 7.1, 2026-12-16, Python 3.14.6, scikit-learn 1.9.0, xgboost 3.4.1, pandas 3.0.3.

| 항목 | 기존 기록값 | 현재 실행값 (Accuracy 평균 ± Fold 표준편차) | F1 | ROC-AUC |
|---|---|---|---|---|
| train / test | 891 / 418 | 891×6 / 418×6 | | |
| label 분포 | 0: 549, 1: 342 | 0: 549, 1: 342 | | |
| SVM | 0.8260 | 0.8260 ± 0.0102 | 0.7436 | 0.8572 |
| KNN (미등록) | 기록 없음 | 0.8171 ± 0.0258 | 0.7486 | 0.8435 |
| XGBoost | 0.8159 | 0.8159 ± 0.0149 | 0.7477 | 0.8607 |
| RandomForest | 0.8148 | 0.8148 ± 0.0200 | 0.7473 | 0.8631 |
| LogisticRegression | 0.8137 | 0.8137 ± 0.0107 | 0.7459 | 0.8590 |
| DecisionTree | 0.8059 | 0.8059 ± 0.0253 | 0.7295 | 0.8437 |
| NaiveBayes | 0.6328 | 0.6328 ± 0.0818 | 0.6540 | 0.8265 |
| 기준선: 다수 클래스 | — | 0.6162 | 0.0000 | 0.5000 |
| 기준선: 여성=생존 | — | 0.7868 | | |
| SVM 제출 예측 | — | 생존 132 / 사망 286 | | |
| DecisionTree 예측 | 생존 152 / 사망 266 | 생존 152 / 사망 266 | | |

- 기존 기록값은 모두 현재 실행값과 일치한다. 코드 변경이 없으므로 "변경 후 검증값"은 없다.
- **[규칙]** 피처·전략·전처리·라이브러리 버전을 바꾸면 이 표를 다시 측정한다.
  Accuracy가 0.01 이상 바뀌면 원인을 확인하고 보고한다.

## 12. 실행 방법 (`backend` 폴더 기준)

| 목적 | 명령 |
|---|---|
| 테스트 | `python -m pytest syntax/titanic/test_titanic.py` |
| 제출 파일 생성 | `python -m syntax.titanic.submit_titanic` |
| Kaggle 제출 (CLI) | `kaggle competitions submit -c titanic -f syntax/titanic/submission.csv -m "<설명>"` |

의존성: `backend/requirements.txt` (`scikit-learn`, `pandas`, `xgboost-cpu` 등).

- **[규칙]** XGBoost는 `xgboost-cpu`를 쓴다. `xgboost`는 Linux에서 GPU용 `nvidia-nccl-cu13`(압축 206.6MB)을 함께 설치해
  Vercel 함수 용량 한도(500MB)를 넘겼다 (`LAMBDA_SIZE_EXCEEDED`, 633.62MB). import 이름(`xgboost`)과 점수는 같다.
- **[규칙]** 새 의존성을 추가하면 Vercel 배포 용량에 미치는 영향을 함께 확인한다.
