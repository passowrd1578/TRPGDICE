# TRPG Dice Maker

TRPG 세션에서 사용할 주사위 조합을 만들고, 저장하고, 다시 꺼내 쓸 수 있는 웹앱의 기본 골격입니다.

## 시작하기

```bash
npm install
copy .env.example .env
npm run prisma:push
npm run prisma:generate
npm run dev
```

## 기본 구조

- `src/app`: Next.js App Router 페이지
- `src/app/api/users/route.ts`: Prisma 연결 확인용 기본 API
- `src/lib/db.ts`: Prisma Client 싱글톤
- `prisma/schema.prisma`: SQLite 기반 기본 데이터 모델

## 다음 추천 작업

1. 실제 주사위 표현식 파서 정의
2. 저장 가능한 주사위 프리셋 CRUD 연결
3. 세션 로그 또는 최근 굴림 기록 UI 추가
4. 인증 필요 여부 결정 후 사용자 흐름 확정
