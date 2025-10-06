/**
 * Pinata IPFS Uploader
 * 支持上传 JSON 元数据与本地文件，读取 .env 中的 PINATA_JWT 或 PINATA_API_KEY/SECRET
 * 用法：
 *  - 上传JSON：node scripts/pinata.js json --name "Da Nang Villa" --description "..." --image ./path/to.jpg --attributes key=value,key2=value2
 *  - 上传文件：node scripts/pinata.js file --path ./path/to.jpg --name "villa.jpg"
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');

const PINATA_JWT = process.env.PINATA_JWT;
const PINATA_API_KEY = process.env.PINATA_API_KEY;
const PINATA_SECRET_API_KEY = process.env.PINATA_SECRET_API_KEY;

if (!PINATA_JWT && !(PINATA_API_KEY && PINATA_SECRET_API_KEY)) {
  console.error('请在 .env 中配置 PINATA_JWT 或 PINATA_API_KEY + PINATA_SECRET_API_KEY');
  process.exit(1);
}

const pinataBase = 'https://api.pinata.cloud';

function getHeaders(isJson = false) {
  if (PINATA_JWT) {
    return {
      Authorization: `Bearer ${PINATA_JWT}`,
      'Content-Type': isJson ? 'application/json' : undefined,
    };
  }
  return {
    pinata_api_key: PINATA_API_KEY,
    pinata_secret_api_key: PINATA_SECRET_API_KEY,
    'Content-Type': isJson ? 'application/json' : undefined,
  };
}

async function pinJSON({ name, description, imagePath, attributes }) {
  let imageCid = null;
  if (imagePath) {
    imageCid = await pinFile({ filePath: imagePath, name: path.basename(imagePath) });
  }

  // 构造标准NFT元数据
  const metadata = {
    name,
    description,
    image: imageCid ? `ipfs://${imageCid}` : undefined,
    attributes: attributes || [],
  };

  const res = await axios.post(
    `${pinataBase}/pinning/pinJSONToIPFS`,
    {
      pinataMetadata: { name: `${name || 'metadata'}-${Date.now()}` },
      pinataContent: metadata,
    },
    { headers: getHeaders(true) }
  );

  const cid = res.data.IpfsHash;
  return { cid, uri: `ipfs://${cid}`, raw: res.data };
}

async function pinFile({ filePath, name }) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在：${filePath}`);
  }
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath));
  form.append('pinataMetadata', JSON.stringify({ name: name || path.basename(filePath) }));

  const res = await axios.post(`${pinataBase}/pinning/pinFileToIPFS`, form, {
    headers: { ...form.getHeaders(), ...getHeaders(false) },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });

  const cid = res.data.IpfsHash;
  return cid;
}

function parseAttributes(argStr) {
  // 形如 key=value,key2=value2 转为 [{trait_type:key, value:value}]
  if (!argStr) return [];
  return argStr.split(',').map(pair => {
    const [k, v] = pair.split('=');
    return { trait_type: k.trim(), value: v?.trim() };
  });
}

async function main() {
  const [, , cmd, ...argv] = process.argv;
  const args = Object.fromEntries(
    argv
      .map((v, i) => (v.startsWith('--') ? [[v.replace(/^--/, ''), argv[i + 1]]] : null))
      .filter(Boolean)
      .flat()
  );

  try {
    if (cmd === 'json') {
      const name = args.name || 'PalmChain Property';
      const description = args.description || '';
      const imagePath = args.image;
      const attributes = parseAttributes(args.attributes);

      const out = await pinJSON({ name, description, imagePath, attributes });
      console.log(JSON.stringify({ ok: true, ...out }, null, 2));
    } else if (cmd === 'file') {
      const filePath = args.path;
      if (!filePath) throw new Error('请提供 --path 本地文件路径');
      const cid = await pinFile({ filePath, name: args.name });
      console.log(JSON.stringify({ ok: true, cid, uri: `ipfs://${cid}` }, null, 2));
    } else {
      console.log('用法：\n  node scripts/pinata.js json --name "..." --description "..." --image ./path.jpg --attributes key=val\n  node scripts/pinata.js file --path ./path.jpg --name "file-name"');
    }
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message }, null, 2));
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { pinJSON, pinFile };