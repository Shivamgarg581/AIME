/**
 * Solana address validation and wallet-ownership challenges.
 *
 * Implemented without external dependencies: base58 decoding is done here.
 *
 * IMPORTANT: AIME has no mainnet token. Wallet linking today is only about
 * recording an address for a possible future distribution; any testing is
 * on Solana devnet. Signing an ownership challenge moves no funds and is
 * not a transaction.
 */

export const SOLANA_DEVNET_NOTE =
  "AIME has no mainnet token yet. Wallet linking only records your address; testing happens on Solana devnet.";

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_VALUES = new Map<string, bigint>(
  [...BASE58_ALPHABET].map((char, index) => [char, BigInt(index)]),
);

/**
 * Decode a base58 string to bytes, or return null if it contains a
 * character outside the base58 alphabet.
 */
export function decodeBase58(input: string): Uint8Array | null {
  if (input.length === 0) return null;

  // Leading '1' characters encode leading zero bytes.
  let leadingZeros = 0;
  while (leadingZeros < input.length && input[leadingZeros] === "1") {
    leadingZeros++;
  }

  let value = 0n;
  for (const char of input) {
    const digit = BASE58_VALUES.get(char);
    if (digit === undefined) return null;
    value = value * 58n + digit;
  }

  const body: number[] = [];
  while (value > 0n) {
    body.unshift(Number(value % 256n));
    value /= 256n;
  }

  const bytes = new Uint8Array(leadingZeros + body.length);
  bytes.set(body, leadingZeros);
  return bytes;
}

/**
 * A valid Solana address is base58 that decodes to exactly 32 bytes
 * (an Ed25519 public key). Typical encodings are 32-44 characters.
 */
export function isValidSolanaAddress(address: string): boolean {
  if (typeof address !== "string") return false;
  if (address.length < 32 || address.length > 44) return false;
  const decoded = decodeBase58(address);
  return decoded !== null && decoded.length === 32;
}

/**
 * Message a wallet signs to prove ownership of `address`.
 * The server must generate a fresh, single-use `nonce` per attempt and
 * verify the signature against this exact string.
 */
export function buildOwnershipChallenge(address: string, nonce: string): string {
  if (!isValidSolanaAddress(address)) {
    throw new Error("cannot build an ownership challenge for an invalid Solana address");
  }
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(nonce)) {
    throw new Error("nonce must be 8-128 characters of letters, digits, underscores or hyphens");
  }
  return [
    "AIME wallet ownership verification",
    "",
    `Address: ${address}`,
    `Nonce: ${nonce}`,
    "Network: Solana devnet (no mainnet AIME token exists yet)",
    "",
    "Sign this message to prove you control this wallet.",
    "This is not a transaction and moves no funds.",
  ].join("\n");
}
