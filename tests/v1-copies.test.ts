// Byte-for-byte copies from V1 at fc1b05c37a8d881c2c0ed75fd501446e98122d1b.
// cloudflare/encoder/Dockerfile pins the encoder image while ladder.ts and server.ts moved to MP4 (tested in
// tests/cloudflare/encoder-ladder.test.ts). prisma.config.ts and prisma/ pin the database, including 31 migrations
// already applied on Neon; later migrations get their own review. The clock, random and ranker files are the PRIVATE contract,
// type-checked by the private Worker at these exact paths.
import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const FROM_V1: [string, string][] = [
  ["packages/ruken/README.md", "6eac29bc9b62cc3c5403f311294d6655640a59542f6a88ae23180933a724faed"],
  ["packages/ruken/bin.js", "c59ba697c6c309899c11bc68b6093e7f3b37125e2a9cef79d7d942f8d110e1e1"],
  ["packages/ruken/cli.js", "ec09dd9bfee1e4af217a7db4e1c38baa981a09c442642b32b5c33000411a2fda"],
  ["packages/ruken/commands/account.js", "f2a2e9626db54970c328b7242af62a7f38eff990873de5546e196cff0ea924a0"],
  ["packages/ruken/commands/games.js", "0de4cc79c60c79f5be24228d15c2a8594b112b4f6bb57a00ce7cd2891ceda06f"],
  ["packages/ruken/commands/github.js", "05b39f73afe837755a5e426b0421f9c9e32c7c29a14009c55dd65ee1b5bb4737"],
  ["packages/ruken/commands/page.js", "033e9fa14a0c7189923658f93f5b006714dcd20ec8b2797e5a73d6b4b9911867"],
  ["packages/ruken/lib/ask.js", "73c1f78415cfc7cbde1e4994cd20c53d39dcecc52a71bbe616e05ba13afb9799"],
  ["packages/ruken/lib/say.js", "77aabb41b088637a6af57779ff8926782de80f9025d0b395ef8799fd3b757499"],
  ["packages/ruken/lib/settings.js", "868388dbb904c032d58f71f8be9104ca2eb0d647ac73b8c61bdd6422e9d2402c"],
  ["packages/ruken/lib/told.js", "2bacdc8d48f13c1ffe8b02da0946178994dbea15c22751c0ce48b14854f9c820"],
  ["packages/ruken/lib/types.js", "2d8db0928d438e02d6766ed429d09ee46d8afcded68c6944c2e1aba54f51beb1"],
  ["packages/ruken/package.json", "19d013e09c8f3543d56d55260e5deb8b800e5e3e043c275ca0adc310110d1c5a"],
  ["packages/ruken/parity/account.json", "788d4c6dd0d5c3204355b20ff15ea0269bbea05d5db799010031a485a440da52"],
  ["packages/ruken/parity/games.json", "1b2a724afc89d3540f4ef9f1f9320f6670993a90d1381e15a26453cdab621ace"],
  ["packages/ruken/parity/github.json", "00eee765eac6efa04d5ed8b54e55089ca898a0c59d3328e77f6c9f4a9a5366da"],
  ["packages/ruken/parity/not-carried.json", "4602bbf12bf17aef10e7489851aca078bd46d6670e089c03819da03d9d6c1c61"],
  ["packages/ruken/parity/page.json", "48dece9799c3c5966c44417486adbb5ef5966ebe539d0887b4c9974190752885"],
  ["packages/ruken/words/account.js", "b4519f3cc3dd50e813a6001f4d904dc9baff2de496adadd2d4bcf9330813582c"],
  ["packages/ruken/words/agreement.js", "f53b513fb4a471bec659b7af136a9b5e763babcea0bf4bfb2c985f1c65ce9267"],
  ["packages/ruken/words/games.js", "e0169a588719a6b7df54fddae54fb3210fbc40e96bbae2412af024d86801279d"],
  ["packages/ruken/words/general.js", "af3c7779ae19063fdcf81a696bf8598a2fd0cfa0baaad65a8220e2e5fe4b50a4"],
  ["packages/ruken/words/github.js", "46ac496800e558eeb778acab504b008222d818f39ddfaead70e85586814c9a4a"],
  ["packages/ruken/words/page.js", "49d59ca1ba969b3610e7e6b88ca89e3a7825ffa8e68e89953af6066bc9995704"],
  ["packages/ruken/words/prefix.js", "61e621033947559280bb84a9d599dd5263067c12108f46f97ecbb9e576f6040b"],
  ["cloudflare/encoder/Dockerfile", "cc2d72d08f71760d8e62afe781046402f22a74ce66e3abfac1f41f549e4b7f02"],
  ["prisma.config.ts", "457558b80c91e1287129a75360ca4125ba48c4b637b67613e922708684c52122"],
  ["prisma/migrations/20261113220000_accounts/migration.sql", "7d48e499a82b2c7c2ac5a6b8213d9ce5c3e50268ba3615f5c9c0dfdeb3b27896"],
  ["prisma/migrations/20261113230000_membership/migration.sql", "398e4255914c7d9d6902592d995450e81bb2ec2d698f424cc432a87275956326"],
  ["prisma/migrations/20261114030000_games/migration.sql", "bf3f35feb5de46ecebc65058f4a06f373ea3b943d485559b33172b5beb8abaf2"],
  ["prisma/migrations/20261114080000_github_connection/migration.sql", "5677b66752c2ab073902583cefcff62a5d4e77a668b06729384a8eaa91b51a78"],
  ["prisma/migrations/20261114083000_play/migration.sql", "51355e28ee597a732aee1246665c1aac978efaf38a860f201b1fa790ce448bcf"],
  ["prisma/migrations/20261114091000_review/migration.sql", "cec10f0a9c4fe45db2af538f27b07080ee7e9713e37431ef515c6bb62af4ddff"],
  ["prisma/migrations/20261114120000_pages/migration.sql", "b5369cfc9689c25918b4588902ddef3669fa46a916637f6f6e2bec38e5d10c77"],
  ["prisma/migrations/20261114130000_wishlist/migration.sql", "a4070a89243da9d3e26873bb9d116bda63c017177e61deb7450bb2d0f9f12991"],
  ["prisma/migrations/20261114140000_ledger/migration.sql", "c99a34566b81dd6f006fc6c313589fbd6a91b419b46f8aeaf3c3dc4cfe9c385f"],
  ["prisma/migrations/20261114150000_money_facts/migration.sql", "9449a0a4e54fe8af50fa92bb6ee18a3de5a7d3ad8c4f47e9e30dffcedbfe6b69"],
  ["prisma/migrations/20261114160000_fee_run_retry/migration.sql", "79f19b5baa3f593912fd7795fb2f3858623d9e82570773aff454e24ea2f8c6f9"],
  ["prisma/migrations/20261114170000_statements/migration.sql", "17b36670d20aa2a7a0143b95ffb0ca905a821e83e2f4f9b8f47a2db9faec6edf"],
  ["prisma/migrations/20261114180000_final_month_lines/migration.sql", "7e8d23c896521d7cffeaa1c4a852b4123366819541fb0a846c896335d9931cbe"],
  ["prisma/migrations/20261115100000_questions/migration.sql", "650c0a2d0587fd4cfdbf63be1a7c33687b633d48e4ebbe0123429caaee285aad"],
  ["prisma/migrations/20261115110000_one_answer_at_a_time/migration.sql", "39a79b6430293ccedbd9d124be3e2569563462784cc7b07acd29f6faec3b291d"],
  ["prisma/migrations/20261115190000_agreement_per_version/migration.sql", "8f32e2f5411e19b695007f7f0ebc83eb0442f3985b6b4d6b7bd85e611f6ee543"],
  ["prisma/migrations/20261117070000_texts_sign_in/migration.sql", "28109ab888e388f9bb8831f86a2ea52f7aebf8608e896bcb2deb3a5309a94525"],
  ["prisma/migrations/20261120004720_decision_days/migration.sql", "40fc157cd1f65eeecb2abbddeaa1d943b555672af93235797ccc8376f97febcb"],
  ["prisma/migrations/20261120082539_shows_player_count/migration.sql", "a0d5b9b56e5a2cd631b7f328955d67744c6293479530dac6dcad37aba4215c12"],
  ["prisma/migrations/20261121160000_live_held_changes/migration.sql", "f9dacf3470941c80a9d70790847325252c52deb9bf1cbd6f18d313a4632f9c30"],
  ["prisma/migrations/20261122143034_computer_keys/migration.sql", "cba36e3989c02b25aebc6b822494bf23ef1532beaabb0fd52b01e33c2800062d"],
  ["prisma/migrations/20261124013000_game_reports/migration.sql", "36055135eb1438bb3800778cafa86380590416fb277c0b6de392967fdafe04a8"],
  ["prisma/migrations/20261124160301_more_report_reasons/migration.sql", "e1fe0168e555d7f7ddc1ec136fc7961f33236971ac967c8c11162bc81b256c68"],
  ["prisma/migrations/20261127004437_game_marks/migration.sql", "25e5ed606b46cc0442d0575e12f6d6b1156f9b4112529c71f7720a9fcbbbfc97"],
  ["prisma/migrations/20261127004603_your_feed/migration.sql", "7ece87467ad67071ed59ddd535de69234943c62d0921337a9c392057810f1c52"],
  ["prisma/migrations/20261127004623_maker_follows/migration.sql", "a635286ca35d180265aab3bf7ec063bee816f74298b5dbe908033a8f286c4cdf"],
  ["prisma/migrations/20261127131242_game_sends/migration.sql", "3acfe8240e8de353259833eee75b77962e51338ba66329a103d49d46053a8e3b"],
  ["prisma/migrations/20261128071013_parent_asks/migration.sql", "4db1a698a9e10c2e9bc4162736ab14e2875314aca2f99826bd64edabf51ebab7"],
  ["prisma/migrations/20261128082353_playtesting/migration.sql", "1eb07509203c57886ca5239850ac6ee1d04571aa42390dfcebdae12855b69f5e"],
  ["prisma/migrations/20261128093000_page_listed/migration.sql", "d817bee1ddf2b1e755fa2c95164b051718046d8f181c150d5bf73d25ed37ff9a"],
  ["prisma/migrations/20261128145318_drop_send_stops/migration.sql", "8db684b864d128b1151cb2e2898a9fec5efacf4b8c9824e94926955f5a9dd85f"],
  ["prisma/migrations/migration_lock.toml", "99836963713b4f5b269ad49af0ed3d7b0b2e336115c2f92dc9ac683d139d0900"],
  ["prisma/schema/base.prisma", "ad750eefba25b35b5c181bb10c76e9b0630a28ee334e2d422c992989dc7fbee1"],
  ["prisma/schema/feed.prisma", "15b964ddb8ea9426d714b3f43316c748ee66f8a2f15a5d5ba66ad8aee805018c"],
  ["prisma/schema/launch.prisma", "f5eeeab12e95a26f5f35a959b87665973f3f1db94dcd2a6ad7e5d30bf28d58cf"],
  ["prisma/schema/make.prisma", "c0ab7e58386dfafd608f1b28d5aa14c5744e5c3e4e784913c6ef3201d7cabd75"],
  ["prisma/schema/moderation.prisma", "b67a48d202d8072e5d88caf218e98510888ff276792e66da7f9ee900da7a7d8c"],
  ["prisma/schema/money.prisma", "73e6b11138e84973cc77e92cbf0692675eedfdb046a086a4a5b90c0f5fc7f7bb"],
  // Slice 4 adds social to PageLinkKind in pages.prisma. The migration diff covers it.
  ["prisma/schema/play.prisma", "6788c62cdc6cc533d488a237650ea647b6a1a1897d249148c4cf59b9783095cb"],
  ["prisma/schema/playtest.prisma", "a1edfa70943ea57b3cff9a79b963f78fa8b4c4e9d361d9b6763d12c40ffe037f"],
  ["prisma/schema/sends.prisma", "612121ac761d68b64170a42fa0b2101affee34a397fd1de03f99485d7f875607"],
  ["src/lib/server/colours-LICENSE.txt", "4609449ccba0183743521db542c67a16e112e7f0043ee2d6ed2040c339e5dd72"],
  ["src/lib/server/colours-source.json", "81027d1b6874bf38fba0d38fd62a12c484cd5ecb8fa0e41bf7070962b7313f09"],
  ["src/lib/server/colours.json", "555f11c32eb8133078fd470dd7d5320533aaa8b636f12fa06a8dd3d0ee2703b4"],
  ["src/lib/clock.ts", "492fb0dd1cbb3549267de3eeb496dc549474be4a84276c8dace466c2234bfe0e"],
  ["src/lib/random.ts", "42e7fbdad7fd6e876b2728cbefe4975215dd6afd0dc2becaa5c4d6edf45bf0fd"],
  ["src/features/feed/ranker.ts", "42af623b171c2e7680bc0954d077995638b30d599ef57a695ca98bfeda905677"],
  ["src/features/feed/public-ranker.ts", "a8d24b15f2f5a7e5d36864bb04e43737980e04b1be3b60aa70053768b0c02500"],
];

describe("files copied from V1", () => {
  it.each(FROM_V1)("%s matches V1 byte for byte", (path, sha256) => {
    expect(createHash("sha256").update(readFileSync(path)).digest("hex")).toBe(sha256);
  });

  it("keeps all 31 of V1's migrations", () => {
    expect(FROM_V1.filter(([path]) => path.endsWith("/migration.sql"))).toHaveLength(31);
  });
});
