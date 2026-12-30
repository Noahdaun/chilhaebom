# 칠해봄
다녀온 곳을 칠해 가는 나만의 세계 여행 지도.

- 실행: `npm run dev` 후 http://localhost:5173
- 검사: `npm test` / 배포용 파일 만들기: `npm run build` (`dist/`)
- 지도 데이터 다시 만들기: `npm run data` (원본은 `data-raw/`에 필요)

## 기기 간 동기화 켜기
1. 칠해봄 전용 Supabase 프로젝트를 만든다.
2. SQL Editor에서 `supabase/setup.sql`을 실행한다.
3. `.env.example`을 `.env.local`로 복사하고 프로젝트 주소와 공개(anon/publishable) 키를 넣는다. `service_role` 키는 절대 넣지 않는다.
4. Supabase의 Authentication > Users에서 내 계정을 직접 추가하고(Auto Confirm 켜기), 새 가입은 꺼 둔다. 앱의 설정에서 그 계정으로 로그인한다.

## 데이터 출처
경계 Natural Earth(퍼블릭 도메인), 도시 GeoNames(CC BY 4.0)
