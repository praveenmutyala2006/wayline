const STORAGE_PREFIX = 'wayline_e2ee_jwk_';
const ENVELOPE_PREFIX = 'e2ee:v1:';

interface StoredKeyPair {
  pub: JsonWebKey;
  priv: JsonWebKey;
}

interface E2EEEnvelope {
  iv: string;
  ct: string;
  senderPub: JsonWebKey;
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function getOrCreateKeyPair(userId: string): Promise<StoredKeyPair | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  const key = `${STORAGE_PREFIX}${userId}`;
  const raw = localStorage.getItem(key);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as StoredKeyPair;
      if (parsed?.pub && parsed?.priv) return parsed;
    } catch {
      // regenerate below
    }
  }
  const pair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  );
  const pub = await window.crypto.subtle.exportKey('jwk', pair.publicKey);
  const priv = await window.crypto.subtle.exportKey('jwk', pair.privateKey);
  const stored: StoredKeyPair = { pub, priv };
  localStorage.setItem(key, JSON.stringify(stored));
  return stored;
}

async function deriveSharedAesKey(privJwk: JsonWebKey, peerPubJwk: JsonWebKey): Promise<CryptoKey> {
  const privKey = await window.crypto.subtle.importKey(
    'jwk',
    privJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveKey']
  );
  const peerPubKey = await window.crypto.subtle.importKey(
    'jwk',
    peerPubJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  return window.crypto.subtle.deriveKey(
    { name: 'ECDH', public: peerPubKey },
    privKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptForPeer(
  userId: string,
  peerPubJwkStr: string,
  plaintext: string
): Promise<string> {
  const pair = await getOrCreateKeyPair(userId);
  if (!pair) return plaintext;
  const peerPub = JSON.parse(peerPubJwkStr) as JsonWebKey;
  const aesKey = await deriveSharedAesKey(pair.priv, peerPub);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);
  const env: E2EEEnvelope = {
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(cipher)),
    senderPub: pair.pub,
  };
  return `${ENVELOPE_PREFIX}${btoa(JSON.stringify(env))}`;
}

export async function decryptEnvelope(
  userId: string,
  senderId: string,
  peerPubJwkStr: string | null,
  body: string
): Promise<{ text: string; encrypted: boolean }> {
  if (!body.startsWith(ENVELOPE_PREFIX)) {
    return { text: body, encrypted: false };
  }
  try {
    const pair = await getOrCreateKeyPair(userId);
    if (!pair) return { text: '[Encrypted message]', encrypted: true };
    const env = JSON.parse(atob(body.slice(ENVELOPE_PREFIX.length))) as E2EEEnvelope;
    const otherPub =
      senderId === userId
        ? peerPubJwkStr
          ? (JSON.parse(peerPubJwkStr) as JsonWebKey)
          : null
        : env.senderPub;
    if (!otherPub) return { text: '[Encrypted message]', encrypted: true };
    const aesKey = await deriveSharedAesKey(pair.priv, otherPub);
    const iv = fromBase64(env.iv);
    const ct = fromBase64(env.ct);
    const plain = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv) },
      aesKey,
      new Uint8Array(ct)
    );
    return { text: new TextDecoder().decode(plain), encrypted: true };
  } catch {
    return { text: '[Encrypted message — key mismatch]', encrypted: true };
  }
}
