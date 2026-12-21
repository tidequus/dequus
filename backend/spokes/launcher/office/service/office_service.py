TITLE = "TIDEQUUS 용마 사무실"
MOTTO = "말이 달려 모으고, 용이 엮어 답한다"

# 부서와 에이전트 명단. 아직 DB가 없어 상수로 둔다.
# 순서가 화면 배치 순서다: 리서치·영업·공학(위), 데이터·개발(가운데 줄), 크리에이티브·운영(아래).
DEPARTMENTS = (
    ("research", "리서치실", "orange", (
        ("web_search", "웹 검색"),
        ("paper_reader", "논문 리더"),
        ("patent_trademark", "특허·상표"),
        ("news_monitor", "뉴스 감시"),
        ("market_research", "시장 조사"),
    )),
    ("sales", "영업실", "violet", (
        ("customer_analysis", "고객 분석"),
        ("quote_calculation", "견적 계산"),
        ("proposal", "제안서"),
        ("competitor_comparison", "경쟁사 비교"),
        ("mail_manager", "메일 관리자"),
    )),
    ("engineering", "공학실", "emerald", (
        ("electric_machine_analysis", "전기 머신 해석"),
        ("rectifier_design", "정류기 설계"),
        ("numerical_calculation", "수치 계산"),
        ("drawing_reading", "도면 판독"),
    )),
    ("data", "데이터실", "blue", (
        ("data_cleaning", "데이터 정제"),
        ("visualization", "시각화"),
        ("prediction_model", "예측 모델"),
        ("map_analysis", "지도 분석"),
    )),
    ("development", "개발실", "coral", (
        ("frontend", "프론트엔드"),
        ("backend", "백엔드"),
        ("app_development", "앱 개발"),
        ("testing", "테스트"),
        ("deployment", "배포"),
    )),
    ("creative", "크리에이티브실", "pink", (
        ("design", "디자인"),
        ("saju_reading", "사주 풀이"),
        ("copywriter", "카피라이터"),
        ("translation", "번역"),
    )),
    ("operations", "운영실", "amber", (
        ("schedule_assistant", "일정 비서"),
        ("mail_sorting", "메일 정리"),
        ("security_monitor", "보안 감시"),
        ("cost_management", "비용 관리"),
    )),
)

INFRASTRUCTURE = (
    ("records", "기록실", "PostgreSQL"),
    ("ai_server", "AI 서버", "AWS"),
    ("api_gateway", "API 창구", "FastAPI"),
    ("field_app", "현장 앱", "Flutter"),
)


class OfficeService:
    """멀티 에이전트 사무실(총괄·부서·에이전트·인프라) 구성을 화면용 응답으로 만든다."""

    def __init__(self):
        pass

    def get_office(self) -> dict:
        departments = [
            {
                "key": key,
                "name": name,
                "color": color,
                "agents": [{"key": agent_key, "name": agent_name} for agent_key, agent_name in agents],
            }
            for key, name, color, agents in DEPARTMENTS
        ]
        agent_count = sum(len(department["agents"]) for department in departments)
        return {
            "title": TITLE,
            "motto": MOTTO,
            "summary": {
                "commander_count": 1,
                "department_count": len(departments),
                "agent_count": agent_count,
                "infrastructure_count": len(INFRASTRUCTURE),
            },
            "commander": {"name": "용마 · 총괄", "description": f"에이전트 {agent_count}명 지휘"},
            "departments": departments,
            "infrastructure": [
                {"key": key, "name": name, "technology": technology} for key, name, technology in INFRASTRUCTURE
            ],
        }
