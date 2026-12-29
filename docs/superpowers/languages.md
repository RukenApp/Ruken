# Ruken's words in other languages

For anyone who writes or reads a translation (plan, Slice 11.6). One language is one set of files: `<code>.ts` beside every `en.ts` in `src/lib/words`, except the folders that stay in English (`staff`, `moneydesk`, `creatordesk`, `helpdesk`, `legal`). A language is all there or not there: `tests/lib/words/translations.test.ts` fails while a folder is missing.

## How Ruken sounds

- Plain and warm, as you'd tell a friend. Someone who has never played a game online understands it the first time.
- Short. English is 360 pixels wide on the smallest phone and yours is too. If a button's word gets long, pick a shorter word, not a smaller idea.
- Say what the line means, not each of its words. "Your turn" is about a game a friend sent you. It isn't about a queue.
- Never say more than the English does. A line about money, safety, age, blocking or deleting an account promises exactly what the English promises: "we try" is not "we will".
- Don't guess whether the reader is a man or a woman. Word the line so that it fits everyone.
- Names, addresses, commands and what people type (`STOP`, `.zip`, `ruken.io`, `npx @ruken/cli`) stay as they are. What a line is handed (a name, a price, a date) goes where your grammar wants it.
- Write a number in digits where English does ("3 reviews" isn't "three reviews"), and money in dollars, never in another currency.
- Numbers go through `countsIn` with your own code, so each gets the form it needs.

| Language | How to speak to someone | Watch for |
|---|---|---|
| Spanish `es` | `tú`, in words all of Latin America and Spain know | `¿…?` and `¡…!` |
| Brazilian Portuguese `pt-BR` | `você` | Brazil's words, not Portugal's (`tela`, `celular`) |
| Japanese `ja` | です・ます, plain and friendly. Leave out あなた | 。and 、; no space between words |
| Korean `ko` | 해요체 | the particle after a name: `님`, a noun or a colon after the name, never `이(가)`; a code someone types to sign in is 인증번호 |
| Simplified Chinese `zh-Hans` | 你, not 您 | ，。？！ full width; no space between words |
| French `fr` | `tu` | a narrow space that doesn't break before `?`, `!`, `:` and `;` |
| Russian `ru` | `вы`, with a small letter | the forms after a number: one, few, many |

## The word list

One word for one thing, everywhere. The test reads this table: a line whose English has the word must have yours, in any of its forms. `/` is between words that are both right. A bracket holds an ending that changes, and any ending will do there: `лент(а)` is also `ленту` and `лент`. A plural in `s`, `es` or `x` needs no bracket.

| English | es | pt-BR | ja | ko | zh-Hans | fr | ru |
|---|---|---|---|---|---|---|---|
| clip | clip | clipe | クリップ | 클립 | 片段 | clip | клип() |
| feed | feed | feed | フィード | 피드 | 推荐 | fil | лент(а) |
| maker | autor / autora | autor / autora | 制作者 | 제작자 | 制作者 | auteur / autrice | автор / автор(ы) |
| creator | creador() | criador() | クリエイター | 크리에이터 | 创作者 | créat(eur) | блогер() |
| player | jugador() | jogador() | プレイヤー | 플레이어 | 玩家 | joueu(r) | игрок() |
| studio | estudio | estúdio | スタジオ | 스튜디오 | 工作室 | studio | студи(я) |
| fan | fan | fã | ファン | 팬 | 粉丝 | fan | фанат() / фан-клип() |
| friend | amig(o) | amig(o) | フレンド | 친구 | 好友 | ami / amie | друг / друга / другу / другом / друге / друз(ья) |
| review | reseña | avaliaç(ão) | レビュー | 리뷰 | 评价 | avis | отзыв() |
| achievement | logro | conquista | 実績 | 업적 | 成就 | succès | достижени(е) |
| wishlist | lista de deseos | lista de desejos | ほしいものリスト | 위시리스트 | 愿望单 | liste de souhaits | спис(ок) желаний |
| repost | repost() | repost() | リポスト | 리포스트 | 转发 | repost() | репост() |
| playtester | tester | testador() | テストプレイヤー | 플레이테스터 | 测试者 | testeu(r) | тестировщик() |
| membership | membresía | assinatura | メンバーシップ | 멤버십 | 会员 | abonnement | подписк(а) / подписок |
| payday | día de pago | dia de pagamento | 支払日 | 지급일 / 지급 | 付款日 | jour de paiement | день выплат(ы) / дн(я) выплат(ы) |

These too, but English uses the same words for other things, so the test leaves them to the readers.

| English | es | pt-BR | ja | ko | zh-Hans | fr | ru |
|---|---|---|---|---|---|---|---|
| Your turn (games friends sent you) | Te toca | Sua vez | あなたの番 | 내 차례 | 轮到你了 | À toi | Ваш ход |
| Fresh (the newest clips) | Nuevo | Novidades | 新着 | 최신 | 最新 | Nouveau | Новое |
| follow | seguir | seguir | フォロー | 팔로우 | 关注 | suivre | отслеживать (подписка is what someone pays for) |
| like | me gusta | curtir | いいね | 좋아요 | 赞 | j'aime | нравится |
| talk (about a game) | conversación | conversa | トーク | 토론 | 讨论 | discussion | обсуждение |
| member (anyone with an account) | miembro | membro | メンバー | 회원 | 用户 | membre | участник |
| playtest (before a game is out) | prueba | teste | テストプレイ | 플레이테스트 | 测试 | test | тест |
| try (a game, before buying) | probar | experimentar | おためし | 체험 | 试玩 | essayer | попробовать |
| store | tienda | loja | ストア | 스토어 | 商店 | boutique | магазин |
| stream | transmisión | transmissão | 配信 | 방송 | 直播 | direct | стрим |
| pool (the makers' share of memberships) | fondo | fundo | 分配プール | 기금 | 分成池 | cagnotte | фонд |
| report | denunciar | denunciar | 通報 | 신고 | 举报 | signaler | пожаловаться |
| block | bloquear | bloquear | ブロック | 차단 | 拉黑 | bloquer | заблокировать |
| mute | silenciar | silenciar | ミュート | 뮤트 | 屏蔽 | masquer | скрыть |

## When the test is wrong about a line

Some lines it fails are right: "Notifications" is French too, and "day or night" is `24時間`. Add the line to `FINE` in `tests/support/fine-lines.ts` with the part of the complaint that is wrong and a reason a reader can check. Everything else about the line is still tested.
