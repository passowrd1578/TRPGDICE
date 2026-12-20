# TRPGDICE

TRPG 판정식을 만들고 주사위를 굴리며 프리셋을 저장하는 웹 도구.

**[테스트 미리보기 (GitHub Pages)](https://passowrd1578.github.io/TRPGDICE/)**

## 지원 기능

- 주사위: `NdM` 또는 `dM` (예: `2d6 + 1d4`).
- 상수, 능력치 변수, 괄호, 사칙연산: `(2d6 + STR) * 2`.
- 성공/실패 판정: `1d100 <= SAN`, `1d20 + DEX >= 15`.
- 개별 주사위 눈과 그룹 합계, 최종 합계 표시.
- Three.js + cannon-es 3D 트레이: d4/d6/d8/d10/d12/d20 및 d100(십의 자리·일의 자리 두 모형). 중력, 주사위 상호 충돌, 바닥/벽 충돌, 회전 및 정지.
- 연산값은 Web Crypto로 결정하며, 물리 궤적을 먼저 시뮬레이션해 실제 착지한 면(또는 d4의 꼭짓점)에 해당 값을 배치한 뒤 재생합니다. 결과는 정지 후 공개됩니다.
- 최대 24개 모형을 동시 표시하며 비표준 주사위와 한도를 넘는 주사위도 결과 목록에서 개별 값을 확인할 수 있습니다. WebGL을 사용할 수 없으면 동일한 물리 데이터를 Canvas 2D에 3차원 투영하여 애니메이션을 유지합니다. Canvas도 사용할 수 없는 경우 숫자 결과를 표시합니다.
- 프리셋 저장, 불러오기, 수정, 삭제 및 최근 50개 굴림 기록.
- 브라우저 Web Crypto 기반 균등 주사위 굴림. 표현식당 최대 1,000개 주사위, 주사위당 1,000,000면.

프리셋과 기록은 브라우저 localStorage에만 저장됩니다. 계정/다른 기기 간 동기화는 아직 없습니다.

## 실행

```bash
npm ci
npm run dev
```

http://localhost:3000 에 접속합니다. 기존 Prisma SQLite 사용자 API를 이용하려면 `.env.example`을 `.env`로 복사하고 `npm run prisma:push`를 실행하세요.

## 테스트

Node.js 24 이상:

```bash
node --test tests/*.test.mjs
```

GitHub Pages는 정적 호스팅이므로 배포 워크플로에서 기존 사용자 API를 빌드 작업 디렉터리에서만 제외하고 Next.js 정적 export를 사용합니다. 원본 SQLite/Prisma 코드는 보존합니다. Pages 설정은 GitHub Actions 소스로 지정하세요.
