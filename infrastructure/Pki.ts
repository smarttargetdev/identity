/**
 * File: Pki.ts
 * Kind: TypeScript
 * Container: /infrastructure
 * Summary: Motor criptográfico X.509 v3 (RFC 5280) e CRL v2 nativo em Node.js para Autoridades Certificadoras, CSRs, emissão mTLS/TLS e validação de cadeia PKI.
 * Version: 1.0.0
 * Created: 2026-12-16
 * Modified: 2026-12-16
 * Developer: Osvandir Júnior
 */

import crypto, { X509Certificate } from 'node:crypto';
import net from 'node:net';
import {
  CertificateProfile,
  PkiKeyAlgorithm,
  RevocationReason,
} from './Enums.ts';

const MASTER_SECRET = process.env.IAM_MASTER_SECRET || 'smarties-gate-edge-master-secret-2026-dev-32b';

function getPkiAesKey(): Buffer {
  return crypto.createHash('sha256').update(MASTER_SECRET).digest();
}

export function encryptPrivateKeyPem(plainPem: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getPkiAesKey(), iv);
  const enc = Buffer.concat([cipher.update(plainPem, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

export function decryptPrivateKeyPem(cipherText: string): string {
  const [ivHex, tagHex, dataHex] = cipherText.split(':');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getPkiAesKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return dec.toString('utf8');
}

// ---------------------------------------------------------------------------
// ASN.1 DER Primitive Builders & Parsers
// ---------------------------------------------------------------------------

function encodeLength(len: number): Buffer {
  if (len < 0x80) {
    return Buffer.from([len]);
  }
  const bytes: number[] = [];
  let temp = len;
  while (temp > 0) {
    bytes.unshift(temp & 0xff);
    temp >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derTag(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), encodeLength(content.length), content]);
}

function derSeq(items: Buffer[]): Buffer {
  return derTag(0x30, Buffer.concat(items));
}

function derSet(items: Buffer[]): Buffer {
  return derTag(0x31, Buffer.concat(items));
}

function derIntFromBuffer(raw: Buffer): Buffer {
  let buf = raw;
  while (buf.length > 1 && buf[0] === 0x00 && (buf[1] & 0x80) === 0) {
    buf = buf.subarray(1);
  }
  if (buf.length === 0) {
    buf = Buffer.from([0x00]);
  } else if ((buf[0] & 0x80) !== 0) {
    buf = Buffer.concat([Buffer.from([0x00]), buf]);
  }
  return derTag(0x02, buf);
}

function derIntNumber(value: number): Buffer {
  const n = Math.max(0, Math.floor(value));
  if (n === 0) return derTag(0x02, Buffer.from([0x00]));
  const bytes: number[] = [];
  let temp = n;
  while (temp > 0) {
    bytes.unshift(temp & 0xff);
    temp = Math.floor(temp / 256);
  }
  return derIntFromBuffer(Buffer.from(bytes));
}

function derBoolean(val: boolean): Buffer {
  return derTag(0x01, Buffer.from([val ? 0xff : 0x00]));
}

function derNull(): Buffer {
  return Buffer.from([0x05, 0x00]);
}

function derOctetString(buf: Buffer): Buffer {
  return derTag(0x04, buf);
}

function derBitString(buf: Buffer, unusedBits = 0): Buffer {
  return derTag(0x03, Buffer.concat([Buffer.from([unusedBits]), buf]));
}

function derOid(oid: string): Buffer {
  const parts = oid.split('.').map((p) => Number(p));
  if (parts.length < 2) {
    throw new Error(`OID invalido: ${oid}`);
  }
  const bytes: number[] = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    let val = parts[i];
    if (val === 0) {
      bytes.push(0);
      continue;
    }
    const sub: number[] = [];
    while (val > 0) {
      sub.unshift(val & 0x7f);
      val >>>= 7;
    }
    for (let j = 0; j < sub.length - 1; j++) {
      sub[j] |= 0x80;
    }
    bytes.push(...sub);
  }
  return derTag(0x06, Buffer.from(bytes));
}

function derUtf8(str: string): Buffer {
  return derTag(0x0c, Buffer.from(str, 'utf8'));
}

function derPrintableString(str: string): Buffer {
  return derTag(0x13, Buffer.from(str, 'ascii'));
}

function derIa5String(str: string): Buffer {
  return derTag(0x16, Buffer.from(str, 'ascii'));
}

function derTime(date: Date): Buffer {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yr = date.getUTCFullYear();
  const body =
    `${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
  if (yr >= 1950 && yr <= 2049) {
    return derTag(0x17, Buffer.from(`${pad(yr % 100)}${body}`, 'ascii'));
  }
  return derTag(0x18, Buffer.from(`${yr}${body}`, 'ascii'));
}

function derExplicit(tagIndex: number, content: Buffer): Buffer {
  return derTag(0xa0 | tagIndex, content);
}

function derImplicit(tagIndex: number, content: Buffer): Buffer {
  return derTag(0x80 | tagIndex, content);
}

function derImplicitConstructed(tagIndex: number, content: Buffer): Buffer {
  return derTag(0xa0 | tagIndex, content);
}

function toPem(label: string, der: Buffer): string {
  const b64 = der.toString('base64');
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}

function fromPem(pem: string, expectedLabel?: string): { label: string; der: Buffer } {
  const normalized = pem.replace(/\r\n/g, '\n').trim();
  const match = normalized.match(/-----BEGIN ([A-Z0-9 ]+)-----\n([\s\S]+?)\n-----END \1-----/);
  if (!match) {
    throw new Error('Formato PEM invalido.');
  }
  const label = match[1];
  if (expectedLabel && label !== expectedLabel) {
    throw new Error(`PEM esperado ${expectedLabel}, recebido ${label}.`);
  }
  const der = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  return { label, der };
}

interface DerNode {
  tag: number;
  headerLength: number;
  length: number;
  totalLength: number;
  raw: Buffer;
  content: Buffer;
  children: DerNode[];
}

function parseDerNode(buf: Buffer, offset = 0): DerNode {
  if (offset >= buf.length) {
    throw new Error('ASN.1 DER truncado.');
  }
  const tag = buf[offset];
  let lenByte = buf[offset + 1];
  let lenBytesCount = 1;
  let length = 0;

  if ((lenByte & 0x80) === 0) {
    length = lenByte;
  } else {
    const numOctets = lenByte & 0x7f;
    if (numOctets === 0 || numOctets > 4 || offset + 2 + numOctets > buf.length) {
      throw new Error('Tamanho ASN.1 DER invalido.');
    }
    lenBytesCount = 1 + numOctets;
    for (let i = 0; i < numOctets; i++) {
      length = (length << 8) | buf[offset + 2 + i];
    }
  }

  const headerLength = 1 + lenBytesCount;
  const totalLength = headerLength + length;
  if (offset + totalLength > buf.length) {
    throw new Error('Comprimento ASN.1 DER excede buffer.');
  }

  const raw = buf.subarray(offset, offset + totalLength);
  const content = buf.subarray(offset + headerLength, offset + totalLength);
  const children: DerNode[] = [];
  const isConstructed = (tag & 0x20) !== 0;

  if (isConstructed) {
    let cursor = 0;
    while (cursor < content.length) {
      const child = parseDerNode(content, cursor);
      children.push(child);
      cursor += child.totalLength;
    }
  }

  return { tag, headerLength, length, totalLength, raw, content, children };
}

// ---------------------------------------------------------------------------
// OIDs & Algorithms
// ---------------------------------------------------------------------------

const OID_CN = '2.5.4.3';
const OID_COUNTRY = '2.5.4.6';
const OID_ORG = '2.5.4.10';
const OID_OU = '2.5.4.11';

const OID_SHA256_WITH_RSA = '1.2.840.113549.1.1.11';
const OID_ECDSA_WITH_SHA256 = '1.2.840.10045.4.3.2';
const OID_ECDSA_WITH_SHA384 = '1.2.840.10045.4.3.3';

const OID_EXT_SKI = '2.5.29.14';
const OID_EXT_KEY_USAGE = '2.5.29.15';
const OID_EXT_SAN = '2.5.29.17';
const OID_EXT_BASIC_CONSTRAINTS = '2.5.29.19';
const OID_EXT_CRL_NUMBER = '2.5.29.20';
const OID_EXT_CRL_REASON = '2.5.29.21';
const OID_EXT_CRL_DP = '2.5.29.31';
const OID_EXT_AKI = '2.5.29.35';
const OID_EXT_EKU = '2.5.29.37';

const OID_EKU_SERVER_AUTH = '1.3.6.1.5.5.7.3.1';
const OID_EKU_CLIENT_AUTH = '1.3.6.1.5.5.7.3.2';
const OID_EKU_CODE_SIGNING = '1.3.6.1.5.5.7.3.3';
const OID_EKU_EMAIL_PROTECTION = '1.3.6.1.5.5.7.3.4';

export interface SubjectDnFields {
  commonName: string;
  organization?: string;
  organizationalUnit?: string;
  country?: string;
}

export function buildDistinguishedNameDer(fields: SubjectDnFields): Buffer {
  const rdns: Buffer[] = [];
  if (fields.country?.trim()) {
    rdns.push(derSet([derSeq([derOid(OID_COUNTRY), derPrintableString(fields.country.trim().toUpperCase().slice(0, 2))])]));
  }
  if (fields.organization?.trim()) {
    rdns.push(derSet([derSeq([derOid(OID_ORG), derUtf8(fields.organization.trim())])]));
  }
  if (fields.organizationalUnit?.trim()) {
    rdns.push(derSet([derSeq([derOid(OID_OU), derUtf8(fields.organizationalUnit.trim())])]));
  }
  rdns.push(derSet([derSeq([derOid(OID_CN), derUtf8(fields.commonName.trim())])]));
  return derSeq(rdns);
}

export function formatDistinguishedName(fields: SubjectDnFields): string {
  const parts: string[] = [];
  parts.push(`CN=${fields.commonName.trim()}`);
  if (fields.organizationalUnit?.trim()) parts.push(`OU=${fields.organizationalUnit.trim()}`);
  if (fields.organization?.trim()) parts.push(`O=${fields.organization.trim()}`);
  if (fields.country?.trim()) parts.push(`C=${fields.country.trim().toUpperCase().slice(0, 2)}`);
  return parts.join(', ');
}

function getSignatureMetadata(keyObj: crypto.KeyObject): {
  algIdDer: Buffer;
  digestAlg: 'sha256' | 'sha384';
  algorithmLabel: PkiKeyAlgorithm;
} {
  if (keyObj.asymmetricKeyType === 'ec') {
    const curve = keyObj.asymmetricKeyDetails?.namedCurve || 'prime256v1';
    if (curve === 'secp384r1') {
      return {
        algIdDer: derSeq([derOid(OID_ECDSA_WITH_SHA384)]),
        digestAlg: 'sha384',
        algorithmLabel: PkiKeyAlgorithm.ECDSA_P384,
      };
    }
    return {
      algIdDer: derSeq([derOid(OID_ECDSA_WITH_SHA256)]),
      digestAlg: 'sha256',
      algorithmLabel: PkiKeyAlgorithm.ECDSA_P256,
    };
  }
  const bits = keyObj.asymmetricKeyDetails?.modulusLength || 2048;
  return {
    algIdDer: derSeq([derOid(OID_SHA256_WITH_RSA), derNull()]),
    digestAlg: 'sha256',
    algorithmLabel: bits >= 4096 ? PkiKeyAlgorithm.RSA_4096 : PkiKeyAlgorithm.RSA_2048,
  };
}

export function generatePkiKeyPair(algorithm: PkiKeyAlgorithm): {
  publicKeyPem: string;
  privateKeyPem: string;
  spkiDer: Buffer;
} {
  if (algorithm === PkiKeyAlgorithm.ECDSA_P384) {
    const pair = crypto.generateKeyPairSync('ec', {
      namedCurve: 'secp384r1',
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const spkiDer = crypto.createPublicKey(pair.publicKey).export({ type: 'spki', format: 'der' });
    return { publicKeyPem: pair.publicKey, privateKeyPem: pair.privateKey, spkiDer };
  }
  if (algorithm === PkiKeyAlgorithm.ECDSA_P256) {
    const pair = crypto.generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const spkiDer = crypto.createPublicKey(pair.publicKey).export({ type: 'spki', format: 'der' });
    return { publicKeyPem: pair.publicKey, privateKeyPem: pair.privateKey, spkiDer };
  }
  const modulusLength = algorithm === PkiKeyAlgorithm.RSA_4096 ? 4096 : 2048;
  const pair = crypto.generateKeyPairSync('rsa', {
    modulusLength,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const spkiDer = crypto.createPublicKey(pair.publicKey).export({ type: 'spki', format: 'der' });
  return { publicKeyPem: pair.publicKey, privateKeyPem: pair.privateKey, spkiDer };
}

function computeSubjectKeyIdentifier(spkiDer: Buffer): Buffer {
  const spkiNode = parseDerNode(spkiDer);
  const bitStringNode = spkiNode.children[1];
  const pubBytes = bitStringNode ? bitStringNode.content.subarray(1) : spkiDer;
  return crypto.createHash('sha1').update(pubBytes).digest();
}

function encodeKeyUsageBits(bits: number[]): Buffer {
  // RFC 5280 KeyUsage bit positions:
  // 0: digitalSignature, 1: nonRepudiation, 2: keyEncipherment, 3: dataEncipherment,
  // 4: keyAgreement, 5: keyCertSign, 6: cRLSign, 7: encipherOnly, 8: decipherOnly
  let maxBit = 0;
  for (const b of bits) {
    if (b > maxBit) maxBit = b;
  }
  const byteLen = maxBit >= 8 ? 2 : 1;
  const raw = Buffer.alloc(byteLen, 0);
  for (const b of bits) {
    const byteIdx = Math.floor(b / 8);
    const bitInByte = 7 - (b % 8);
    raw[byteIdx] |= 1 << bitInByte;
  }
  let unusedBits = 0;
  const lastByte = raw[raw.length - 1];
  if (lastByte === 0) {
    unusedBits = 0;
  } else {
    for (let i = 0; i < 8; i++) {
      if ((lastByte & (1 << i)) !== 0) {
        unusedBits = i;
        break;
      }
    }
  }
  return derBitString(raw, unusedBits);
}

function encodeExtension(oid: string, critical: boolean, valueDer: Buffer): Buffer {
  const parts = [derOid(oid)];
  if (critical) {
    parts.push(derBoolean(true));
  }
  parts.push(derOctetString(valueDer));
  return derSeq(parts);
}

function encodeSanExtension(sanDns: string[], sanIps: string[], sanEmails: string[]): Buffer | null {
  const entries: Buffer[] = [];
  for (const dns of sanDns) {
    const clean = dns.trim();
    if (clean) entries.push(derImplicit(2, Buffer.from(clean, 'ascii')));
  }
  for (const email of sanEmails) {
    const clean = email.trim();
    if (clean) entries.push(derImplicit(1, Buffer.from(clean, 'ascii')));
  }
  for (const ip of sanIps) {
    const clean = ip.trim();
    if (!clean) continue;
    if (net.isIPv4(clean)) {
      const octets = clean.split('.').map((n) => Number(n));
      entries.push(derImplicit(7, Buffer.from(octets)));
    } else if (net.isIPv6(clean)) {
      const expanded = expandIpv6Bytes(clean);
      if (expanded) entries.push(derImplicit(7, expanded));
    }
  }
  if (entries.length === 0) return null;
  return encodeExtension(OID_EXT_SAN, false, derSeq(entries));
}

function expandIpv6Bytes(ip: string): Buffer | null {
  const clean = ip.split('%')[0];
  const halves = clean.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (missing < 0) return null;
  const groups = [...left, ...Array(missing).fill('0'), ...right];
  if (groups.length !== 8) return null;
  const out = Buffer.alloc(16);
  for (let i = 0; i < 8; i++) {
    const val = parseInt(groups[i], 16);
    if (Number.isNaN(val)) return null;
    out.writeUInt16BE(val, i * 2);
  }
  return out;
}

export function getProfileUsageMetadata(profile: CertificateProfile): {
  keyUsageNames: string[];
  keyUsageBits: number[];
  extKeyUsageNames: string[];
  extKeyUsageOids: string[];
} {
  switch (profile) {
    case CertificateProfile.SERVER_TLS:
      return {
        keyUsageNames: ['digitalSignature', 'keyEncipherment'],
        keyUsageBits: [0, 2],
        extKeyUsageNames: ['serverAuth', 'clientAuth'],
        extKeyUsageOids: [OID_EKU_SERVER_AUTH, OID_EKU_CLIENT_AUTH],
      };
    case CertificateProfile.CLIENT_MTLS:
      return {
        keyUsageNames: ['digitalSignature', 'keyAgreement'],
        keyUsageBits: [0, 4],
        extKeyUsageNames: ['clientAuth'],
        extKeyUsageOids: [OID_EKU_CLIENT_AUTH],
      };
    case CertificateProfile.DEVICE_ATTESTATION:
      return {
        keyUsageNames: ['digitalSignature', 'nonRepudiation'],
        keyUsageBits: [0, 1],
        extKeyUsageNames: ['clientAuth'],
        extKeyUsageOids: [OID_EKU_CLIENT_AUTH],
      };
    case CertificateProfile.SERVICE_WORKLOAD:
      return {
        keyUsageNames: ['digitalSignature', 'keyEncipherment'],
        keyUsageBits: [0, 2],
        extKeyUsageNames: ['clientAuth', 'serverAuth'],
        extKeyUsageOids: [OID_EKU_CLIENT_AUTH, OID_EKU_SERVER_AUTH],
      };
    case CertificateProfile.CODE_SIGNING:
      return {
        keyUsageNames: ['digitalSignature'],
        keyUsageBits: [0],
        extKeyUsageNames: ['codeSigning'],
        extKeyUsageOids: [OID_EKU_CODE_SIGNING],
      };
    case CertificateProfile.USER_SMIME:
      return {
        keyUsageNames: ['digitalSignature', 'keyEncipherment'],
        keyUsageBits: [0, 2],
        extKeyUsageNames: ['emailProtection', 'clientAuth'],
        extKeyUsageOids: [OID_EKU_EMAIL_PROTECTION, OID_EKU_CLIENT_AUTH],
      };
  }
}

export function generateSerialHex(): string {
  const bytes = crypto.randomBytes(16);
  bytes[0] = bytes[0] & 0x7f;
  if (bytes[0] === 0) bytes[0] = 0x01;
  return bytes.toString('hex').toUpperCase();
}

export function formatSha256Fingerprint(certPem: string): string {
  const x509 = new X509Certificate(certPem);
  return x509.fingerprint256.replace(/:/g, '').toUpperCase();
}

function extractSubjectDerFromCertificatePem(certPem: string): Buffer {
  const { der } = fromPem(certPem, 'CERTIFICATE');
  const certSeq = parseDerNode(der);
  const tbs = certSeq.children[0];
  // TBSCertificate children: [0]=version(0xA0), [1]=serial, [2]=sigAlg, [3]=issuer, [4]=validity, [5]=subject
  const hasExplicitVersion = tbs.children[0]?.tag === 0xa0;
  const subjectIdx = hasExplicitVersion ? 5 : 4;
  const subjectNode = tbs.children[subjectIdx];
  if (!subjectNode) {
    throw new Error('Nao foi possivel extrair Subject DER do certificado.');
  }
  return subjectNode.raw;
}

export interface SignedX509Result {
  serialNumber: string;
  certificatePem: string;
  publicKeyPem: string;
  fingerprintSha256: string;
  subjectDn: string;
  validFrom: string;
  validTo: string;
}

export function issueCaCertificateX509(params: {
  subject: SubjectDnFields;
  keyAlgorithm: PkiKeyAlgorithm;
  validityDays: number;
  isRoot: boolean;
  pathLenConstraint?: number | null;
  crlDistributionUrl?: string;
  issuerCertPem?: string;
  issuerPrivateKeyPem?: string;
}): SignedX509Result & { privateKeyPem: string } {
  const generated = generatePkiKeyPair(params.keyAlgorithm);
  const subjectKeyObj = crypto.createPublicKey(generated.publicKeyPem);
  const subjectPrivateKeyObj = crypto.createPrivateKey(generated.privateKeyPem);

  const signingPrivateKeyObj = params.isRoot
    ? subjectPrivateKeyObj
    : crypto.createPrivateKey(params.issuerPrivateKeyPem || '');

  const sigMeta = getSignatureMetadata(signingPrivateKeyObj);
  const serialBytes = crypto.randomBytes(16);
  serialBytes[0] = serialBytes[0] & 0x7f;
  if (serialBytes[0] === 0) serialBytes[0] = 0x01;
  const serialHex = serialBytes.toString('hex').toUpperCase();

  const now = new Date();
  const validFromDate = new Date(now.getTime() - 60 * 1000);
  const validToDate = new Date(now.getTime() + Math.max(1, params.validityDays) * 86400 * 1000);

  const subjectDer = buildDistinguishedNameDer(params.subject);
  const issuerDer = params.isRoot
    ? subjectDer
    : extractSubjectDerFromCertificatePem(params.issuerCertPem || '');

  const ski = computeSubjectKeyIdentifier(generated.spkiDer);
  const akiBytes = params.isRoot
    ? ski
    : computeSubjectKeyIdentifier(
        new X509Certificate(params.issuerCertPem || '').publicKey.export({
          type: 'spki',
          format: 'der',
        })
      );

  const basicConstraintsItems: Buffer[] = [derBoolean(true)];
  if (typeof params.pathLenConstraint === 'number' && params.pathLenConstraint >= 0) {
    basicConstraintsItems.push(derIntNumber(params.pathLenConstraint));
  }

  const extensions: Buffer[] = [
    encodeExtension(OID_EXT_BASIC_CONSTRAINTS, true, derSeq(basicConstraintsItems)),
    // keyCertSign (5), cRLSign (6), digitalSignature (0)
    encodeExtension(OID_EXT_KEY_USAGE, true, encodeKeyUsageBits([0, 5, 6])),
    encodeExtension(OID_EXT_SKI, false, derOctetString(ski)),
    encodeExtension(OID_EXT_AKI, false, derSeq([derImplicit(0, akiBytes)])),
  ];

  if (params.crlDistributionUrl?.trim()) {
    const dpName = derImplicitConstructed(0, derImplicit(6, Buffer.from(params.crlDistributionUrl.trim(), 'ascii')));
    const distPoint = derSeq([derImplicitConstructed(0, dpName)]);
    extensions.push(encodeExtension(OID_EXT_CRL_DP, false, derSeq([distPoint])));
  }

  const tbsCertificate = derSeq([
    derExplicit(0, derIntNumber(2)), // X.509 v3
    derIntFromBuffer(serialBytes),
    sigMeta.algIdDer,
    issuerDer,
    derSeq([derTime(validFromDate), derTime(validToDate)]),
    subjectDer,
    generated.spkiDer,
    derExplicit(3, derSeq(extensions)),
  ]);

  const signature = crypto.sign(sigMeta.digestAlg, tbsCertificate, signingPrivateKeyObj);
  const certDer = derSeq([tbsCertificate, sigMeta.algIdDer, derBitString(signature, 0)]);
  const certificatePem = toPem('CERTIFICATE', certDer);
  const x509 = new X509Certificate(certificatePem);
  const ok = x509.verify(crypto.createPublicKey(signingPrivateKeyObj));
  if (!ok) {
    throw new Error('Falha interna ao verificar assinatura do certificado CA gerado.');
  }

  void subjectKeyObj;

  return {
    serialNumber: serialHex,
    certificatePem,
    publicKeyPem: generated.publicKeyPem,
    privateKeyPem: generated.privateKeyPem,
    fingerprintSha256: x509.fingerprint256.replace(/:/g, '').toUpperCase(),
    subjectDn: formatDistinguishedName(params.subject),
    validFrom: validFromDate.toISOString(),
    validTo: validToDate.toISOString(),
  };
}

export function parseAndVerifyCsrPem(csrPem: string): {
  spkiDer: Buffer;
  publicKeyPem: string;
  commonName?: string;
} {
  const { der } = fromPem(csrPem, 'CERTIFICATE REQUEST');
  const csrSeq = parseDerNode(der);
  if (csrSeq.children.length < 3) {
    throw new Error('Estrutura PKCS#10 CSR incompleta.');
  }
  const certReqInfo = csrSeq.children[0];
  const sigBitString = csrSeq.children[2];
  // CertificationRequestInfo: [0]=version, [1]=subject, [2]=subjectPKInfo
  const subjectNode = certReqInfo.children[1];
  const spkiNode = certReqInfo.children[2];
  if (!spkiNode) {
    throw new Error('SubjectPublicKeyInfo ausente no CSR.');
  }

  const spkiDer = spkiNode.raw;
  const pubKeyObj = crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
  const publicKeyPem = pubKeyObj.export({ type: 'spki', format: 'pem' }).toString();

  // Verify self-signature on CSR (try sha256 first, fallback sha384/sha512)
  const rawSig = sigBitString.content.subarray(1);
  const verified =
    crypto.verify('sha256', certReqInfo.raw, pubKeyObj, rawSig) ||
    crypto.verify('sha384', certReqInfo.raw, pubKeyObj, rawSig) ||
    crypto.verify('sha512', certReqInfo.raw, pubKeyObj, rawSig);
  if (!verified) {
    throw new Error('Assinatura de posse da chave privada no CSR (PKCS#10) invalida.');
  }

  let commonName: string | undefined;
  if (subjectNode) {
    for (const rdn of subjectNode.children) {
      for (const atv of rdn.children) {
        const oidNode = atv.children[0];
        const valNode = atv.children[1];
        if (oidNode && valNode && oidNode.raw.equals(derOid(OID_CN))) {
          commonName = valNode.content.toString('utf8').trim();
        }
      }
    }
  }

  return { spkiDer, publicKeyPem, commonName };
}

export function issueLeafCertificateX509(params: {
  subject: SubjectDnFields;
  profile: CertificateProfile;
  keyAlgorithm: PkiKeyAlgorithm;
  validityDays: number;
  sanDns?: string[];
  sanIps?: string[];
  sanEmails?: string[];
  csrPem?: string;
  crlDistributionUrl?: string;
  issuerCertPem: string;
  issuerPrivateKeyPem: string;
}): SignedX509Result & { privateKeyPem: string | null } {
  let publicKeyPem: string;
  let privateKeyPem: string | null = null;
  let spkiDer: Buffer;

  if (params.csrPem?.trim()) {
    const parsedCsr = parseAndVerifyCsrPem(params.csrPem);
    spkiDer = parsedCsr.spkiDer;
    publicKeyPem = parsedCsr.publicKeyPem;
  } else {
    const generated = generatePkiKeyPair(params.keyAlgorithm);
    spkiDer = generated.spkiDer;
    publicKeyPem = generated.publicKeyPem;
    privateKeyPem = generated.privateKeyPem;
  }

  const issuerPrivateKeyObj = crypto.createPrivateKey(params.issuerPrivateKeyPem);
  const issuerPublicKeyObj = new X509Certificate(params.issuerCertPem).publicKey;
  const sigMeta = getSignatureMetadata(issuerPrivateKeyObj);

  const serialBytes = crypto.randomBytes(16);
  serialBytes[0] = serialBytes[0] & 0x7f;
  if (serialBytes[0] === 0) serialBytes[0] = 0x01;
  const serialHex = serialBytes.toString('hex').toUpperCase();

  const now = new Date();
  const validFromDate = new Date(now.getTime() - 60 * 1000);
  const validToDate = new Date(now.getTime() + Math.max(1, params.validityDays) * 86400 * 1000);

  const subjectDer = buildDistinguishedNameDer(params.subject);
  const issuerDer = extractSubjectDerFromCertificatePem(params.issuerCertPem);

  const ski = computeSubjectKeyIdentifier(spkiDer);
  const aki = computeSubjectKeyIdentifier(issuerPublicKeyObj.export({ type: 'spki', format: 'der' }));

  const usageMeta = getProfileUsageMetadata(params.profile);
  const extensions: Buffer[] = [
    encodeExtension(OID_EXT_BASIC_CONSTRAINTS, true, derSeq([derBoolean(false)])),
    encodeExtension(OID_EXT_KEY_USAGE, true, encodeKeyUsageBits(usageMeta.keyUsageBits)),
    encodeExtension(OID_EXT_EKU, false, derSeq(usageMeta.extKeyUsageOids.map((o) => derOid(o)))),
    encodeExtension(OID_EXT_SKI, false, derOctetString(ski)),
    encodeExtension(OID_EXT_AKI, false, derSeq([derImplicit(0, aki)])),
  ];

  const sanExt = encodeSanExtension(params.sanDns || [], params.sanIps || [], params.sanEmails || []);
  if (sanExt) {
    extensions.push(sanExt);
  }

  if (params.crlDistributionUrl?.trim()) {
    const dpName = derImplicitConstructed(0, derImplicit(6, Buffer.from(params.crlDistributionUrl.trim(), 'ascii')));
    const distPoint = derSeq([derImplicitConstructed(0, dpName)]);
    extensions.push(encodeExtension(OID_EXT_CRL_DP, false, derSeq([distPoint])));
  }

  const tbsCertificate = derSeq([
    derExplicit(0, derIntNumber(2)),
    derIntFromBuffer(serialBytes),
    sigMeta.algIdDer,
    issuerDer,
    derSeq([derTime(validFromDate), derTime(validToDate)]),
    subjectDer,
    spkiDer,
    derExplicit(3, derSeq(extensions)),
  ]);

  const signature = crypto.sign(sigMeta.digestAlg, tbsCertificate, issuerPrivateKeyObj);
  const certDer = derSeq([tbsCertificate, sigMeta.algIdDer, derBitString(signature, 0)]);
  const certificatePem = toPem('CERTIFICATE', certDer);
  const x509 = new X509Certificate(certificatePem);
  if (!x509.verify(issuerPublicKeyObj)) {
    throw new Error('Falha interna ao verificar assinatura do certificado emitido pela CA.');
  }

  return {
    serialNumber: serialHex,
    certificatePem,
    publicKeyPem,
    privateKeyPem,
    fingerprintSha256: x509.fingerprint256.replace(/:/g, '').toUpperCase(),
    subjectDn: formatDistinguishedName(params.subject),
    validFrom: validFromDate.toISOString(),
    validTo: validToDate.toISOString(),
  };
}

const REVOCATION_REASON_CODES: Record<RevocationReason, number> = {
  [RevocationReason.UNSPECIFIED]: 0,
  [RevocationReason.KEY_COMPROMISE]: 1,
  [RevocationReason.CA_COMPROMISE]: 2,
  [RevocationReason.AFFILIATION_CHANGED]: 3,
  [RevocationReason.SUPERSEDED]: 4,
  [RevocationReason.CESSATION_OF_OPERATION]: 5,
};

export function generateCrlX509(params: {
  caCertPem: string;
  caPrivateKeyPem: string;
  crlNumber: number;
  revokedEntries: Array<{
    serialNumber: string;
    revokedAt: string;
    reason: RevocationReason;
  }>;
  nextUpdateHours?: number;
}): { crlPem: string; crlDer: Buffer } {
  const caPrivateKeyObj = crypto.createPrivateKey(params.caPrivateKeyPem);
  const caPublicKeyObj = new X509Certificate(params.caCertPem).publicKey;
  const sigMeta = getSignatureMetadata(caPrivateKeyObj);
  const issuerDer = extractSubjectDerFromCertificatePem(params.caCertPem);
  const aki = computeSubjectKeyIdentifier(caPublicKeyObj.export({ type: 'spki', format: 'der' }));

  const thisUpdate = new Date();
  const nextUpdate = new Date(thisUpdate.getTime() + (params.nextUpdateHours ?? 168) * 3600 * 1000);

  const tbsItems: Buffer[] = [
    derIntNumber(1), // CRL v2
    sigMeta.algIdDer,
    issuerDer,
    derTime(thisUpdate),
    derTime(nextUpdate),
  ];

  if (params.revokedEntries.length > 0) {
    const revokedSeqs = params.revokedEntries.map((entry) => {
      const cleanHex = entry.serialNumber.replace(/[^0-9a-fA-F]/g, '');
      const serialBuf = Buffer.from(cleanHex.length % 2 === 0 ? cleanHex : `0${cleanHex}`, 'hex');
      const reasonCode = REVOCATION_REASON_CODES[entry.reason] ?? 0;
      const reasonEnum = derTag(0x0a, Buffer.from([reasonCode]));
      const entryExts = derSeq([encodeExtension(OID_EXT_CRL_REASON, false, reasonEnum)]);
      return derSeq([
        derIntFromBuffer(serialBuf),
        derTime(new Date(entry.revokedAt)),
        entryExts,
      ]);
    });
    tbsItems.push(derSeq(revokedSeqs));
  }

  const crlExts = derSeq([
    encodeExtension(OID_EXT_AKI, false, derSeq([derImplicit(0, aki)])),
    encodeExtension(OID_EXT_CRL_NUMBER, false, derIntNumber(Math.max(1, params.crlNumber))),
  ]);
  tbsItems.push(derExplicit(0, crlExts));

  const tbsCertList = derSeq(tbsItems);
  const signature = crypto.sign(sigMeta.digestAlg, tbsCertList, caPrivateKeyObj);
  const crlDer = derSeq([tbsCertList, sigMeta.algIdDer, derBitString(signature, 0)]);
  return {
    crlPem: toPem('X509 CRL', crlDer),
    crlDer,
  };
}

export function verifyX509AgainstCaChain(params: {
  certificatePem: string;
  caChainPems: string[];
}): {
  validSignature: boolean;
  withinValidityWindow: boolean;
  subject: string;
  issuer: string;
  serialNumber: string;
  fingerprintSha256: string;
  validFrom: string;
  validTo: string;
  isCa: boolean;
  matchedIssuerSubject: string | null;
} {
  const x509 = new X509Certificate(params.certificatePem);
  let matchedIssuerSubject: string | null = null;
  let validSignature = false;

  for (const caPem of params.caChainPems) {
    try {
      const caCert = new X509Certificate(caPem);
      if (x509.checkIssued(caCert) && x509.verify(caCert.publicKey)) {
        validSignature = true;
        matchedIssuerSubject = caCert.subject;
        break;
      }
    } catch {
      // Try next CA
    }
  }

  if (!validSignature && x509.verify(x509.publicKey)) {
    validSignature = true;
    matchedIssuerSubject = x509.subject;
  }

  const now = Date.now();
  const fromMs = new Date(x509.validFrom).getTime();
  const toMs = new Date(x509.validTo).getTime();

  return {
    validSignature,
    withinValidityWindow: now >= fromMs && now <= toMs,
    subject: x509.subject,
    issuer: x509.issuer,
    serialNumber: x509.serialNumber.toUpperCase(),
    fingerprintSha256: x509.fingerprint256.replace(/:/g, '').toUpperCase(),
    validFrom: new Date(fromMs).toISOString(),
    validTo: new Date(toMs).toISOString(),
    isCa: x509.ca,
    matchedIssuerSubject,
  };
}
