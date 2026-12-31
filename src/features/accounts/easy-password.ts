// Passwords somebody guessing would try first, refused when one is picked (NIST SP 800-63B, 3.1.1.2: check a new password against
// the ones commonly used). Nothing is sent anywhere to check it. An old password still signs in.
const COMMON = new Set(
  (
    "password passw0rd p@ssw0rd p@ssword pa$$word password! passwords iloveyou iloveyou! princess sunshine football baseball " +
    "basketball superman batman spiderman starwars pokemon minecraft fortnite roblox trustno1 whatever welcome letmein " +
    "changeme computer internet michelle jennifer jessica samantha charlie jordan23 michael ashley daniel butterfly liverpool " +
    "chelsea arsenal barcelona juventus cristiano ronaldo elizabeth victoria alexander christian chocolate cheese12 " +
    "blink182 mustang corvette ferrari mercedes hunter12 harley dragon shadow master monkey killer pepper ginger cookie " +
    "summer winter spring autumn freedom forever diamond rainbow flower tinkerbell snoopy garfield nintendo playstation " +
    "gameover gaming gamer ruken rukenapp rukengame contraseña contrasena tequiero teamo123 senha senha123 motdepasse azerty " +
    "azertyuiop doudou qwerty qwertyui qwertyuiop asdfghjkl asdfghjk zxcvbnm qazwsx qazwsxedc 1qaz2wsx 1q2w3e4r 1q2w3e4r5t " +
    "q1w2e3r4 zaq12wsx abcd1234 abc12345 a1b2c3d4 aa123456 test1234 testtest admin administrator adminadmin letmein1 " +
    "йцукенгш йцукен пароль любовь"
  ).split(" "),
);
const RUNS = ["01234567890", "09876543210", "abcdefghijklmnopqrstuvwxyz"];

/** Whether it is a common one, with or without a few numbers or marks after it, one bit over and over, or a run such as 12345678. */
export function isEasyPassword(password: string): boolean {
  const typed = password.normalize("NFKC").toLowerCase();
  if (COMMON.has(typed) || COMMON.has(typed.replace(/[\d!.?*#@$]+$/, ""))) return true;
  return /^(.{1,4})\1+$/u.test(typed) || (typed !== "" && RUNS.some(run => run.includes(typed)));
}
