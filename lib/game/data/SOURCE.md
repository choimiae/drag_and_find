# 단어 수집용 어휘 자료

자료는 국립국어원의 한국어기초사전 2026년 11월 19일 전체 JSON 배포본에서 추렸다. 한글 두 음절의 명사 표제와 세 번째 미션에 맞는 세 음절 명사 표제의 어휘와 항목 번호를 추출했다. 같은 표기는 가장 작은 항목 번호로 합쳤다. 미션 데이터에는 해당 항목의 뜻풀이와 뜻마다 첫 번째 문장형 예문을 넣었다.

- 출처: [국립국어원 한국어기초사전 전체 내려받기](https://krdict.korean.go.kr/download/downloadPopup)
- 라이선스: [국립국어원 저작권 정책](https://krdict.korean.go.kr/kor/kboardPolicy/copyRightTermsInfo) · [CC BY-SA 2.0 대한민국](https://creativecommons.org/licenses/by-sa/2.0/kr/)
- 배포 자료: [lexicon.json](lexicon.json)과 [meanings.json](meanings.json)은 같은 CC BY-SA 2.0 대한민국 라이선스를 적용한다.
- 추출 결과는 13,693개, JSON 287,896바이트다. 두 글자 `ㄱㅈ` 274개와 `ㅅㄱ` 209개, 세 글자 `ㅇㄱㄱ` 18개를 미션에서 사용한다. 자료가 명사로 분류한 `기상` 같은 전문 용어와 `서울`, `부산` 같은 고유명사도 포함된다.
- 뜻풀이 데이터는 미션 표제어 501개의 뜻풀이 635개와 문장형 예문 631개를 담으며 JSON 140,000바이트다.

```sh
python3 scripts/build-game-lexicon.py <사전-전체-JSON.zip> lib/game/data/lexicon.json --meanings lib/game/data/meanings.json --mission ㄱㅈ --mission ㅅㄱ --mission ㅇㄱㄱ
```

## 미션 후보 확인

| 미션 | 실제 기사에서 선택할 수 있는 어휘 | 다른 글에서 가져와 조합하는 예 |
| --- | --- | --- |
| ㄱㅈ | 경제, 기자, 가족, 기준. [연합뉴스](https://www.yna.co.kr/view/AKR20250219068900002) | 기획에서 `기`, 자문에서 `자`를 가져와 `기자`. [연합뉴스](https://www.yna.co.kr/view/AKR20250219068900002) |
| ㅅㄱ | 시간, 성공, 습관, 생각. [매경이코노미](https://www.mk.co.kr/news/economy/5904719) · [브런치](https://brunch.co.kr/brunchbook/growth1) | 성장에서 `성`, 공부에서 `공`을 가져와 `성공`. [정책브리핑](https://www.korea.kr/news/policyNewsView.do?newsId=148968126) · [브런치](https://brunch.co.kr/brunchbook/earlymorning) |

기사 표본은 미션의 수집 가능성을 빠르게 살피는 데 사용했다. 붙여 쓴 글에서는 어휘 부분만 정확히 선택해야 한다.

세 번째 미션의 표제어는 사전 배포본에서 확인했다. `애국가`, `야구공`, `양고기`, `여객기`, `열기구`, `유기견`을 수집할 수 있다.
