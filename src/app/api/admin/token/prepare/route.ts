import { NextRequest, NextResponse } from "next/server";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  ExtensionType,
  TOKEN_2022_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createInitializeMetadataPointerInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  getAccountLen,
  getAssociatedTokenAddressSync,
  getMintLen,
} from "@solana/spl-token";
import { createInitializeInstruction, pack } from "@solana/spl-token-metadata";
import { requireAdmin, handleAuthError } from "@/lib/auth";
import { AIME_MINT_ADDRESS } from "@/lib/public-data";
import {
  AIME_TOKEN,
  MAINNET_GENESIS_HASH,
  aimeFundingAddress,
  parseSupply,
  supplyBaseUnits,
} from "@/lib/token-config";

export const dynamic = "force-dynamic";

/**
 * Prepare (but NEVER broadcast) the AIME Token-2022 creation
 * transactions for owner approval in Phantom.
 *
 * - Admin-only (requireAdmin). No private keys are requested or stored.
 * - The mint keypair is ephemeral: generated per prepare call, used to
 *   partially sign Tx1, then discarded. Its secret exists only inside
 *   the returned partially-signed transaction signature — it is never
 *   persisted server-side. If the owner does not sign promptly the
 *   blockhash expires and prepare must be called again (new mint).
 * - Owner wallet = mint/freeze/metadata authority + treasury owner +
 *   fee payer (funded by sponsorship balance). A separate sponsor
 *   fee-payer can be added later; paying fees/rent gives no ownership.
 * - Extensions: Metadata Pointer + native Token Metadata ONLY.
 *
 * Body: { supply?: string, decimals?: number, ownerAddress?: string }
 *   or { refreshTx2: { mintAddress: string, supply?: string, decimals?: number } }
 *   (rebuilds Tx2 with a fresh blockhash after Tx1 confirms; Tx2 needs
 *   no mint keypair, only the owner signature in Phantom).
 */
function mainnetConnection(): Connection {
  const rpc = process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";
  return new Connection(rpc, "confirmed");
}

