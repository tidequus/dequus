---
name: dequus-refactoring
description: "backend/ 아래 기존 MVC 기능 폴더(controller·model·service·data)를 헥사고날 + 클린 + DDD 구조로 옮긴다. dequus-clean 스캐폴드를 먼저 만들고 파일을 계층별로 이동한다"
disable-model-invocation: true
---

기존 MVC 기능 폴더를 헥사고날 + 클린 아키텍처 + DDD 구조로 바꾼다.
뼈대는 `dequus-clean` 스킬로 만들고, 기존 파일은 `scripts/refactor.py`로 계층별 폴더에 옮긴다.
옮기는 위치는 이미 전환을 마친 `backend/spokes/workspace/seoul`을 기준으로 한다.

### 사용법
```
/dequus-refactoring <backend 아래 기능 폴더 경로>
예) /dequus-refactoring backend/seoul
```
입력: `$ARGUMENTS`
- 경로가 없으면 질문한다. 임의로 정하지 않는다.
- 폴더 이름은 영어 snake_case여야 한다. 폴더를 다른 위치로 옮기거나 이름을 바꾸지 않는다.

### 이동 규칙 (`scripts/refactor.py`의 `MOVES`)

| 기존 폴더 | 새 위치 |
|---|---|
| `controller/` | `adapter/inbound/api/v1/controller/` |
| `router/`, `schema/` | `adapter/inbound/api/v1/router/`, `.../schema/` |
| `repository/`, `repositories/` | `adapter/outbound/repositories/` |
| `model/` | `domain/model/` |
| `builder/`, `handler/` | `domain/builder/`, `domain/handler/` |
| `strategy/`, `strategies/` | `domain/strategies/` |
| `service/` | `use_cases/service/` |
| 기능 폴더 바로 아래 `test_*.py` | `tests/` (옮길 파일이 있을 때만 만든다) |
| `data/` | 그대로 둔다 (titanic·seoul과 같다) |

- 표에 없는 폴더·파일은 `UNMAPPED`로 보고하고 옮기지 않는다. 위치는 사용자에게 묻는다.
- 옮길 곳에 같은 이름의 파일이 있으면 아무것도 옮기지 않고 `ERROR`로 멈춘다. 덮어쓰지 않는다.
- 옮긴 뒤 `__init__.py`와 캐시만 남은 기존 폴더(`controller/` 등)는 지운다. 다른 파일이 남아 있으면 지우지 않는다.

### 작업 순서
프로젝트 루트(`.git`이 있는 폴더)에서 실행한다.

1. **상태 확인**: `git status --short <경로>`로 대상 파일이 커밋되지 않았는지(`??`, ` M`) 확인한다.
   커밋되지 않은 파일은 옮긴 뒤 git으로 되돌릴 수 없으므로 보고에 적는다.
2. **뼈대 생성**: `dequus-clean` 스크립트를 실행한다. 이미 있는 파일은 건드리지 않는다.
   `--tests`는 붙이지 않는다. `tests/`는 4단계에서 옮길 `test_*.py`가 있을 때만 `refactor.py`가 만든다.
   ```
   python .claude/skills/dequus-clean/scripts/scaffold.py --target <경로>
   ```
3. **이동 계획**: `--apply` 없이 실행해 `MOVE`·`UNMAPPED` 목록을 사용자에게 보여 주고, 옮겨도 되는지 확인을 받는다.
   ```
   python .claude/skills/dequus-refactoring/scripts/refactor.py --target <경로>
   ```
4. **이동**: 확인을 받은 뒤 `--apply`로 실행한다. 출력의 `MOVE`, `CREATED`, `REMOVED`를 그대로 보고한다.
5. **경로 수정**: 출력의 `REVIEW` 줄을 하나씩 확인해 새 위치에 맞게 고친다. 경로 문자열만 고치고 로직은 바꾸지 않는다.
   - **상대 import** (`from ..model.x import`): 옮긴 뒤 폴더 깊이에 맞게 점 개수를 다시 계산한다.
     예) `use_cases/service/` → `domain/model/`은 `from ...domain.model.x import`.
   - **절대 import** (`from seoul.service.x import`): 새 경로로 바꾼다. 예) `from seoul.use_cases.service.x import`.
     `backend/main.py`의 등록 줄도 `REVIEW`에 나오면 함께 고친다 (`try`는 `spokes...`/`seoul...`, `except`는 `backend....`).
   - **파일 경로** (`Path(__file__).parent.parent`, `parents[N]`): 원래 가리키던 폴더(`data/`, `backend/.env`)를 새 위치에서도 가리키게 고친다.
     예) `domain/model/x.py`에서 기능 폴더의 `data/`는 `Path(__file__).resolve().parents[2] / "data"`.
6. **검증**: 아래 "검증"을 실행한다.

## 필수 규칙 (MUST)
- 파일 내용은 경로(import, `Path`)만 고친다. 클래스 이름, 로직, API 필드명은 바꾸지 않는다.
- 데이터 파일을 옮기거나 지우지 않는다. `.gitignore`는 건드리지 않는다. 데이터 경로가 바뀌어 `.gitignore` 예외가 필요하면 보고에 적는다.
- `ERROR`가 나오면 스크립트나 폴더를 고쳐서 우회하지 않는다. 원인을 알리고 멈춘다.
- 새로 만드는 `.py` 파일은 `dequus-clean`과 같이 파일 이름의 PascalCase 클래스와 빈 생성자만 둔다.
- **`data/`, `tests/`는 필요할 때만 만든다.** 데이터셋이 없으면 `data/`를 만들지 않고, 테스트할 것(`test_*.py`)이 없으면 `tests/`를 만들지 않는다.
  이미 있는 `data/`, `tests/`는 지우지 않는다.

### 검증
1. `REVIEW`에 나온 줄을 모두 처리했는지 확인한다. `refactor.py`를 다시 실행하면 옮길 파일이 0개여야 한다.
2. 옮긴 모든 `.py` 모듈이 import되는지 `backend/` 기준으로 확인한다 (`python -c "import <패키지 경로>"`).
3. 데이터 경로가 가리키는 파일이 실제로 있는지 확인한다.
4. `tests/`가 있으면 테스트를 실행한다 (없으면 테스트할 것이 없어 실행하지 않았다고 보고한다). 네트워크나 API 키가 필요한 테스트(`live` 등)는 제외하고, 제외했다고 보고한다.
5. 기능이 `backend/main.py`에 등록되어 있으면 `dequus-backend` 스킬 규칙으로 서버를 띄워 해당 API를 호출한다.
   등록되어 있지 않으면 서버 검증은 하지 않았다고 보고한다.
6. 옮긴 파일, 고친 줄, 검증 결과, 확인하지 못한 항목을 사유와 함께 보고한다.
