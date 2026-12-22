---
name: dequus-clean
description: "사용자가 만든 backend/ 아래 기능 폴더에 헥사고날 + 클린 + DDD 구조(폴더, 모든 폴더의 __init__.py, 기본 클래스 파일)를 만든다"
disable-model-invocation: true
---

사용자가 먼저 만든 기능 폴더에 헥사고날 + 클린 아키텍처 + DDD 뼈대를 만든다.
구조는 `backend/spokes/workspace/titanic`을 기준으로 한다. 실제 생성은 `scripts/scaffold.py`가 한다.

### 사용법
```
/dequus-clean <backend 아래 기능 폴더 경로>
예) /dequus-clean backend/spokes/abc
```
입력: `$ARGUMENTS`
- 경로가 없으면 만들기 전에 질문한다. 임의로 정하지 않는다.
- 폴더는 사용자가 먼저 만든다. 없으면 스크립트가 오류를 내고, 대신 만들지 않는다.
- 폴더 이름이 기능 이름이 된다. 영어 snake_case여야 한다 (예: `abc`, `crime_rate`).

### 실행
프로젝트 루트(`.git`이 있는 폴더)에서 실행한다.
```
python .claude/skills/dequus-clean/scripts/scaffold.py --target <경로>
```
- `tests/`는 기본으로 만들지 않는다. 테스트할 것이 있을 때만 `--tests`를 붙여 만든다.
- 출력의 `CREATED`(새로 만든 파일)와 `SKIPPED`(이미 있어서 건드리지 않은 파일)를 그대로 보고한다.
- `ERROR`가 나오면 아무것도 만들지 않은 상태다. 오류 내용을 알리고 멈춘다. 스크립트나 폴더를 고쳐서 우회하지 않는다.

### 생성 결과 (`abc` 예시)
```
backend/spokes/abc/
├── adapter/
│   ├── inbound/
│   │   ├── agent/        abc_agent_controller.py, abc_agent_keywords.py, abc_agent_presenter.py
│   │   ├── api/v1/
│   │   │   ├── presenter/   abc_presenter.py
│   │   │   ├── router/      abc_router.py
│   │   │   ├── schema/      abc_schema.py
│   │   │   └── view_model/  abc_view_model.py
│   │   ├── grpc/
│   │   └── websocket/
│   └── outbound/
│       ├── mapper/        abc_mapper.py
│       ├── orm/           abc_orm.py
│       └── repositories/  supabase_abc_repository.py
├── domain/
│   ├── constants/
│   ├── entities/          abc_entity.py
│   ├── strategies/
│   └── vos/
├── use_cases/
│   ├── dtos/              abc_dto.py, abc_input_dto.py, abc_output_dto.py
│   ├── interactor/        abc_interactor.py
│   └── ports/             abc_input_port.py, abc_output_port.py, abc_repository_port.py
│       ├── input/         abc_use_case.py
│       └── output/
└── tests/                 (--tests를 붙였을 때만)
```
- **`__init__.py`**: 위의 모든 폴더에 빈 파일로 만든다. 대상 폴더 자신과, `backend/`와 대상 사이의 상위 폴더(예: `backend/spokes/`)에도 없으면 만든다. `backend/` 자체와 `data` 폴더에는 만들지 않는다.
- **기본 클래스**: `__init__.py`가 아닌 파일에는 파일 이름을 PascalCase로 바꾼 클래스와 빈 생성자만 둔다.
  약어도 첫 글자만 대문자로 쓴다 (`abc_dto.py` → `AbcDto`, `cctv_router.py` → `CctvRouter`).
  ```python
  class AbcDto:
      def __init__(self):
          pass
  ```
- 빈 폴더(`grpc`, `websocket`, `constants`, `strategies`, `vos`, `ports/output`, 만든 경우의 `tests`)는 기능마다 내용이 달라서 `__init__.py`만 둔다.

## 필수 규칙 (MUST)
- 이미 있는 파일은 덮어쓰지 않는다. 스크립트는 없는 파일만 만든다.
- `backend/main.py` 라우터 등록, 데이터 폴더, `.gitignore`는 건드리지 않는다. 필요하면 따로 요청받는다.
- 생성된 클래스에 요청받지 않은 메서드나 로직을 추가하지 않는다.
- **`data/`, `tests/`는 필요할 때만 만든다.** 데이터셋이 없으면 `data/`를 만들지 않고, 테스트할 것이 없으면 `tests/`를 만들지 않는다 (`--tests`를 붙이지 않는다).
  필요한지 판단이 서지 않으면 만들기 전에 사용자에게 묻는다. 이미 있는 `data/`, `tests/`는 지우지 않는다.

### 검증
1. 같은 명령을 한 번 더 실행해 모두 `SKIPPED`인지 확인한다 (두 번 실행해도 안전한지).
2. 만든 `.py` 파일이 모두 문법 오류 없이 import되는지 확인한다.
3. 만든 파일 수와 검증 결과를 보고한다. 확인하지 못한 항목은 사유와 함께 적는다.
