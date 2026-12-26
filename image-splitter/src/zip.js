// Small ZIP32 writer for already compressed PNG files. No compression or ZIP64.
// Filenames are UTF-8 and validated before writing any bytes.
class PngArchive {
  static table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
  });

  constructor() {
    this.offset = 0;
    this.parts = [];
    this.directory = [];
    this.paths = new Set();
  }

  async add(path, blob) {
    const name = new TextEncoder().encode(path);
    if (name.length > 65535 || !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.png$/.test(path)) {
      throw new Error('Invalid PNG path.');
    }
    if (this.paths.has(path)) throw new Error('Duplicate filename.');
    if (!blob || !blob.size) throw new Error('PNG rendering failed. Try a smaller size.');
    if (this.paths.size >= 65534 || this.offset + blob.size + 30 + name.length >= 0xffffffff) {
      throw new Error('Archive limit reached. Try a smaller batch.');
    }

    let crc = 0xffffffff;
    for (const byte of new Uint8Array(await blob.arrayBuffer())) {
      crc = (crc >>> 8) ^ PngArchive.table[(crc ^ byte) & 255];
    }

    // Shared fields starting at the version needed to extract.
    const fields = new DataView(new ArrayBuffer(26));
    fields.setUint16(0, 20, true);
    fields.setUint16(2, 0x800, true);
    fields.setUint16(8, 33, true); // 1980-01-01
    fields.setUint32(10, crc ^ 0xffffffff, true);
    fields.setUint32(14, blob.size, true);
    fields.setUint32(18, blob.size, true);
    fields.setUint16(22, name.length, true);
    const local = new Uint8Array(30);
    local.set([80, 75, 3, 4]);
    local.set(new Uint8Array(fields.buffer), 4);
    const central = new Uint8Array(46);
    central.set([80, 75, 1, 2, 20, 0]);
    central.set(local.subarray(4), 6);
    new DataView(central.buffer).setUint32(42, this.offset, true);

    this.paths.add(path);
    this.parts.push(local, name, blob);
    this.directory.push(central, name);
    this.offset += local.length + name.length + blob.size;
  }

  finish() {
    const size = this.directory.reduce((sum, buf) => sum + buf.length, 0);
    if (!this.paths.size) throw new Error('Archive is empty.');
    if (this.offset + size + 22 >= 0xffffffff) throw new Error('Archive too large.');
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, this.paths.size, true);
    end.setUint16(10, this.paths.size, true);
    end.setUint32(12, size, true);
    end.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.directory, end], { type: 'application/zip' });
  }
}
