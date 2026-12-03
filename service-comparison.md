# 유사 서비스와 긴하루의 설계

2026년 12월 4일 공식 도움말을 확인했습니다. 서비스 전체의 기능 유무를 단정하지 않고, 아래 문서가 설명하는 동작을 비교합니다.

| 비교 과제 | 공식 자료에서 확인한 동작 | 긴하루의 구현과 선택 이유 | 남은 한계 |
|---|---|---|---|
| 건강 관련 근황의 공개 범위 | CaringBridge는 공개·준공개·비공개 수준을 제공하며 비공개 페이지는 방문 요청을 승인받아 접근 | 소셜은 로그인 회원에게 공개하고, 돌봄은 수락한 환자·보호자 한 쌍에만 제공. 연결 후 생활 신호·대화·일정을 양쪽 동의로 열람 | 그룹 돌봄과 여러 보호자 지원은 없음. 운영자는 원본 시트에 접근 가능 |
| 도움의 일정 조율 | Lotsa Helping Hands의 Help Calendar는 도움이 필요한 활동에 지원하고 날짜가 가까워지면 이메일 알림을 받는 흐름 | 긴하루는 한 쌍이 면회 등 일정을 추가·수정·취소. 변경 전후 내용과 앱 내 알림을 제공 | 지원자 배정·역할 분담·이메일 안내는 구현하지 않음 |
| 대화방 접근 권한 | Discord는 역할과 채널별 View Channel 권한으로 특정 역할의 접근을 제어 | 공개 채팅은 방 참여 여부, 돌봄 대화는 현재 연결과 양쪽 공유 동의를 서버에서 검사 | 공개 방은 로그인 회원이 참여할 수 있음. 역할별 운영·세분화된 초대방은 없음 |
| 소셜과 돌봄 사이 이동 | 위 문서는 각각 페이지 공개, 도움 일정, 대화 권한을 중심으로 설명 | 긴하루는 홈에서 오늘 일정·참여 방·인기글을 보고 네 메뉴로 이동. 자신의 입원 경험을 유머로 공유하는 상황과 보호자에게 상태를 알리는 상황을 같은 앱에서 지원 | 메뉴 통합이 실제 과제 시간을 줄이는지는 사용자 시험으로 확인 필요 |

자료와 구현 근거

- CaringBridge의 페이지 공개 설정과 비공개 접근 승인. [Page Settings](https://caringbridge.my.site.com/help/s/topic/0TOPV0000000kMI4AY/page-settings) · [Private Privacy](https://caringbridge.my.site.com/help/s/article/What-is-the-Private-Privacy-setting-on-CaringBridge)
- Lotsa Helping Hands의 활동 지원과 이메일 안내. [Getting Started for Members](https://www.lotsahelpinghands.com/help/help_pe_intro_members.html)
- Discord의 역할과 비공개 채널 권한. [Discord Roles and Permissions](https://support.discord.com/hc/en-us/articles/214836687-Discord-Roles-and-Permissions)
- 긴하루의 실제 구현. [서버 조회·쓰기](../src/server/features.gs) · [공유·신고·복구](../src/server/controls.gs) · [홈](../src/ui/Home.jsx) · [돌봄](../src/ui/Care.jsx)

## 이 비교로 정한 방향

긴하루는 자신이 말하고 싶은 주제와 전달 대상을 고르는 흐름을 중심으로 설계했습니다. 공개 소셜에서는 같은 경험을 글로 나누고 돌봄에서는 한 번의 상태 선택으로 상대에게 의사를 전달합니다. 두 사람이 모두 허용한 기록만 공유하고, 연결을 해제하면 서버도 과거 기록 읽기를 거절합니다. 이런 조합의 적합성과 유머가 주는 편안함은 다음 사용자 조사에서 검증할 질문입니다. 경쟁 서비스보다 편견을 더 줄인다는 결과는 아직 없습니다.
