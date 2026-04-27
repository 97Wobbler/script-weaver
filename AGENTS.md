# AGENTS.md

## ZEP Quiz Script Weaver Master Plan

이 프로젝트에서 ZEP Quiz 연동 작업을 진행할 때는 아래 문서를 기준으로 삼는다.

- Master plan: `docs/03-implementation/zep-quiz-script-weaver-master-plan.md`
- Progress tracker: `docs/03-implementation/zep-quiz-script-weaver-progress.yaml`
- Deprecated background report: `docs/archive/reports/dialogue-pipeline-compatibility-report-2026-04-26.md`

## Progress Tracking Rule

ZEP Quiz 연동 계획의 작업을 완료하거나, 진행 중으로 전환하거나, 막히거나, 범위에서 제외할 때는 반드시 `docs/03-implementation/zep-quiz-script-weaver-progress.yaml`을 함께 업데이트한다.

업데이트할 내용:

- 해당 item의 `status`
- 필요 시 `completed_at`, `notes`, `evidence`
- 검증을 수행했다면 검증 명령 또는 확인 결과
- 진행 방향이 바뀌었다면 `activity_log`

작업 커밋에는 구현/문서 변경과 진행 YAML 변경을 함께 포함한다. 단, 계획 자체를 정정하는 커밋은 master plan과 progress tracker를 같은 커밋에서 정합성 있게 수정한다.