function buildTx2(args: {
  owner: PublicKey;
  mint: PublicKey;
  supply: bigint;
  decimals: number;
}): { tx: Transaction; treasuryAta: PublicKey } {
  const treasuryAta = getAssociatedTokenAddressSync(
    args.mint,
    args.owner,
    false,
    TOKEN_2022_PROGRAM_ID,
  );
  const tx = new Transaction().add(
    createAssociatedTokenAccountInstruction(
      args.owner, // payer
      treasuryAta,
      args.owner, // ATA owner = treasury owner
      args.mint,
      TOKEN_2022_PROGRAM_ID,
    ),
    createMintToInstruction(
      args.mint,
      treasuryAta,
      args.owner, // mint authority
      supplyBaseUnits(args.supply, args.decimals),
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
  );
  tx.feePayer = args.owner;
  return { tx, treasuryAta };
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    // AIME has already been issued. Block any second mint-creation workflow.
    // This does not affect the existing token, treasury, or normal wallet operations.
    if (AIME_MINT_ADDRESS || process.env.NEXT_PUBLIC_AIME_MINT_ADDRESS) {
      return NextResponse.json({
        ok: false, code: "token_already_deployed",
        message: "AIME already has a Mainnet mint. Token creation is disabled to prevent accidental duplicate issuance.",
        mintAddress: AIME_MINT_ADDRESS,
      }, { status: 409 });
    }
    const body = await req.json().catch(() => ({}));
    const decimals =
      body.decimals === undefined ? AIME_TOKEN.decimals : Number(body.decimals);
    const supply = parseSupply(
      String(body.supply ?? AIME_TOKEN.proposedSupply),
      decimals,
    );
    if (!supply) {
      return NextResponse.json(
        { ok: false, code: "invalid_supply", message: "Invalid supply or decimals." },
        { status: 400 },
      );
    }

    const owner = new PublicKey(aimeFundingAddress());
    if (body.ownerAddress && String(body.ownerAddress) !== owner.toBase58()) {
      return NextResponse.json(
        {
          ok: false,
          code: "owner_mismatch",
          message: `Connected wallet does not match the configured owner address ${owner.toBase58()}.`,
        },
        { status: 400 },
      );
    }

    const connection = mainnetConnection();
    const genesis = await connection.getGenesisHash().catch(() => null);
    if (genesis !== MAINNET_GENESIS_HASH) {
      return NextResponse.json(
        { ok: false, code: "not_mainnet", message: "RPC is not Solana mainnet; refusing to prepare." },
        { status: 502 },
      );
    }

    // Refresh path: fresh Tx2 after Tx1 has confirmed on-chain.
    if (body.refreshTx2?.mintAddress) {
      let mint: PublicKey;
      try {
        mint = new PublicKey(String(body.refreshTx2.mintAddress));
      } catch {
        return NextResponse.json(
          { ok: false, code: "invalid_mint", message: "Invalid mint address." },
          { status: 400 },
        );
      }
      const { tx, treasuryAta } = buildTx2({ owner, mint, supply, decimals });
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      return NextResponse.json({
        ok: true,
        refreshed: true,
        mintAddress: mint.toBase58(),
        treasuryAta: treasuryAta.toBase58(),
        tx2: tx.serialize({ requireAllSignatures: false }).toString("base64"),
        blockhash,
        lastValidBlockHeight,
      });
    }

    // Balance gate: owner (fee payer) must hold the funding target.
    const balance = await connection.getBalance(owner);
    if (balance < AIME_TOKEN.fundingTargetLamports) {
      return NextResponse.json(
        {
          ok: false,
          code: "insufficient_funds",
          message: `Owner wallet balance ${balance} lamports is below the ${AIME_TOKEN.fundingTargetLamports} lamport (0.005 SOL) funding target. Nothing prepared.`,
          balanceLamports: balance,
          targetLamports: AIME_TOKEN.fundingTargetLamports,
        },
        { status: 402 },
      );
    }

    // Ephemeral mint keypair — partially signs Tx1, then is discarded.
    const mint = Keypair.generate();
    const metadata = {
      mint: mint.publicKey,
      updateAuthority: owner,
      name: AIME_TOKEN.name,
      symbol: AIME_TOKEN.symbol,
      uri: AIME_TOKEN.metadataUri,
      additionalMetadata: [] as [string, string][],
    };
    // Create with base mint space only (InitializeMint2 rejects oversized
    // accounts); fund full rent so metadata initialize can realloc.
    const mintSpace = getMintLen([ExtensionType.MetadataPointer]);
    const fullMintSpace = mintSpace + 4 + pack(metadata).length;
    const ataSpace = getAccountLen([ExtensionType.ImmutableOwner]);
    const [mintRent, ataRent] = await Promise.all([
      connection.getMinimumBalanceForRentExemption(fullMintSpace),
      connection.getMinimumBalanceForRentExemption(ataSpace),
    ]);

    const tx1 = new Transaction().add(
      SystemProgram.createAccount({
        fromPubkey: owner,
        newAccountPubkey: mint.publicKey,
        space: mintSpace,
        lamports: mintRent,
        programId: TOKEN_2022_PROGRAM_ID,
      }),
      createInitializeMetadataPointerInstruction(
        mint.publicKey,
        owner, // pointer authority
        mint.publicKey, // metadata lives in the mint itself
        TOKEN_2022_PROGRAM_ID,
      ),
      createInitializeMint2Instruction(
        mint.publicKey,
        decimals,
        owner, // mint authority
        owner, // freeze authority (revoke later only with approval)
        TOKEN_2022_PROGRAM_ID,
      ),
      createInitializeInstruction({
        programId: TOKEN_2022_PROGRAM_ID,
        metadata: mint.publicKey,
        updateAuthority: owner,
        mint: mint.publicKey,
        mintAuthority: owner,
        name: AIME_TOKEN.name,
        symbol: AIME_TOKEN.symbol,
        uri: AIME_TOKEN.metadataUri,
      }),
    );
    tx1.feePayer = owner;

    const { tx: tx2, treasuryAta } = buildTx2({
      owner,
      mint: mint.publicKey,
      supply,
      decimals,
    });

    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash("confirmed");
    tx1.recentBlockhash = blockhash;
    tx2.recentBlockhash = blockhash;
    tx1.partialSign(mint); // mint keypair discarded after this handler

    // Simulate Tx1 before handing it to Phantom (signature verification
    // off: the owner signature is added in Phantom).
    const sim = await connection.simulateTransaction(tx1);
    if (sim.value.err) {
      return NextResponse.json(
        {
          ok: false,
          code: "simulation_failed",
          message: "Tx1 simulation failed; nothing was broadcast.",
          error: JSON.stringify(sim.value.err),
          logs: sim.value.logs ?? [],
        },
        { status: 502 },
      );
    }

    const fees = 25_000; // 5 signatures across 2 txs at base fee
    return NextResponse.json({
      ok: true,
      mintAddress: mint.publicKey.toBase58(),
      treasuryAta: treasuryAta.toBase58(),
      ownerAddress: owner.toBase58(),
      feePayer: owner.toBase58(),
      tx1: tx1.serialize({ requireAllSignatures: false }).toString("base64"),
      tx2: tx2.serialize({ requireAllSignatures: false }).toString("base64"),
      blockhash,
      lastValidBlockHeight,
      preview: {
        name: AIME_TOKEN.name,
        symbol: AIME_TOKEN.symbol,
        standard: AIME_TOKEN.standard,
        extensionsEnabled: [...AIME_TOKEN.extensionsEnabled],
        extensionsDisabled: [...AIME_TOKEN.extensionsDisabled],
        supply: supply.toString(),
        decimals,
        mintAuthority: owner.toBase58(),
        freezeAuthority: owner.toBase58(),
        metadataAuthority: owner.toBase58(),
        treasuryAta: treasuryAta.toBase58(),
        costLamports: { mintRent, ataRent, fees, total: mintRent + ataRent + fees },
        fundingTargetLamports: AIME_TOKEN.fundingTargetLamports,
        balanceLamports: balance,
        metadataUri: AIME_TOKEN.metadataUri,
      },
    });
  } catch (e) {
    return handleAuthError(e);
  }
}
