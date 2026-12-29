// No production key, publisher, feed or signing service is assumed.
function required(env, key) {
  if (!env[key]?.trim()) throw Error('Required for signing: ' + key);
  return env[key].trim();
}
function https(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search)
    throw Error('Use a public HTTPS URL without credentials, query or fragment');
  return value;
}

function decodePublicKey(value) {
  const bytes = Buffer.from(value, 'base64');
  if (!bytes.length || bytes.toString('base64') !== value)
    throw Error('Expected canonical base64 public key data');
  return bytes;
}

export function releaseConfig(mac, signed, updates, env) {
  const bundle = { active: true, targets: [mac ? 'app' : 'nsis'], createUpdaterArtifacts: false };
  const config = { bundle };
  if (!signed) {
    if (updates) throw Error('Updates require platform signing');
    if (mac) bundle.macOS = { signingIdentity: '-' };
    return config;
  }
  if (mac) {
    const identity = required(env, 'APPLE_SIGNING_IDENTITY');
    if (!identity.startsWith('Developer ID Application: '))
      throw Error('Developer ID Application identity required');
    for (const name of ['APPLE_API_ISSUER', 'APPLE_API_KEY', 'APPLE_API_KEY_PATH'])
      required(env, name);
    bundle.macOS = { signingIdentity: identity, hardenedRuntime: true };
  } else {
    const certificateThumbprint = required(env, 'WINDOWS_CERTIFICATE_THUMBPRINT');
    if (!/^[a-f\d]{40}$/i.test(certificateThumbprint))
      throw Error('Invalid certificate thumbprint');
    bundle.windows = {
      certificateThumbprint,
      digestAlgorithm: 'sha256',
      tsp: true,
      timestampUrl: https(required(env, 'WINDOWS_TIMESTAMP_URL')),
    };
  }
  if (updates) {
    const pubkey = required(env, 'EXPLORER_UPDATE_PUBLIC_KEY');
    const decoded = decodePublicKey(pubkey).toString('utf8').trim().split(/\r?\n/);
    if (
      decoded.length !== 2 ||
      !decoded[0].startsWith('untrusted comment:') ||
      decodePublicKey(decoded[1]).length !== 42
    )
      throw Error('Expected encoded Tauri public key contents');
    required(env, 'TAURI_SIGNING_PRIVATE_KEY');
    required(env, 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD');
    bundle.createUpdaterArtifacts = true;
    config.plugins = {
      updater: {
        pubkey,
        endpoints: [https(required(env, 'EXPLORER_UPDATE_URL'))],
        dangerousInsecureTransportProtocol: false,
        requireSignedVersion: true,
        allowDowngrades: false,
      },
    };
  }
  return config;
}

// One feed per target. A build must never publish a partially assembled platform list.
export function updateManifest(target, version, file, signature, endpoint) {
  const match = /^(aarch64|x86_64)-(apple-darwin|pc-windows-msvc)$/.exec(target);
  if (!match || !/^\d+\.\d+\.\d+$/.test(version))
    throw Error('Unsupported update target or version');
  const mac = match[2] === 'apple-darwin';
  const platform = (mac ? 'darwin-' : 'windows-') + match[1];
  if (!file.endsWith(mac ? '.app.tar.gz' : '-setup.exe') || /[\\/]/.test(file))
    throw Error('Wrong update artifact');
  const feed = new URL(https(endpoint));
  if (!feed.pathname.endsWith('/' + platform + '.json'))
    throw Error('Update endpoint must end with /' + platform + '.json');
  const decoded = decodePublicKey(signature).toString('utf8').split(/\r?\n/);
  if (
    !decoded[2]?.startsWith('trusted comment:') ||
    !decoded[2].split('\t').includes('version:' + version)
  )
    throw Error('Missing matching signed version');
  return {
    version,
    platforms: { [platform]: { url: new URL(encodeURIComponent(file), feed).href, signature } },
  };
}

// Pair the two Mac transports before mounting either candidate.
export function macTransports(files, manifest) {
  const images = files.filter((file) => file.endsWith('.dmg'));
  const archives = files.filter((file) => file.endsWith('.zip'));
  const image = images[0];
  const archive = archives[0];
  const match = /^File-Explorer-(\d+\.\d+\.\d+)-(aarch64|x86_64)-apple-darwin(?:-test)?\.dmg$/.exec(
    image,
  );
  if (
    images.length !== 1 ||
    archives.length !== 1 ||
    !match ||
    archive !== image.slice(0, -4) + '.zip'
  )
    throw Error('Expected matching Mac disk image and ZIP');
  const names = new Set();
  for (const line of manifest.trimEnd().split(/\r?\n/)) {
    const entry = /^[a-f0-9]{64} {2}([A-Za-z0-9_.-]+)$/.exec(line);
    if (!entry || names.has(entry[1])) throw Error('Invalid checksum manifest');
    names.add(entry[1]);
  }
  if (!names.has(image) || !names.has(archive)) throw Error('Missing transport checksum');
  return {
    image,
    archive,
    version: match[1],
    architecture: match[2] === 'aarch64' ? 'arm64' : 'x86_64',
  };
}
