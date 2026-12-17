// Byte-for-byte copies from V1 at fc1b05c37a8d881c2c0ed75fd501446e98122d1b.
// cloudflare/encoder/ pins the live encoder until the MP4 conversion. prisma.config.ts and prisma/ pin
// the database, including 31 migrations already applied on Neon. Later migrations get their own review.
// The four src/ files are the PRIVATE contract, type-checked by the private Worker at these exact paths.
import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const FROM_V1: [string, string][] = [
  ["cloudflare/encoder/Dockerfile", "cc2d72d08f71760d8e62afe781046402f22a74ce66e3abfac1f41f549e4b7f02"],
  ["cloudflare/encoder/ladder.ts", "09e8f8bd8b0948f69644fb0295bdaa02e96cf6a0377d9bd305a407cd2d54fba9"],
  ["cloudflare/encoder/server.ts", "eb24be7b663e53a6c3d1496b5802e283b0dd0c02fd17c25270c1e706eb0b58de"],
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
  ["prisma/schema/accounts.prisma", "8462ca976a0a2e292a8b70ff51b5cd7b16b2a1b315db81a6223ad507e1f871bf"],
  ["prisma/schema/base.prisma", "ad750eefba25b35b5c181bb10c76e9b0630a28ee334e2d422c992989dc7fbee1"],
  ["prisma/schema/feed.prisma", "15b964ddb8ea9426d714b3f43316c748ee66f8a2f15a5d5ba66ad8aee805018c"],
  ["prisma/schema/games.prisma", "b45f34e9d4c73479ccbae9f0864a0ad718719c8b0c9f9ef6d6622842ae2ce00f"],
  ["prisma/schema/launch.prisma", "f5eeeab12e95a26f5f35a959b87665973f3f1db94dcd2a6ad7e5d30bf28d58cf"],
  ["prisma/schema/make.prisma", "c0ab7e58386dfafd608f1b28d5aa14c5744e5c3e4e784913c6ef3201d7cabd75"],
  ["prisma/schema/membership.prisma", "719466c83b960e94c27ecf72ed7023ac08cf91ab545401f0a8cd8c6f9266503f"],
  ["prisma/schema/moderation.prisma", "b67a48d202d8072e5d88caf218e98510888ff276792e66da7f9ee900da7a7d8c"],
  ["prisma/schema/money.prisma", "73e6b11138e84973cc77e92cbf0692675eedfdb046a086a4a5b90c0f5fc7f7bb"],
  ["prisma/schema/pages.prisma", "14c3ab09e1634a32ced99f53e9791868da7cf8b5bc867ef1a1c564b20da1b396"],
  ["prisma/schema/play.prisma", "6788c62cdc6cc533d488a237650ea647b6a1a1897d249148c4cf59b9783095cb"],
  ["prisma/schema/playtest.prisma", "a1edfa70943ea57b3cff9a79b963f78fa8b4c4e9d361d9b6763d12c40ffe037f"],
  ["prisma/schema/sends.prisma", "612121ac761d68b64170a42fa0b2101affee34a397fd1de03f99485d7f875607"],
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
