const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function validAddress(value: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) return false;
  let rest = 0n;
  for (const char of value) rest = rest * 58n + BigInt(alphabet.indexOf(char));
  const prefix = /^1*/.exec(value)![0].length;
  return (
    prefix + (rest === 0n ? 0 : Math.ceil(rest.toString(16).length / 2)) === 32
  );
}
