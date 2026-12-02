const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { randomUUID } = require('crypto');

const uploadsDir = path.join(__dirname, '../uploads');
const megabyte = 1024 * 1024;
const invalidMultipart = new Set(['Unexpected end of form', 'Multipart: Boundary not found', 'Malformed part header']);
const starts = (bytes, hex) => bytes.subarray(0, hex.length / 2).equals(Buffer.from(hex, 'hex'));
const textAt = (bytes, index, text) => bytes.toString('latin1', index, index + text.length) === text;

const jpeg = ['image/jpeg', 5, bytes => starts(bytes, 'ffd8ff')];
const formats = {
  jpg: jpeg,
  jpeg,
  png: ['image/png', 5, bytes => starts(bytes, '89504e470d0a1a0a') && textAt(bytes, 12, 'IHDR')],
  gif: ['image/gif', 5, bytes => textAt(bytes, 0, 'GIF87a') || textAt(bytes, 0, 'GIF89a')],
  webp: ['image/webp', 5, bytes => textAt(bytes, 0, 'RIFF') && textAt(bytes, 8, 'WEBP')],
  pdf: ['application/pdf', 25, bytes => /^%PDF-[12]\.\d/.test(bytes.toString('latin1', 0, 8))],
  mp4: ['video/mp4', 500, bytes => textAt(bytes, 4, 'ftyp') && bytes.length >= 16],
  mov: ['video/quicktime', 500, bytes => ['ftyp', 'moov', 'mdat', 'wide'].some(box => textAt(bytes, 4, box))],
  webm: ['video/webm', 500, bytes => starts(bytes, '1a45dfa3') && bytes.includes(Buffer.from('webm'))],
  mkv: ['video/x-matroska', 500, bytes => starts(bytes, '1a45dfa3') && bytes.includes(Buffer.from('matroska'))],
  avi: ['video/x-msvideo', 500, bytes => textAt(bytes, 0, 'RIFF') && textAt(bytes, 8, 'AVI ')],
  ogv: ['video/ogg', 500, bytes => textAt(bytes, 0, 'OggS')],
  zip: ['application/zip', 50, bytes => starts(bytes, '504b0304') || starts(bytes, '504b0506')],
  rar: ['application/vnd.rar', 50, bytes => starts(bytes, '526172211a0700') || starts(bytes, '526172211a070100')]
};

const images = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
const videos = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'ogv'];
const groups = {
  image: images,
  pdf: ['pdf'],
  video: videos,
  resource: [...images, ...videos, 'pdf', 'zip', 'rar']
};

function extension(filename) {
  return path.extname(filename).slice(1).toLowerCase();
}

function uploadError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function removeFile(filename) {
  try {
    await fs.unlink(filename);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Nettoyage du fichier téléversé:', err.code);
  }
}

async function readHeader(filename) {
  const file = await fs.open(filename, 'r');
  try {
    const bytes = Buffer.alloc(4096);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    return bytes.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

module.exports = function upload(field, group) {
  const allowed = groups[group];
  const storage = multer.diskStorage({
    destination(req, file, callback) {
      fs.mkdir(uploadsDir, { recursive: true }).then(() => callback(null, uploadsDir), callback);
    },
    filename(req, file, callback) {
      callback(null, '.pending-' + randomUUID());
    }
  });
  const receive = multer({
    storage,
    limits: { fileSize: Math.max(...allowed.map(ext => formats[ext][1])) * megabyte, files: 1, fields: 25, fieldSize: 128 * 1024 },
    fileFilter(req, file, callback) {
      if (!allowed.includes(extension(file.originalname))) {
        return callback(uploadError(415, 'Format de fichier non autorisé'));
      }
      callback(null, true);
    }
  }).single(field);

  return (req, res, next) => {
    receive(req, res, async err => {
      if (err) {
        if (err instanceof multer.MulterError) {
          const tooLarge = err.code === 'LIMIT_FILE_SIZE' || err.code === 'LIMIT_FIELD_VALUE';
          return next(uploadError(tooLarge ? 413 : 400, tooLarge ? 'Téléversement trop volumineux' : 'Téléversement invalide'));
        }
        if (invalidMultipart.has(err.message)) return next(uploadError(400, 'Téléversement invalide'));
        return next(err);
      }
      if (!req.file) return next();

      const file = req.file;
      const stagingPath = file.path;
      const ext = extension(file.originalname);
      const [mime, maxSize, matches] = formats[ext];
      try {
        if (file.size > maxSize * megabyte) throw uploadError(413, 'Fichier trop volumineux pour ce format');
        if (!matches(await readHeader(stagingPath))) throw uploadError(415, 'Le contenu ne correspond pas au format du fichier');
        const filename = randomUUID() + '.' + ext;
        const finalPath = path.join(uploadsDir, filename);
        await fs.rename(stagingPath, finalPath);
        Object.assign(file, { filename, path: finalPath, mimetype: mime });
        res.once('finish', () => {
          if (res.statusCode >= 400) void removeFile(finalPath);
        });
      } catch (err) {
        await removeFile(stagingPath);
        return next(err);
      }
      next();
    });
  };
};
